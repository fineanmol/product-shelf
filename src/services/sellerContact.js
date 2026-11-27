// src/services/sellerContact.js
//
// Public seller contact details. users/$uid is private (owner + superAdmin
// only), so shoppers on the product page can't read a seller's phone from
// there. The WhatsApp number is published to sellers/$uid/phone only when a
// seller saves it in their own profile; the rules make it publicly readable,
// writable by that seller or a superAdmin, and removable even when disabled.
import { ref, get, set } from "firebase/database";

const phonePath = (uid) => `sellers/${uid}/phone`;

// Writes (or, for an empty value, removes) the seller's public phone.
export const publishSellerPhone = async (db, uid, phone) => {
  const value = (phone || "").trim();
  await set(ref(db, phonePath(uid)), value || null);
};

// Reads the seller's public phone; returns "" when none is published.
export const getSellerPhone = async (db, uid) => {
  const snap = await get(ref(db, phonePath(uid)));
  return snap.exists() ? snap.val() : "";
};
