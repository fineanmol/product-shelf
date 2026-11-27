// src/services/productsService.js
//
// Shared Firebase Realtime Database data-access layer for PRODUCTS.
//
// This centralizes the get/push/update/remove calls against `products/*` and
// the `products_by_owner/*` index that were previously duplicated across
// ProductManager.jsx, admin/Products.jsx, BulkImport.jsx, dashboard.jsx,
// SummaryCards.jsx, DashboardProducts.jsx, Home.jsx and ProductDetails.jsx.
//
// Out of scope (deliberately not touched here): users, interests, feedback.
//
// Index maintenance still delegates to src/utils/productOwnerIndex.js so the
// exact same products_by_owner semantics keep living in one place; this
// module is just the single call site every UI component now goes through.

import { getDatabase, ref, get, push, update, runTransaction } from "firebase/database";
import {
  withOwnerIndexOnCreate,
  withOwnerIndexOnDelete,
  withOwnerIndexOnReassign,
} from "../utils/productOwnerIndex";
import { isProductSold } from "../utils/soldState";

const productsPath = (id) => `products/${id}`;
const privatePath = (id) => `product_private/${id}`;

// Private product fields (admin_note, min_price) live in product_private/$id,
// readable only by the owner and superAdmins. Older products may still carry
// them on the public node; the private copy wins, the public one is the
// fallback until the product is saved again or the migration script runs.
// Returns { ok: true, data } ({} when nothing is stored), or { ok: false }
// when the read failed. Callers must not treat a failed read as "empty".
export const getProductPrivate = async (id) => {
  try {
    const db = getDatabase();
    const snap = await get(ref(db, privatePath(id)));
    return { ok: true, data: snap.exists() ? snap.val() : {} };
  } catch (err) {
    console.error(`Could not read private fields for ${id}:`, err);
    return { ok: false, data: {} };
  }
};

// Merges private fields into each product, keeping a legacy public value
// when no private copy exists. Sets _privateReadFailed when the private node
// couldn't be read, so an edit form knows not to overwrite it.
export const withPrivateFields = async (products) =>
  Promise.all(
    products.map(async (product) => {
      const { ok, data } = await getProductPrivate(product.id);
      return {
        ...product,
        admin_note: data.admin_note ?? product.admin_note,
        min_price: data.min_price ?? product.min_price,
        ...(ok ? {} : { _privateReadFailed: true }),
      };
    })
  );

// Writes the private fields (merge, not replace). Throws if the write is
// rejected, so callers can keep the legacy public copy instead.
export const setProductPrivate = async (id, privateFields) => {
  const db = getDatabase();
  await update(ref(db, privatePath(id)), privateFields);
};

// Fetch a single product by id. Returns null if it doesn't exist.
export const getProduct = async (id) => {
  const db = getDatabase();
  const snap = await get(ref(db, productsPath(id)));
  return snap.exists() ? { id, ...snap.val() } : null;
};

// Fetch the full products tree. Intended for superAdmins only — callers are
// responsible for checking role before calling this (matches existing usage).
export const getAllProducts = async () => {
  const db = getDatabase();
  const snap = await get(ref(db, "products"));
  if (!snap.exists()) return [];
  const data = snap.val();
  return Object.entries(data).map(([id, product]) => ({ id, ...product }));
};

// Fetch only the products owned by `uid`, via the products_by_owner index
// followed by a per-id fetch. This is the pattern that used to be inlined in
// Products.jsx, SummaryCards.jsx, DashboardProducts.jsx, BulkImport.jsx and
// InterestsTable.jsx: products/.read is public, but a plain fetch-then-filter
// would still download every seller's inventory to the browser before
// discarding it, so non-superadmins always go through the owner index.
export const getOwnedProducts = async (uid) => {
  if (!uid) return [];
  const db = getDatabase();
  const indexSnap = await get(ref(db, `products_by_owner/${uid}`));
  if (!indexSnap.exists()) return [];
  const ownedIds = Object.keys(indexSnap.val());
  const owned = await Promise.all(
    ownedIds.map(async (id) => {
      const snap = await get(ref(db, productsPath(id)));
      return snap.exists() ? { id, ...snap.val() } : null;
    })
  );
  return owned.filter(Boolean);
};

// Creates a new product and atomically maintains the products_by_owner
// index, matching withOwnerIndexOnCreate's existing semantics. Returns the
// new product id.
export const createProduct = async (payload, ownerUid) => {
  const db = getDatabase();
  const newProductRef = push(ref(db, "products"));
  const updates = { [productsPath(newProductRef.key)]: payload };
  if (ownerUid) {
    withOwnerIndexOnCreate(updates, newProductRef.key, ownerUid);
  }
  await update(ref(db), updates);
  return newProductRef.key;
};

// Patches an existing product. Does not touch the owner index — use
// reassignProductOwner for ownership changes.
export const updateProduct = async (id, patch) => {
  const db = getDatabase();
  await update(ref(db, productsPath(id)), patch);
};

// Deletes a product and atomically maintains the products_by_owner index,
// matching withOwnerIndexOnDelete's existing semantics.
export const deleteProduct = async (id, ownerUid) => {
  const db = getDatabase();
  // One atomic multi-path update: the product, its owner-index entry and its
  // private fields go together or not at all (rules are checked against the
  // data before the update, so the owner check on product_private still sees
  // products/$id/added_by).
  const updates = withOwnerIndexOnDelete({ [productsPath(id)]: null }, id, ownerUid);
  try {
    await update(ref(db), { ...updates, [privatePath(id)]: null });
  } catch (err) {
    // Rules without product_private/ (older deploy) reject that path and with
    // it the whole update; delete the product without it.
    console.error(`Delete with private fields refused for ${id}, retrying without:`, err);
    await update(ref(db), updates);
  }
};

// Reassigns a product's owner (e.g. superAdmin assigning a product to a
// different seller), atomically maintaining the products_by_owner index,
// matching withOwnerIndexOnReassign's existing semantics. `extraFields` are
// plain field names (e.g. { added_by, added_email, updatedAt }) scoped under
// this product in the same multi-path update — callers should NOT pass
// already-prefixed RTDB paths.
export const reassignProductOwner = async (id, fromUid, toUid, extraFields = {}) => {
  const db = getDatabase();
  const namespacedFields = Object.fromEntries(
    Object.entries(extraFields).map(([key, value]) => [`${productsPath(id)}/${key}`, value])
  );
  const updates = withOwnerIndexOnReassign(namespacedFields, id, fromUid, toUid);
  await update(ref(db), updates);
};

// Atomically increments a product's interestCount by 1, matching the
// runTransaction pattern already used in Home.jsx and ProductDetails.jsx.
export const incrementInterestCount = async (productId) => {
  const db = getDatabase();
  await runTransaction(
    ref(db, `${productsPath(productId)}/interestCount`),
    (current) => (current || 0) + 1
  );
};

// Fetch every product marked sold (status === 'sold' or legacy sold_out), for the admin Sales
// Report page. Reuses getAllProducts/getOwnedProducts rather than duplicating
// their Firebase call logic, then filters client-side — same superAdmin vs.
// owned-only split every other read in this module already follows.
export const getSoldProducts = async (uid, isSuperAdmin) => {
  const products = isSuperAdmin ? await getAllProducts() : await getOwnedProducts(uid);
  // The report shows internal notes, which live in product_private/$id.
  return withPrivateFields(products.filter(isProductSold));
};
