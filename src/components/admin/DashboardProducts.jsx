// src/components/admin/DashboardProducts.jsx
import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { getCurrentUserRole } from "../../utils/permissions";
import { getAllProducts, getOwnedProducts } from "../../services/productsService";

const DashboardProducts = () => {
  const [allProducts, setAllProducts] = useState([]);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const fetchProducts = async () => {
      // Get current user role
      const userRoleData = await getCurrentUserRole();
      setUserRole(userRoleData);

      if (userRoleData.isSuperAdmin) {
        const entries = await getAllProducts();
        setAllProducts(entries);
        return;
      }

      // Non-superadmins only ever fetch their own products, via the owner index
      // (products/.read is public, but a plain fetch-then-filter would still
      // download every seller's inventory to the browser before discarding it).
      const ownedProducts = await getOwnedProducts(userRoleData.user?.uid);
      setAllProducts(ownedProducts);
    };

    fetchProducts();
  }, []);

  // Memoize expensive sorting and slicing operations
  const products = useMemo(() => {
    if (!allProducts.length || !userRole) return [];

    // Sort by timestamp descending and take top 5
    return [...allProducts]
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 5);
  }, [allProducts, userRole]);

  if (!products.length) {
    return <p className="text-stone-500">No products found.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto text-sm text-left">
        <thead className="bg-stone-100 text-stone-700 uppercase text-xs">
          <tr>
            <th className="px-4 py-2">Image</th>
            <th className="px-4 py-2">Product</th>
            <th className="px-4 py-2">Price</th>
            <th className="px-4 py-2">Status</th>
            <th className="px-4 py-2">Created</th>
            <th className="px-4 py-2 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y text-stone-700">
          {products.map((product) => (
            <tr key={product.id} className="hover:bg-stone-50 transition">
              <td className="px-4 py-2">
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.title}
                    className="w-12 h-12 object-cover rounded shadow"
                  />
                ) : (
                  <div className="w-12 h-12 bg-stone-200 rounded flex items-center justify-center text-stone-500">
                    N/A
                  </div>
                )}
              </td>

              <td
                className="px-4 py-2 max-w-[160px] whitespace-nowrap overflow-hidden overflow-ellipsis"
                title={product.title}
              >
                {product.title || "Untitled"}
              </td>

              <td className="px-4 py-2">
                {product.price != null ? `€${product.price}` : "--"}
              </td>

              <td className="px-4 py-2">
                <span
                  className={
                    product.status === "available"
                      ? "inline-block px-2 py-1 text-xs rounded bg-brand-success-tint text-brand-mint"
                      : "inline-block px-2 py-1 text-xs rounded bg-brand-danger-tint text-brand-danger"
                  }
                >
                  {product.status || "Unknown"}
                </span>
              </td>

              <td className="px-4 py-2 text-stone-500">
                {product.timestamp
                  ? new Date(product.timestamp).toLocaleDateString()
                  : "--"}
              </td>

              <td className="px-4 py-2 text-right">
                <Link
                  to={`/admin/products/edit/${product.id}`}
                  className="text-brand-sky hover:underline text-sm"
                >
                  Edit
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Show link to "All Products" if you have a dedicated page */}
      <div className="text-right mt-3">
        <Link
          to="/admin/products"
          className="inline-block text-brand-sky hover:underline text-sm font-medium"
        >
          View All Products
        </Link>
      </div>
    </div>
  );
};

export default DashboardProducts;
