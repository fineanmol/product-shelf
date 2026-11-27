import React, { useEffect, useState, useMemo } from "react";
import { getDatabase, ref, get, update } from "firebase/database";
import { FaWhatsapp } from "react-icons/fa";
import SearchInput from "../shared/SearchInput";
import ExportCSVButton from "../shared/ExportCSVButton";
import { getCurrentUserRole, getOwnedProductIds } from "../../utils/permissions";
import { showToast } from "../../utils/showToast";

const ITEMS_PER_PAGE = 10;

const InterestsTable = () => {
  const [interests, setInterests] = useState([]);
  const [products, setProducts] = useState({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState("active");
  // True when a non-superAdmin editor's interests fetch was denied by the
  // database rules (interests/.read is superAdmin-only, with no per-product
  // ownership exception today), so we can show an explanatory empty state
  // instead of crashing or surfacing a raw Firebase error.
  const [interestsRestricted, setInterestsRestricted] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search]);

  const handleToggleResolve = async (productId, interestId, currentResolved) => {
    try {
      const db = getDatabase();
      const interestRef = ref(db, `interests/${productId}/${interestId}`);
      await update(interestRef, { resolved: !currentResolved });
      
      setInterests((prev) =>
        prev.map((i) =>
          i.productId === productId && i.interestId === interestId
            ? { ...i, resolved: !currentResolved }
            : i
        )
      );
      showToast(`✅ Interest marked as ${!currentResolved ? "Resolved" : "Active"}`);
    } catch (err) {
      console.error("Error toggling resolve state:", err);
      showToast("❌ Failed to update interest status");
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      const db = getDatabase();

      // Get current user role
      const userRoleData = await getCurrentUserRole();

      if (userRoleData.isSuperAdmin) {
        // Superadmins are entitled to see everything: keep fetching the full
        // interests and products trees, unchanged.
        const [interestsSnap, productsSnap] = await Promise.all([
          get(ref(db, "interests")),
          get(ref(db, "products")),
        ]);

        let productsList = {};
        if (productsSnap.exists()) {
          productsList = productsSnap.val();
          setProducts(productsList);
        }

        const interestList = [];
        if (interestsSnap.exists()) {
          const rawData = interestsSnap.val();
          Object.entries(rawData).forEach(([productId, entries]) => {
            // Only include interests for products the user can see
            if (productsList[productId]) {
              Object.entries(entries).forEach(([interestId, entry]) => {
                interestList.push({
                  ...entry,
                  interestId,
                  productId,
                });
              });
            }
          });

          setInterests(interestList);
        }
        return;
      }

      // Non-superadmins: fetch only their own product IDs via the owner
      // index, then fetch each owned product individually, instead of
      // downloading the full (rules-public) products tree and filtering it
      // client-side.
      const ownedIds = await getOwnedProductIds(userRoleData.user?.uid);
      const ownedProductEntries = await Promise.all(
        ownedIds.map(async (id) => {
          const snap = await get(ref(db, `products/${id}`));
          return snap.exists() ? [id, snap.val()] : null;
        })
      );
      const productsList = Object.fromEntries(
        ownedProductEntries.filter(Boolean)
      );
      setProducts(productsList);

      // interests/.read is restricted to superAdmins only today, with no
      // per-product ownership exception -- so interests/<productId> is also
      // rules-denied for a non-superAdmin editor, even for their own
      // products. Fetch per-product and gracefully degrade to an empty,
      // explained state on PERMISSION_DENIED rather than crashing or
      // surfacing a raw Firebase error.
      const interestList = [];
      let anyPermissionDenied = false;
      await Promise.all(
        ownedIds.map(async (productId) => {
          try {
            const snap = await get(ref(db, `interests/${productId}`));
            if (snap.exists()) {
              const entries = snap.val();
              Object.entries(entries).forEach(([interestId, entry]) => {
                interestList.push({
                  ...entry,
                  interestId,
                  productId,
                });
              });
            }
          } catch (err) {
            if (err?.code === "PERMISSION_DENIED") {
              anyPermissionDenied = true;
            } else {
              console.error(
                `Error fetching interests for product ${productId}:`,
                err
              );
            }
          }
        })
      );

      setInterests(interestList);
      setInterestsRestricted(anyPermissionDenied);
    };

    fetchData();
  }, []);

  // Memoize expensive filtering and sorting operations
  const filteredAndSorted = useMemo(() => {
    return interests
      .slice() // Create a copy to avoid mutating original array
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .filter((i) => {
        const matchesTab = activeTab === "resolved" ? !!i.resolved : !i.resolved;
        const matchesSearch = `${i.name} ${i.email} ${i.phone}`
          .toLowerCase()
          .includes(search.toLowerCase());
        return matchesTab && matchesSearch;
      });
  }, [interests, search, activeTab]);

  // Memoize pagination calculation
  const { paginated, totalPages } = useMemo(() => {
    const totalPages = Math.ceil(filteredAndSorted.length / ITEMS_PER_PAGE);
    const paginated = filteredAndSorted.slice(
      (page - 1) * ITEMS_PER_PAGE,
      page * ITEMS_PER_PAGE
    );
    return { paginated, totalPages };
  }, [filteredAndSorted, page]);

  // Memoize export data to prevent re-computation
  const exportData = useMemo(() => {
    return filteredAndSorted.map((i) => ({
      name: i.name,
      email: i.email,
      phone: i.phone,
      product: products[i.productId]?.title || "—",
      deliveryPreference: i.deliveryPreference,
      timestamp: i.timestamp ? new Date(i.timestamp).toLocaleString() : "—",
    }));
  }, [filteredAndSorted, products]);

  return (
    <div className="p-6 bg-white shadow-sm rounded-xl mt-10 border border-stone-100">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b pb-4 border-stone-100">
        <div className="flex flex-wrap items-center gap-4">
          <h3 className="text-xl font-bold text-stone-800">Interested Users</h3>
          <div className="flex bg-stone-100 p-0.5 rounded-lg border border-stone-200">
            <button
              onClick={() => setActiveTab("active")}
              aria-pressed={activeTab === "active"}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${
                activeTab === "active"
                  ? "bg-white text-brand-navy shadow-sm"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setActiveTab("resolved")}
              aria-pressed={activeTab === "resolved"}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${
                activeTab === "resolved"
                  ? "bg-white text-brand-navy shadow-sm"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              Resolved
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search name, email or phone"
          />
          <ExportCSVButton
            data={exportData}
            headers={[
              "name",
              "email",
              "phone",
              "product",
              "deliveryPreference",
              "timestamp",
            ]}
            filename="interests.csv"
          />
        </div>
      </div>

      {interestsRestricted ? (
        <p className="text-sm text-stone-500">
          Interest details are only visible to admins.
        </p>
      ) : filteredAndSorted.length === 0 ? (
        <p className="text-sm text-stone-500">No matching users found.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm table-auto border rounded">
              <thead className="bg-stone-50 text-stone-600 text-left border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Delivery</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((entry, index) => (
                  <tr
                    key={index}
                    className="border-t hover:bg-stone-50/50 transition whitespace-nowrap align-middle"
                  >
                    <td className="px-4 py-3 text-stone-500 font-medium">
                      {(page - 1) * ITEMS_PER_PAGE + index + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-800">{entry.name}</td>
                    <td className="px-4 py-3 text-stone-600">{entry.email}</td>
                    <td className="px-4 py-3 text-stone-600">{entry.phone}</td>
                    <td className="px-4 py-3 text-stone-800">
                      {products[entry.productId]?.title || "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {entry.deliveryPreference || "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {entry.timestamp
                        ? new Date(entry.timestamp).toLocaleString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleToggleResolve(entry.productId, entry.interestId, entry.resolved)}
                        aria-pressed={entry.resolved}
                        aria-label={`Mark ${entry.name}'s interest as ${entry.resolved ? "Active" : "Resolved"}`}
                        className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all ${
                          entry.resolved
                            ? "bg-brand-success-tint text-brand-mint-text border-brand-success-tint hover:bg-brand-success-tint"
                            : "bg-brand-warn-tint text-brand-warn border-brand-sunshine hover:bg-brand-warn-tint"
                        }`}
                      >
                        {entry.resolved ? "Resolved" : "Active"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {entry.phone && (
                        <a
                          href={`https://wa.me/${entry.phone.replace(
                            /\D/g,
                            ""
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex text-brand-mint hover:text-brand-mint-text text-lg transition-colors p-1"
                          title="Chat on WhatsApp"
                          aria-label={`Message ${entry.name} on WhatsApp`}
                        >
                          <FaWhatsapp />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex justify-end items-center mt-4 gap-2 text-sm">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              Prev
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default InterestsTable;
