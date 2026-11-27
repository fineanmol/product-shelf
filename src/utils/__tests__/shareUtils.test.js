// src/utils/__tests__/shareUtils.test.js
import { handleShare, buildProductShareData, shareProductWithFeedback } from "../shareUtils";
import * as toast from "../showToast";

const data = { title: "Lamp - SkyMarket", text: "Check it out", url: "https://shop.test/product/p1" };

describe("handleShare", () => {
  const original = { share: navigator.share, clipboard: navigator.clipboard, secure: window.isSecureContext };

  afterEach(() => {
    Object.defineProperty(navigator, "share", { value: original.share, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: original.clipboard, configurable: true });
    Object.defineProperty(window, "isSecureContext", { value: original.secure, configurable: true });
  });

  it("uses the native share sheet when available", async () => {
    const share = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await expect(handleShare(data)).resolves.toEqual({ success: true, method: "native" });
    expect(share).toHaveBeenCalledWith(data);
  });

  it("treats closing the share sheet as a cancel, not an error or a copy", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "share", {
      value: vi.fn().mockRejectedValue(Object.assign(new Error("x"), { name: "AbortError" })),
      configurable: true,
    });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await expect(handleShare(data)).resolves.toEqual({ success: false, cancelled: true });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies only the link when there is no share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
    const result = await handleShare(data);
    expect(result).toMatchObject({ success: true, method: "clipboard" });
    expect(writeText).toHaveBeenCalledWith("https://shop.test/product/p1");
  });
});

describe("buildProductShareData", () => {
  it("never prints 'undefined' and uses the product's currency symbol", () => {
    const share = buildProductShareData({ id: "p1", title: "Lamp", price: 15, currency: "GBP" });
    expect(share.text).not.toMatch(/undefined/);
    expect(share.text).toContain("£15");
    expect(share.url).toMatch(/\/product\/p1$/);
  });
});

describe("shareProductWithFeedback", () => {
  it("shows no toast when the user cancels", async () => {
    const spy = vi.spyOn(toast, "showToast");
    Object.defineProperty(navigator, "share", {
      value: vi.fn().mockRejectedValue(Object.assign(new Error("x"), { name: "AbortError" })),
      configurable: true,
    });
    await shareProductWithFeedback({ id: "p1", title: "Lamp", price: 1 });
    expect(spy).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });
});
