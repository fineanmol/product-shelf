// src/utils/soldState.js
//
// Single source of truth for a product's "sold" state. A product is sold when
// `status === "sold"` or `sold_out === true` (older records may only carry
// one of the two). A sold product also carries:
//   - sold_at:    ms timestamp of the sale (set when marked sold, editable)
//   - sold_price: what it actually sold for (falls back to the listing price)
import { normalizePrice } from "./utils";

export const isProductSold = (product) =>
  !!product && (product.status === "sold" || product.sold_out === true);

// Fields to write when marking `product` sold. An already-sold product keeps
// its existing sale date, so re-marking it doesn't move the date to today.
export const markSoldFields = (product, now = Date.now()) => ({
  sold_out: true,
  status: "sold",
  sold_at: isProductSold(product) && product.sold_at ? product.sold_at : now,
});

// Fields to write when a product is no longer sold. `null` deletes the key in
// Firebase RTDB update() calls.
export const clearSoldFields = (status = "available") => ({
  sold_out: false,
  status,
  sold_at: null,
  sold_price: null,
});

// Copy of `product` with every sold field removed, for duplicating a listing.
export const withoutSoldFields = (product) => {
  // eslint-disable-next-line no-unused-vars
  const { sold_out, sold_at, sold_price, ...rest } = product;
  return rest;
};

// Price the product actually sold for: sold_price when recorded, else the
// listing price.
export const resolveSoldPrice = (product) => {
  const sold = normalizePrice(product?.sold_price);
  return sold > 0 ? sold : normalizePrice(product?.price);
};

const pad = (n) => String(n).padStart(2, "0");

// ms timestamp -> "YYYY-MM-DD" in local time, for <input type="date">.
export const toDateInputValue = (timestamp) => {
  if (!timestamp) return "";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// "YYYY-MM-DD" -> ms timestamp at local noon (noon keeps the calendar day
// stable across timezone/DST shifts). Returns null for empty/invalid input.
export const fromDateInputValue = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};
