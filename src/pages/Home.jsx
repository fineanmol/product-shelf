import React, { useEffect, useState, useMemo } from "react";
import { ref, push, set, onValue, limitToLast, query, getDatabase } from "firebase/database";
import { db, analytics } from "../firebase";
import { incrementInterestCount } from "../services/productsService";
import ProductCard from "../components/product/ProductCard";
import ProductInterestModal from "../components/product/ProductInterestModal";
import { showToast } from "../utils/showToast";
import { useNavigate } from "react-router-dom";
import { logEvent } from "firebase/analytics";
import FeedbackButton from "../components/FeedbackButton";
import StepsToBuy from "../components/StepsToBuy";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { FaSearch, FaFilter, FaPlus } from "react-icons/fa";
import PageHeader from "../components/shared/PageHeader";
import FilterBar from "../components/shared/FilterBar";
import LoadingSpinner from "../components/ui/LoadingSpinner";

const Home = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showInterestForm, setShowInterestForm] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [conditionFilter, setConditionFilter] = useState("");
  const [priceSort, setPriceSort] = useState("latest");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Optimized: Only fetch last 100 products initially
    const productsQuery = query(ref(db, "products"), limitToLast(100));

    const productListener = onValue(productsQuery, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const productList = Object.entries(data)
          .filter(
            ([, value]) => value && typeof value === "object" && value.title
          )
          .map(([id, item]) => ({ id, ...item }))
          .filter((p) => p.visible !== false);
        setItems(productList);
      }
      setLoading(false);
    });

    if (analytics) logEvent(analytics, "view_home");

    return () => {
      productListener();
    };
  }, []);

  const categoryOptions = useMemo(
    () => [...new Set(items.map((p) => p.category).filter(Boolean))].sort(),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items
      .filter((item) =>
        item.title.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .filter((item) => (statusFilter ? item.status === statusFilter : true))
      .filter((item) => {
        if (!conditionFilter) return true;
        const itemCond = (item.condition || item.age || "").toLowerCase();
        return itemCond === conditionFilter.toLowerCase();
      })
      .filter((item) => (categoryFilter ? item.category === categoryFilter : true))
      .sort((a, b) => {
        const priceA = typeof a.price === "number" && !isNaN(a.price) ? a.price : 0;
        const priceB = typeof b.price === "number" && !isNaN(b.price) ? b.price : 0;
        if (priceSort === "price-low") return priceA - priceB;
        if (priceSort === "price-high") return priceB - priceA;
        return (b.timestamp || 0) - (a.timestamp || 0);
      });
  }, [items, searchTerm, statusFilter, conditionFilter, categoryFilter, priceSort]);

  const handleInterestSubmit = async ({
    name,
    email,
    phone,
    message,
    delivery_preferences,
  }) => {
    const product = showInterestForm;
    try {
      const db = getDatabase();
      const newInterestRef = push(ref(db, `interests/${product.id}`));

      // Two independent writes: the interest record is create-only and
      // requires no auth (anonymous visitors submit this), while the
      // interestCount bump is scoped by its own narrower rule. Bundling
      // them in one atomic multi-path update previously made the whole
      // submission require auth, since RTDB validates every path in a
      // multi-path update against its own rule and rejects the write if
      // any single path fails.
      await set(newInterestRef, {
        name,
        email,
        phone,
        message: message || "",
        delivery_preferences,
        timestamp: Date.now(),
        resolved: false,
      });

      try {
        await incrementInterestCount(product.id);
      } catch (countErr) {
        // Non-fatal: the interest itself was recorded; the counter is a
        // display aggregate and can lag if this second write is rejected.
        console.error("Failed to increment interestCount:", countErr);
      }

      if (analytics)
        logEvent(analytics, "submit_interest", { product_id: product.id });
      showToast("✅ Thanks! Your interest was submitted.");
    } catch (err) {
      console.error("Submission failed:", err);
      // Rethrow so the interest modal stays on the form and tells the buyer.
      throw err;
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setConditionFilter("");
    setCategoryFilter("");
    setPriceSort("latest");
  };

  const hasActiveFilters =
    searchTerm || statusFilter || conditionFilter || categoryFilter || priceSort !== "latest";

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingSpinner text="Loading products..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header with Search - Using Reusable Component */}
      <PageHeader
        siteName="SkyMarket"
        searchValue={searchTerm}
        onSearchChange={(e) => setSearchTerm(e.target.value)}
        searchPlaceholder="Search products..."
        currentUser={currentUser}
        rightActions={
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              aria-label="Toggle filters"
              aria-pressed={showFilters}
              className={`flex h-11 items-center gap-2 px-4 rounded-lg border transition-colors text-sm font-bold ${
                showFilters || hasActiveFilters
                  ? "bg-stone-800 text-white border-stone-800"
                  : "bg-white text-stone-800 border-stone-300 hover:border-stone-800"
              }`}
            >
              <FaFilter className="text-sm" />
              <span className="hidden sm:inline">Filters</span>
              {hasActiveFilters && (
                <span className="bg-white text-stone-900 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold" aria-label="Filters active">
                  !
                </span>
              )}
            </button>

            {currentUser ? (
              <button
                onClick={() => navigate("/admin")}
                className="hidden sm:flex h-11 items-center gap-2 bg-brand-sky hover:bg-brand-navy text-white px-4 rounded-lg transition-colors text-sm font-bold"
              >
                Dashboard
              </button>
            ) : (
              <button
                onClick={() => navigate("/login")}
                className="hidden sm:flex h-11 items-center gap-2 bg-brand-sky hover:bg-brand-navy text-white px-4 rounded-lg transition-colors text-sm font-bold"
              >
                <FaPlus className="text-sm" />
                Sell
              </button>
            )}
          </div>
        }
      />

      {/* Hero Section */}
      <div>
        <div className="max-w-7xl mx-auto px-4 pt-8 pb-2 text-left sm:pt-10">
          <h2 className="text-display text-stone-900 mb-2 sm:text-display-lg">
            Discover Great Deals on <span className="text-brand-sky">SkyMarket</span>
          </h2>
          <p className="m-0 text-body-lg text-stone-600 max-w-xl">
            Your trusted local marketplace for buying and selling premium pre-loved items. Clean, safe, and secure.
          </p>
        </div>
      </div>

      {/* Expandable Filters - Using Reusable Component */}
      {showFilters && (
        <div className="bg-stone-50 border-b border-stone-200">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <FilterBar
              statusFilter={statusFilter}
              conditionFilter={conditionFilter}
              categoryFilter={categoryFilter}
              categories={categoryOptions}
              sortBy={priceSort}
              onStatusChange={setStatusFilter}
              onConditionChange={setConditionFilter}
              onCategoryChange={setCategoryFilter}
              onSortChange={setPriceSort}
              onClearFilters={clearFilters}
              hasActiveFilters={hasActiveFilters}
            />
          </div>
        </div>
      )}

      {/* Products Grid */}
      <main className="max-w-7xl mx-auto px-4 py-6 text-left">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-body text-stone-600">
            {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "product" : "products"}
          </p>
        </div>

        {filteredItems.length === 0 ? (
          <div className="text-center py-16">
            <FaSearch className="text-stone-400 text-5xl mx-auto mb-4" />
            <h3 className="text-title-lg text-stone-900 mb-2">
              No products found
            </h3>
            <p className="text-body text-stone-600">
              {items.length === 0
                ? "This shop has no products yet — check back soon"
                : "Try adjusting your search or filters"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-x-4 gap-y-8 sm:gap-x-5">
            {filteredItems.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                interestCount={product.interestCount || 0}
                onShowInterest={() => {
                  if (analytics)
                    logEvent(analytics, "open_interest_form", {
                      product_id: product.id,
                    });
                  setShowInterestForm(product);
                }}
                onImageClick={() => {
                  if (analytics)
                    logEvent(analytics, "view_product", {
                      product_id: product.id,
                    });
                  navigate(`/product/${product.id}`);
                }}
                onTitleClick={() => {
                  if (analytics)
                    logEvent(analytics, "view_product", {
                      product_id: product.id,
                    });
                  navigate(`/product/${product.id}`);
                }}
              />
            ))}
          </div>
        )}
      </main>

      {/* Interest Modal */}
      {showInterestForm && (
        <ProductInterestModal
          product={showInterestForm}
          onSubmit={handleInterestSubmit}
          onClose={() => setShowInterestForm(null)}
        />
      )}

      {/* Steps to Buy Section */}
      <StepsToBuy />

      <FeedbackButton />
    </div>
  );
};

export default Home;
