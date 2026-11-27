// Share utility functions for consistent sharing across the app
import { currencySymbols } from "./utils";
import { showToast } from "./showToast";

// Copies text, using the async Clipboard API where allowed and the old
// execCommand route otherwise. Returns true when the text was copied.
const copyToClipboard = async (text) => {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.warn("Clipboard API failed, trying execCommand", error);
    }
  }
  try {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.setAttribute("readonly", "");
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textArea);
    return copied;
  } catch (error) {
    console.warn("execCommand copy failed", error);
    return false;
  }
};

/**
 * Share via the native share sheet (phones, some desktops); otherwise copy the
 * link. Results:
 *   { success: true,  method: "native" }
 *   { success: true,  method: "clipboard", message }
 *   { success: false, cancelled: true }          user closed the share sheet
 *   { success: false, url }                      nothing worked; show the url
 */
export const handleShare = async ({ title, text, url }) => {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return { success: true, method: "native" };
    } catch (error) {
      // Closing the share sheet is not an error and must not fall through to
      // copying (or the user gets a surprise "copied" toast).
      if (error?.name === "AbortError") return { success: false, cancelled: true };
      console.warn("Native share failed, copying the link instead", error);
    }
  }

  // Copy just the link: it pastes cleanly anywhere and previews in chat apps.
  if (await copyToClipboard(url)) {
    return { success: true, method: "clipboard", message: "Link copied to clipboard!" };
  }
  return { success: false, url };
};

/**
 * Create a shareable product URL
 */
export const createProductShareUrl = (productId) => `${window.location.origin}/product/${productId}`;

// Short share text, e.g. "Very Good headphones for €89 on SkyMarket!".
export const buildProductShareData = (product) => {
  const symbol = currencySymbols[product.currency] || "€";
  const condition = product.condition || product.age;
  const description = (product.description || "").trim();
  const lines = [`Check out this ${condition ? `${condition} ` : ""}item for ${symbol}${product.price} on SkyMarket!`];
  if (description) lines.push(description.length > 100 ? `${description.substring(0, 100)}...` : description);
  return {
    title: `${product.title} - SkyMarket`,
    text: lines.join("\n\n"),
    url: createProductShareUrl(product.id),
  };
};

/**
 * Share a specific product with proper formatting
 */
export const shareProduct = async (product) => {
  if (!product) {
    console.error("No product provided for sharing");
    return { success: false, error: "No product data" };
  }
  return handleShare(buildProductShareData(product));
};

/**
 * Share a product and tell the user what happened. Every share button calls
 * this so they all behave the same.
 */
export const shareProductWithFeedback = async (product) => {
  const result = await shareProduct(product);
  if (result.success && result.message) showToast(`🔗 ${result.message}`);
  else if (!result.success && !result.cancelled) {
    showToast(result.url ? `Copy this link: ${result.url}` : "❌ Could not share product. Please try again.");
  }
  return result;
};

/**
 * Share the general marketplace
 */
export const shareMarketplace = async () =>
  handleShare({
    title: "SkyMarket - Your Trusted Marketplace",
    text: "Discover amazing products at great prices on SkyMarket!",
    url: window.location.origin,
  });

/**
 * Generic share function for any content
 */
export const shareContent = async (title, text, url = window.location.href) => handleShare({ title, text, url });
