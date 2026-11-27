import React, { useState } from "react";
import { FaShareAlt } from "react-icons/fa";
import { currencySymbols } from "../../utils/utils";
import { shareProductWithFeedback } from "../../utils/shareUtils";
import { isProductSold } from "../../utils/soldState";

// "very good" -> "Very Good" (plain text; the emoji labels read as clutter).
const conditionText = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const statusPill = (product) => {
  if (isProductSold(product)) return { label: "Sold Out", className: "bg-brand-navy text-white" };
  if (product.status === "reserved") return { label: "Reserved", className: "bg-brand-sunshine text-stone-900" };
  return { label: "Available", className: "bg-brand-success-tint text-brand-mint-text" };
};

const ProductCard = ({ product, onShowInterest, interestCount, onImageClick, onTitleClick }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const isSoldOut = isProductSold(product);
  const pill = statusPill(product);
  const symbol = currencySymbols[product.currency] || "€";
  const hasDiscount = product.original_price && product.price && product.original_price > product.price;
  const discount = hasDiscount
    ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
    : 0;

  const meta = [
    product.age || product.condition ? conditionText(product.age || product.condition) : null,
    product.delivery_options?.includes("Shipping") ? "Shipping" : null,
    product.delivery_options?.includes("Pick Up") ? "Pickup" : null,
    interestCount > 0 ? `${interestCount} interested` : null,
  ].filter(Boolean);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white text-left transition-shadow hover:shadow-soft-md">
      {/* Image */}
      <div className="relative overflow-hidden bg-stone-100">
        <button
          type="button"
          onClick={onImageClick}
          aria-label={`View ${product.title}`}
          className="block aspect-[4/5] w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-sky"
        >
          {!imageLoaded && <span className="absolute inset-0 skeleton" />}
          <img
            src={product.image || "/placeholder.png"}
            alt=""
            loading="lazy"
            className={`h-full w-full object-cover transition-[transform,opacity] duration-500 group-hover:scale-[1.03] ${
              imageLoaded ? (isSoldOut ? "opacity-60 grayscale-[40%]" : "opacity-100") : "opacity-0"
            }`}
            onLoad={() => setImageLoaded(true)}
            onError={(e) => {
              e.target.src = "/placeholder.png";
              setImageLoaded(true);
            }}
          />
        </button>
        {pill && (
          <span
            className={`pointer-events-none absolute left-2.5 top-2.5 rounded px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider ${pill.className}`}
          >
            {pill.label}
          </span>
        )}
        <button
          type="button"
          onClick={() => shareProductWithFeedback(product)}
          aria-label={`Share ${product.title}`}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow-soft transition-colors hover:bg-white"
        >
          <FaShareAlt className="text-sm" aria-hidden="true" />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col gap-1 px-3 pt-3">
        <h3 className="text-sm font-medium leading-snug text-stone-800">
          <button
            type="button"
            onClick={onTitleClick}
            className="line-clamp-2 text-left hover:text-brand-sky"
            title={product.title}
          >
            {product.title}
          </button>
        </h3>

        <p className="m-0 flex flex-wrap items-baseline gap-x-2">
          {product.price === 0 ? (
            <span className="text-base font-extrabold text-brand-mint-text">Free</span>
          ) : (
            <span className="text-base font-extrabold text-stone-900">
              {symbol}
              {product.price}
            </span>
          )}
          {hasDiscount && (
            <>
              <span className="text-[13px] text-stone-500 line-through">
                {symbol}
                {product.original_price}
              </span>
              <span className="text-[13px] font-bold text-brand-coral">{discount}% OFF</span>
            </>
          )}
        </p>

        {meta.length > 0 && <p className="m-0 text-xs text-stone-600">{meta.join(" · ")}</p>}
      </div>

      {/* Action */}
      <button
        type="button"
        onClick={() => !isSoldOut && onShowInterest()}
        disabled={isSoldOut}
        className={`mx-3 mb-3 mt-3 h-10 rounded-lg text-sm font-bold transition-colors ${
          isSoldOut
            ? "cursor-not-allowed bg-stone-100 text-stone-500"
            : "bg-brand-sky text-white hover:bg-brand-navy"
        }`}
      >
        {isSoldOut ? "Sold Out" : "I'm Interested"}
      </button>
    </article>
  );
};

export default ProductCard;
