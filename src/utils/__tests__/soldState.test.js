// src/utils/__tests__/soldState.test.js
import {
  isProductSold,
  markSoldFields,
  clearSoldFields,
  withoutSoldFields,
  resolveSoldPrice,
  resolveSoldShipping,
  resolveSoldNet,
  toDateInputValue,
  fromDateInputValue,
} from "../soldState";
import { buildProductPayload } from "../buildProductPayload";

describe("soldState", () => {
  it("treats status 'sold' or legacy sold_out as sold", () => {
    expect(isProductSold({ status: "sold" })).toBe(true);
    expect(isProductSold({ status: "available", sold_out: true })).toBe(true);
    expect(isProductSold({ status: "reserved" })).toBe(false);
    expect(isProductSold(undefined)).toBe(false);
  });

  it("stamps sold_at when marking sold, but keeps an existing sale date", () => {
    expect(markSoldFields({ status: "available" }, 1000)).toEqual({ sold_out: true, status: "sold", sold_at: 1000 });
    expect(markSoldFields({ status: "sold", sold_at: 500 }, 1000).sold_at).toBe(500);
    // A stale sold_at on an unsold product must not be reused
    expect(markSoldFields({ status: "available", sold_at: 500 }, 1000).sold_at).toBe(1000);
  });

  it("clears every sold field", () => {
    expect(clearSoldFields("reserved")).toEqual({ sold_out: false, status: "reserved", sold_at: null, sold_price: null, sold_shipping: null });
  });

  it("strips sold fields for duplicates", () => {
    expect(withoutSoldFields({ title: "x", sold_out: true, sold_at: 1, sold_price: 5, sold_shipping: 2 })).toEqual({ title: "x" });
  });

  it("uses sold_price when set, else the listing price", () => {
    expect(resolveSoldPrice({ price: 50, sold_price: 40 })).toBe(40);
    expect(resolveSoldPrice({ price: 50, sold_price: "" })).toBe(50);
    expect(resolveSoldPrice({ price: "50" })).toBe(50);
  });

  it("round-trips date input values in local time", () => {
    const ts = fromDateInputValue("2026-03-15");
    expect(toDateInputValue(ts)).toBe("2026-03-15");
    expect(fromDateInputValue("")).toBeNull();
    expect(toDateInputValue(null)).toBe("");
  });
});

describe("buildProductPayload sold handling", () => {
  beforeAll(() => vi.useFakeTimers().setSystemTime(new Date("2026-05-31T18:00:00Z")));
  afterAll(() => vi.useRealTimers());

  it("normalizes sold_price and does not invent a sale date for a sold product", () => {
    const payload = buildProductPayload({ title: "A", price: 50, sold_out: true, sold_price: "€42.5" }, null, false);
    expect(payload).toMatchObject({ status: "sold", sold_out: true, sold_price: 42.5 });
    expect(payload).not.toHaveProperty("sold_at");
  });

  it("keeps a chosen sold date", () => {
    const payload = buildProductPayload({ title: "A", price: 50, status: "sold", sold_at: 123 }, null, false);
    expect(payload.sold_at).toBe(123);
    expect(payload.sold_out).toBe(true);
    expect(payload.sold_price).toBeNull();
  });

  it("passes null clears through when un-marking sold", () => {
    const payload = buildProductPayload({ title: "A", price: 50, sold_out: false, status: "available", sold_at: null, sold_price: null }, null, false);
    expect(payload).toMatchObject({ status: "available", sold_out: false, sold_at: null, sold_price: null });
  });
});

describe("shipping and net", () => {
  it("treats a sold price of 0 as given away, not as missing", () => {
    expect(resolveSoldPrice({ price: 9, sold_price: 0 })).toBe(0);
  });

  it("computes net as sold price minus shipping", () => {
    expect(resolveSoldShipping({ sold_shipping: 7.69 })).toBe(7.69);
    expect(resolveSoldNet({ price: 59.9, sold_price: 33, sold_shipping: 7.69 })).toBe(25.31);
    expect(resolveSoldNet({ price: 10, sold_price: 10 })).toBe(10);
  });

  it("payload keeps 0 and normalises shipping, empty stays unrecorded", () => {
    const p = buildProductPayload({ title: "A", price: 5, status: "sold", sold_price: 0, sold_shipping: "€5.80" }, null, false);
    expect(p.sold_price).toBe(0);
    expect(p.sold_shipping).toBe(5.8);
    const q = buildProductPayload({ title: "A", price: 5, status: "sold", sold_price: "", sold_shipping: "" }, null, false);
    expect(q.sold_price).toBeNull();
    expect(q.sold_shipping).toBeNull();
  });
});
