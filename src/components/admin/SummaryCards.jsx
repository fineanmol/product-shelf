// src/components/admin/SummaryCards.jsx
import React, { useEffect, useState, useMemo } from "react";
import { getDatabase, ref, get } from "firebase/database";
import { FaBox, FaUsers, FaCommentDots, FaClock } from "react-icons/fa";
import { getCurrentUserRole } from "../../utils/permissions";
import { getAllProducts, getOwnedProducts } from "../../services/productsService";

function SummaryCards() {
  const [productCount, setProductCount] = useState(0);
  const [interestCount, setInterestCount] = useState(0);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const fetchCounts = async () => {
      setLoading(true);
      const db = getDatabase();

      try {
        // Get current user role
        const userRoleData = await getCurrentUserRole();
        setUserRole(userRoleData);

        // Fetch products
        let productsList;
        if (userRoleData.isSuperAdmin) {
          productsList = await getAllProducts();
        } else {
          // Non-superadmins only ever fetch their own products, via the owner index
          // (products/.read is public, but a plain fetch-then-filter would still
          // download every seller's inventory to the browser before discarding it).
          productsList = await getOwnedProducts(userRoleData.user?.uid);
        }

        setProductCount(productsList.length);

        // Fetch interests
        const interestsSnapshot = await get(ref(db, "interests"));
        const interestsData = interestsSnapshot.val() || {};

        let totalInterests = 0;
        if (userRoleData.isSuperAdmin) {
          // Super admins see all interests - optimize with reduce
          totalInterests = Object.values(interestsData).reduce(
            (total, productInterests) => {
              return total + Object.keys(productInterests || {}).length;
            },
            0
          );
        } else {
          // Editors only see interests for their products - optimize with forEach
          const userProductIds = productsList.map((p) => p.id);
          userProductIds.forEach((productId) => {
            if (interestsData[productId]) {
              totalInterests += Object.keys(interestsData[productId]).length;
            }
          });
        }

        setInterestCount(totalInterests);

        // Fetch feedback (only for super admins)
        if (userRoleData.isSuperAdmin) {
          const feedbackSnapshot = await get(ref(db, "feedback"));
          const feedbackData = feedbackSnapshot.val() || {};
          const feedbackArray = Object.values(feedbackData);

          setFeedbackCount(feedbackArray.length);
          // Optimize filtering operation
          const pendingCount = feedbackArray.filter(
            (item) =>
              !item.status ||
              item.status === "todo" ||
              item.status === "in progress"
          ).length;
          setPendingFeedbackCount(pendingCount);
        } else {
          setFeedbackCount(0);
          setPendingFeedbackCount(0);
        }
      } catch (error) {
        console.error("Error fetching counts:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchCounts();
  }, []);

  // Memoize card configuration to prevent re-creation on every render
  const cards = useMemo(() => {
    const baseCards = [
      {
        title: "My Products",
        value: productCount,
        icon: <FaBox className="text-brand-sky" />,
        bgColor: "bg-brand-tint",
      },
      {
        title: "Customer Interests",
        value: interestCount,
        icon: <FaUsers className="text-brand-mint" />,
        bgColor: "bg-brand-success-tint",
      },
    ];

    const adminOnlyCards = [
      {
        title: "Total Feedback",
        value: feedbackCount,
        icon: <FaCommentDots className="text-brand-navy" />,
        bgColor: "bg-brand-tint",
      },
      {
        title: "Pending Feedback",
        value: pendingFeedbackCount,
        icon: <FaClock className="text-brand-warn" />,
        bgColor: "bg-brand-warn-tint",
      },
    ];

    return userRole?.isSuperAdmin
      ? [...baseCards, ...adminOnlyCards]
      : baseCards;
  }, [
    productCount,
    interestCount,
    feedbackCount,
    pendingFeedbackCount,
    userRole,
  ]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[...Array(4)].map((_, index) => (
          <div
            key={index}
            className="bg-white rounded-lg shadow-sm border p-6 animate-pulse"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-stone-200 rounded-lg"></div>
              <div className="flex-1">
                <div className="h-4 bg-stone-200 rounded w-24 mb-2"></div>
                <div className="h-6 bg-stone-200 rounded w-16"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card, index) => (
        <div
          key={index}
          className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow"
        >
          <div className="flex items-center gap-4">
            <div
              className={`w-12 h-12 ${card.bgColor} rounded-lg flex items-center justify-center`}
            >
              {card.icon}
            </div>
            <div>
              <p className="text-sm text-stone-600">{card.title}</p>
              <p className="text-2xl font-bold text-stone-900">{card.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default SummaryCards;
