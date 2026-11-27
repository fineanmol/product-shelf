// src/pages/admin/edit-product.jsx
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getDatabase, ref, get } from "firebase/database";
import ProductManager from "../../components/product/ProductManager";
import { withPrivateFields } from "../../services/productsService";

const EditProduct = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [refreshToggle, setRefreshToggle] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      const db = getDatabase();
      const snapshot = await get(ref(db, `products/${id}`));
      if (snapshot.exists()) {
        const [withNotes] = await withPrivateFields([{ id, ...snapshot.val() }]);
        setProduct(withNotes);
      } else {
        navigate("/admin/products");
      }
    };
    fetchProduct();
  }, [id, navigate, refreshToggle]);

  const handleRefresh = () => setRefreshToggle((prev) => !prev);

  if (!product) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-sky mx-auto mb-4"></div>
          <p className="text-stone-600">Loading product...</p>
        </div>
      </div>
    );
  }

  return <ProductManager product={product} onRefresh={handleRefresh} />;
};

export default EditProduct;
