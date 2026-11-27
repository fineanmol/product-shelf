import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ref, push, set } from "firebase/database";
import { getSellerPhone } from "../services/sellerContact";
import { db, analytics } from "../firebase";
import { getProduct, incrementInterestCount } from "../services/productsService";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import ProductInterestModal from "../components/product/ProductInterestModal";
import PageHeader from "../components/shared/PageHeader";
import { shareProductWithFeedback } from "../utils/shareUtils";
import {
  FaHome,
  FaChevronRight,
  FaTruck,
  FaStore,
  FaShareAlt,
  FaGlobe,
  FaWhatsapp,
} from "react-icons/fa";
import { isProductSold } from "../utils/soldState";
import { logEvent } from "firebase/analytics";
import { currencySymbols, sourceLabel } from "../utils/utils";
import AnimatedButton from "../components/ui/AnimatedButton";
import LoadingSpinner from "../components/ui/LoadingSpinner";

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showInterestForm, setShowInterestForm] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [sellerPhone, setSellerPhone] = useState(null);

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setError(null);
      try {
        const productData = await getProduct(id);
        if (productData) {
          setProduct(productData);

          if (productData.added_by) {
            // The seller's WhatsApp number is read from the public
            // sellers/$uid/phone (users/$uid is private). Best-effort: a
            // failure just means no WhatsApp button, same as no phone.
            try {
              const phone = await getSellerPhone(db, productData.added_by);
              if (phone) setSellerPhone(phone);
            } catch (sellerErr) {
              console.error("Could not load seller contact info:", sellerErr);
            }
          }
        } else {
          setError("Product not found.");
        }
      } catch (err) {
        console.error("Failed to load product:", err);
        setError("Failed to load product.");
      }
      setLoading(false);
    };
    fetchProduct();
    if (analytics) logEvent(analytics, "view_product_page", { product_id: id });
  }, [id]);

  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  const handleShare = async () => {
    if (analytics) {
      logEvent(analytics, "share_product", { product_id: product?.id });
    }

    await shareProductWithFeedback(product);
  };

  const calculateSavings = () => {
    if (product.original_price && product.price) {
      return (product.original_price - product.price).toFixed(2);
    }
    return 0;
  };

  const calculateDiscount = () => {
    if (product.original_price && product.price) {
      return Math.round(
        ((product.original_price - product.price) / product.original_price) *
          100
      );
    }
    return 0;
  };

  const getDeliveryIcon = (option) => {
    const icons = {
      shipping: <FaTruck className="text-brand-sky" />,
      "pick up": <FaStore className="text-brand-mint" />,
      pickup: <FaStore className="text-brand-mint" />,
    };
    return icons[option.toLowerCase()] || <FaTruck className="text-brand-sky" />;
  };

  const formatPrice = (price, currency = "EUR") => {
    return `${currencySymbols[currency] || "€"}${price}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="bg-white border border-stone-200 rounded-xl shadow-soft p-8 text-center">
          <LoadingSpinner text="Loading product details..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="bg-white border border-stone-200 rounded-xl shadow-soft p-8 text-center max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-title-lg text-brand-coral mb-2">{error}</h2>
          <p className="text-body text-stone-700 mb-6">
            The product you're looking for might have been removed or doesn't
            exist.
          </p>
          <AnimatedButton variant="primary" onClick={() => navigate("/")}>
            <FaHome className="mr-2" />
            Back to Home
          </AnimatedButton>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const isSold = isProductSold(product);
  const hasDiscount = calculateSavings() > 0 && product.original_price > product.price;
  const hasSourceLink = product.url && /^https?:\/\//i.test(product.url);
  const status = isSold
    ? { label: "Sold Out", className: "bg-brand-navy text-white" }
    : product.status === "reserved"
    ? { label: "Reserved", className: "bg-brand-sunshine text-stone-900" }
    : { label: "Available", className: "bg-[#e2f0ea] text-brand-mint-text" };
  const deliveryDetail = (option) =>
    option.toLowerCase() === "shipping"
      ? { title: "Shipping", text: "Arrives in 2-3 business days" }
      : { title: "Pick Up", text: "Pickup from Berlin, 10317" };

  return (
    <div className="min-h-screen bg-white text-left">
      {/* Header */}
      <PageHeader
        siteName="SkyMarket"
        searchValue=""
        onSearchChange={() => {}}
        currentUser={currentUser}
        rightActions={
          <button
            onClick={() => navigate("/")}
            aria-label="Back to Home"
            className="flex h-11 items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 text-sm font-bold text-stone-800 transition-colors hover:bg-stone-50"
          >
            <FaHome className="text-sm" />
            <span className="hidden sm:inline">Back to Home</span>
          </button>
        }
      />

      <main className="mx-auto max-w-6xl px-4 pb-14">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 py-4 text-caption text-stone-600">
          <Link to="/" className="hover:text-brand-sky">Home</Link>
          <FaChevronRight className="text-[10px]" aria-hidden="true" />
          <span className="max-w-xs truncate font-semibold text-stone-900">{product.title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          {/* Image */}
          <div className="relative aspect-square overflow-hidden rounded-lg bg-stone-100">
            {product.image ? (
              <img src={product.image} alt={product.title} className="h-full w-full object-contain" />
            ) : (
              <img src="/placeholder.png" alt="" className="h-full w-full object-contain" />
            )}
            {hasDiscount && (
              <span className="absolute left-3 top-3 rounded bg-white px-2.5 py-1 text-sm font-extrabold text-brand-coral">
                -{calculateDiscount()}% OFF
              </span>
            )}
            <button
              onClick={handleShare}
              aria-label="Share this product"
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-800 shadow-soft hover:bg-stone-50"
            >
              <FaShareAlt />
            </button>
          </div>

          {/* Info */}
          <section className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className={`rounded px-2.5 py-1 uppercase tracking-wider ${status.className}`}>{status.label}</span>
              <span className="rounded bg-stone-100 px-2.5 py-1 text-stone-800">{product.condition || product.age || "New"}</span>
              {product.source && <span className="rounded bg-stone-100 px-2.5 py-1 text-stone-800">From {sourceLabel(product.source)}</span>}
            </div>

            <h1 className="text-display font-extrabold text-stone-900">{product.title}</h1>

            <div className="border-y border-stone-200 py-4">
              <p className="flex flex-wrap items-baseline gap-3">
                <span className="text-display font-extrabold text-stone-900">
                  {formatPrice(product.price, product.currency)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-title text-stone-500 line-through">
                      {formatPrice(product.original_price, product.currency)}
                    </span>
                    <span className="text-title font-extrabold text-brand-coral">{calculateDiscount()}% OFF</span>
                  </>
                )}
              </p>
              {hasDiscount && (
                <p className="mt-1 text-body font-bold text-brand-mint-text">
                  You save {formatPrice(calculateSavings(), product.currency)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => !isSold && setShowInterestForm(true)}
                disabled={isSold}
                className={`h-[52px] rounded-lg text-base font-extrabold transition-colors ${
                  isSold ? "cursor-not-allowed bg-stone-100 text-stone-600" : "bg-brand-sky text-white hover:bg-brand-navy"
                }`}
              >
                {isSold ? "Sold Out" : "I'm Interested"}
              </button>
              {((sellerPhone && !isSold) || hasSourceLink) && (
                <div className="flex flex-wrap gap-3">
                  {sellerPhone && !isSold && (
                    <a
                      href={`https://wa.me/${sellerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
                        `Hi, I'm interested in your product "${product.title}" listed on SkyMarket!`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 flex-1 basis-48 items-center justify-center gap-2 rounded-lg bg-[#25D366] font-extrabold text-[#08311B] hover:bg-[#20ba5a]"
                    >
                      <FaWhatsapp className="text-xl" aria-hidden="true" />
                      Chat on WhatsApp
                    </a>
                  )}
                  {hasSourceLink && (
                    <a
                      href={product.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 flex-1 basis-48 items-center justify-center gap-2 rounded-lg border border-stone-800 font-bold text-stone-800 hover:bg-stone-50"
                    >
                      <FaGlobe aria-hidden="true" />
                      View Original
                    </a>
                  )}
                </div>
              )}
            </div>

            {product.delivery_options?.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-widest text-stone-600">Delivery Options</h2>
                <div className="flex flex-wrap gap-3">
                  {product.delivery_options.map((option) => {
                    const d = deliveryDetail(option);
                    return (
                      <div key={option} className="flex flex-1 basis-48 items-center gap-3 rounded-lg border border-stone-200 p-3.5">
                        <span className="text-xl" aria-hidden="true">{getDeliveryIcon(option)}</span>
                        <div>
                          <div className="font-bold text-stone-900">{d.title}</div>
                          <div className="text-caption text-stone-600">{d.text}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Description + specifications */}
        <section className="mt-10 grid grid-cols-1 gap-10 border-t border-stone-200 pt-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="mb-2 text-title font-extrabold text-stone-900">Description</h2>
            <p className="whitespace-pre-line text-body leading-relaxed text-stone-700">
              {product.description || "No description available for this product."}
            </p>
          </div>
          <div>
            <h2 className="mb-2 text-title font-extrabold text-stone-900">Specifications</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-body">
              {product.source && (
                <>
                  <dt className="text-stone-600">Source</dt>
                  <dd className="break-words font-semibold text-stone-900">{sourceLabel(product.source)}</dd>
                </>
              )}
              {product.available_from && (
                <>
                  <dt className="text-stone-600">Available From</dt>
                  <dd className="font-semibold text-stone-900">{product.available_from}</dd>
                </>
              )}
              <dt className="text-stone-600">Currency</dt>
              <dd className="font-semibold text-stone-900">{product.currency || "EUR"}</dd>
              {product.timestamp && (
                <>
                  <dt className="text-stone-600">Listed On</dt>
                  <dd className="font-semibold text-stone-900">{new Date(product.timestamp).toLocaleDateString()}</dd>
                </>
              )}
            </dl>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-stone-50">
        <div className="mx-auto max-w-6xl px-4 py-5 text-caption text-stone-600">
          © {new Date().getFullYear()} SkyMarket. All rights reserved.
        </div>
      </footer>

      {/* Interest Modal */}
      {showInterestForm && (
        <ProductInterestModal
          product={product}
          onClose={() => setShowInterestForm(false)}
          onSubmit={async (interestData) => {
            try {
              const newInterestRef = push(ref(db, `interests/${product.id}`));

              // Two independent writes, same reasoning as Home.jsx's
              // handleInterestSubmit: the interest record is create-only
              // and needs no auth; the counter uses its own transaction
              // so it can't block or be blocked by the interest write.
              await set(newInterestRef, {
                name: interestData.name,
                email: interestData.email,
                phone: interestData.phone,
                message: interestData.message,
                delivery_preferences: interestData.delivery_preferences,
                timestamp: interestData.timestamp,
                resolved: false,
              });

              try {
                await incrementInterestCount(product.id);
                setProduct((prev) => {
                  if (!prev) return null;
                  return {
                    ...prev,
                    interestCount: (prev.interestCount || 0) + 1,
                  };
                });
              } catch (countErr) {
                console.error("Failed to increment interestCount:", countErr);
              }

              if (analytics) {
                logEvent(analytics, "submit_interest", {
                  product_id: product.id,
                });
              }
            } catch (err) {
              console.error("Database update failed for interest submission:", err);
              // Rethrow so the interest modal shows the failure instead of "Thank You".
              throw err;
            }
          }}
        />
      )}
    </div>
  );
};

export default ProductDetails;
