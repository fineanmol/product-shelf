import { calculateMinPrice, normalizePrice } from "./utils";
import { isProductSold } from "./soldState";

// Keeps sold_out / status / sold_at / sold_price consistent with each other.
// Unsold products pass their sold fields through untouched (the form sets them
// to null when un-marking, which deletes them on update).
const soldStateFields = (formData) => {
  if (!isProductSold(formData)) {
    return formData.status === "sold" ? { status: "available" } : {};
  }
  // Empty means "not recorded" (report falls back to the listing price);
  // 0 is kept as a real value (given away / free shipping).
  const amount = (value) =>
    value === undefined || value === null || value === "" ? null : normalizePrice(value);
  return {
    sold_out: true,
    status: "sold",
    // Set by the form when the product is marked sold (markSoldFields). Not
    // defaulted here: older sold products have no date, and stamping "now"
    // on an unrelated edit would record a wrong sale date as exact.
    sold_at: formData.sold_at || undefined,
    sold_price: amount(formData.sold_price),
    sold_shipping: amount(formData.sold_shipping),
  };
};

// Remove all keys with undefined values — Firebase RTDB rejects them
const stripUndefined = (obj) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  );

// Fields the product form and bulk import must never write to products/$id:
// - id: the RTDB key, not a field.
// - interestCount: only bumped by its transaction; writing the value the form
//   loaded would wipe interests that arrived while the page was open.
// - timestamp / added_by / added_email: set once on create (ownership changes
//   go through reassignProductOwner).
// - admin_note / min_price: private, stored in product_private/$id.
// - Keys starting with "_" are bulk-import bookkeeping (_rowIndex, _status…).
const NEVER_WRITTEN = ["id", "interestCount", "timestamp", "added_by", "added_email"];
export const PRIVATE_FIELDS = ["admin_note", "min_price"];

const withoutInternalFields = (formData) =>
  Object.fromEntries(
    Object.entries(formData).filter(
      ([key]) =>
        !key.startsWith("_") &&
        !NEVER_WRITTEN.includes(key) &&
        !PRIVATE_FIELDS.includes(key)
    )
  );

// Private fields for product_private/$id. min_price (44% of the original
// price) is computed on create; on edit the stored value is kept as is.
export const buildPrivatePayload = (formData, isNew = true) =>
  stripUndefined({
    admin_note: formData.admin_note || null,
    min_price: isNew
      ? calculateMinPrice(formData.original_price) || null
      : formData.min_price ?? null,
  });

export const buildProductPayload = (formData, user = {}, isNew = true) => {
  const normalizedCondition = formData.age || formData.condition || "New";
  const base = {
    ...withoutInternalFields(formData),
    price: normalizePrice(formData.price),
    // Use conditional spread so the key is omitted entirely when not set
    ...(formData.original_price
      ? { original_price: normalizePrice(formData.original_price) }
      : {}),
    currency: formData.currency || "EUR",
    age: normalizedCondition,
    condition: normalizedCondition,
    ...soldStateFields(formData),
  };

  const payload = isNew
    ? {
        ...base,
        added_by: user?.uid || "unknown",
        added_email: user?.email || "",
        timestamp: Date.now(),
      }
    : {
        ...base,
        // Remove any copy left on the public node by older versions; the
        // values now live in product_private/$id.
        admin_note: null,
        min_price: null,
        updatedAt: Date.now(),
      };

  // Final safety net: strip any remaining undefined values before DB write
  return stripUndefined(payload);
};
