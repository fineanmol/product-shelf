import React, { useEffect, useState } from "react";
import { showToast } from "../../utils/showToast";
import { getCurrentUserRole } from "../../utils/permissions";
import { useNavigate } from "react-router-dom";
import { getAuth } from "firebase/auth";

import ProductFormFields from "./ProductFormFields";
import ProductPreview from "./ProductPreview";
import {
  buildProductPayload,
  buildPrivatePayload,
  PRIVATE_FIELDS,
} from "../../utils/buildProductPayload";
import {
  createProduct,
  updateProduct,
  deleteProduct,
  setProductPrivate,
} from "../../services/productsService";
import ProductToggles from "./ProductToggles";
import { usePageTitle } from "../../hooks/usePageTitle";
import { FaSave, FaPlus, FaEye, FaTrash, FaArrowLeft } from "react-icons/fa";

const initial = {
  title: "",
  description: "",
  image: "",
  price: "",
  original_price: "",
  discount: 20,
  status: "available",
  visible: true,
  source: "Amazon",
  available_from: "Now",
  currency: "EUR",
  category: "Other",
  url: "",
  delivery_options: ["Pick Up", "Shipping"],
  admin_note: "",
};

const ProductManager = ({ product = null, onRefresh = null }) => {
  const isEditMode = !!product;
  const [formData, setFormData] = useState(
    isEditMode
      ? {
          ...product,
          status: product.status || "available",
          visible: product.visible !== false,
          source: product.source || "Amazon",
          available_from: product.available_from || "Now",
          category: product.category || "Other",
          delivery_options: product.delivery_options || ["Pick Up", "Shipping"],
        }
      : initial
  );

  const [showPreview, setShowPreview] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingAccess, setLoadingAccess] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchAccess() {
      try {
        const { isSuperAdmin } = await getCurrentUserRole();
        setIsSuperAdmin(isSuperAdmin);
      } catch (error) {
        console.error("Error fetching user access:", error);
        setIsSuperAdmin(false);
      } finally {
        setLoadingAccess(false);
      }
    }
    fetchAccess();
  }, []);

  usePageTitle({
    prefix: isEditMode ? "Editing Product" : "Adding Product",
    value: formData.title,
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validateForm = () => {
    if (!formData.title.trim()) {
      showToast("❌ Product title is required");
      return false;
    }

    if (!formData.price || formData.price <= 0) {
      showToast("❌ Please enter a valid price");
      return false;
    }

    // Buyers must pick a delivery method to send an interest.
    if (!Array.isArray(formData.delivery_options) || formData.delivery_options.length === 0) {
      showToast("❌ Select at least one delivery option (Shipping or Pickup)");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();

    if (!validateForm()) return;

    setLoading(true);
    try {
      const auth = getAuth();
      const user = auth.currentUser;

      if (isEditMode) {
        const payload = buildProductPayload(formData, null, false);
        const privateFields = buildPrivatePayload(formData, false);
        if (product._privateReadFailed) {
          // The stored notes couldn't be loaded, so the form doesn't know
          // them: touch neither the private node nor the public copies.
          PRIVATE_FIELDS.forEach((key) => delete payload[key]);
          showToast("⚠️ Internal notes couldn't be loaded, so they weren't changed");
        } else {
          // Private copy first. Only once it is stored may the public copy be
          // removed (the payload nulls admin_note/min_price); if it is
          // refused, keep the values on the public node so nothing is lost.
          try {
            await setProductPrivate(product.id, privateFields);
          } catch (privErr) {
            console.error("Private fields not saved, keeping public copy:", privErr);
            PRIVATE_FIELDS.forEach((key) => {
              payload[key] = privateFields[key] ?? null;
            });
          }
        }
        await updateProduct(product.id, payload);
        showToast("✅ Product updated successfully");
        onRefresh?.();
      } else {
        const payload = buildProductPayload(formData, user, true);
        const privateFields = buildPrivatePayload(formData, true);
        const newId = await createProduct(payload, user.uid);
        try {
          await setProductPrivate(newId, privateFields);
        } catch (privErr) {
          console.error("Private fields not saved, storing on product:", privErr);
          await updateProduct(newId, privateFields);
        }
        showToast("✅ Product added successfully");
        setFormData(initial);
      }

      setShowPreview(false);
      navigate("/admin/products");
    } catch (error) {
      console.error("Error saving product:", error);
      showToast("❌ Failed to save product");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditMode) return;

    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${formData.title}"?`
    );
    if (confirmDelete) {
      setLoading(true);
      try {
        await deleteProduct(product.id, product.added_by);
        showToast("✅ Product deleted successfully");
        navigate("/admin/products");
      } catch (error) {
        console.error("Error deleting product:", error);
        showToast("❌ Failed to delete product");
        setLoading(false);
      }
    }
  };

  if (loadingAccess) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-sky mx-auto mb-4"></div>
          <p className="text-stone-600">Loading access...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="text-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate("/admin/products")}
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 transition-colors"
                title="Back to Products"
                aria-label="Back to Products"
              >
                <FaArrowLeft />
              </button>
              <div>
                <h1 className="text-[26px] font-extrabold text-stone-900">
                  {isEditMode ? "Edit Product" : "Add New Product"}
                </h1>
                <p className="text-stone-600 mt-1">
                  {isEditMode
                    ? "Update product details and manage visibility"
                    : "Create a new product listing for your marketplace"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Main Content */}
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
            {/* Form Section */}
            <div className="xl:col-span-4 space-y-6">
              {/* Product Form Fields */}
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="bg-stone-50 border-b p-4">
                  <h2 className="text-base font-bold text-stone-900">
                    Product Details
                  </h2>
                  <p className="text-stone-600 text-sm">
                    {isEditMode
                      ? "Edit the product information below"
                      : "Enter the basic product information"}
                  </p>
                </div>
                <div className="p-6">
                  <ProductFormFields
                    formData={formData}
                    setFormData={setFormData}
                    handleChange={handleChange}
                    canEdit={true}
                    isSuperAdmin={isSuperAdmin}
                  />
                </div>
              </div>

              {/* Product Settings */}
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="bg-stone-50 border-b p-4">
                  <h2 className="text-base font-bold text-stone-900">
                    Product Settings
                  </h2>
                  <p className="text-stone-600 text-sm">
                    Configure availability and visibility options
                  </p>
                </div>
                <div className="p-6">
                  <ProductToggles
                    formData={formData}
                    setFormData={setFormData}
                    canEdit={true}
                  />
                </div>
              </div>
            </div>

            {/* Actions Sidebar */}
            <div className="xl:col-span-1 space-y-6">

              {/* Action Buttons */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h3 className="text-base font-bold text-stone-900 mb-4">Actions</h3>

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 bg-brand-sky hover:bg-brand-navy disabled:bg-stone-400 text-white font-medium py-3 px-4 rounded-lg transition-colors"
                  >
                    {isEditMode ? (
                      <FaSave className="text-sm" />
                    ) : (
                      <FaPlus className="text-sm" />
                    )}
                    {loading
                      ? isEditMode
                        ? "Saving..."
                        : "Adding..."
                      : isEditMode
                      ? "Save Changes"
                      : "Add Product"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPreview(true)}
                    className="w-full flex items-center justify-center gap-2 bg-white border-2 border-brand-navy text-brand-navy hover:bg-brand-navy hover:text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                  >
                    <FaEye className="text-sm" />
                    Preview
                  </button>

                  {isEditMode && (
                    <div className="border-t pt-3 mt-4">
                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 border border-brand-danger bg-white text-brand-danger hover:bg-brand-danger-tint disabled:opacity-50 font-bold py-3 px-4 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <FaTrash className="text-sm" />
                        Delete Product
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Form Tips */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h3 className="text-base font-bold text-stone-900 mb-4">Tips</h3>
                <div className="space-y-3 text-sm text-stone-600">
                  <div className="flex items-start gap-2">
                    <span className="text-brand-sky font-bold">•</span>
                    <p>Use high-quality images for better visibility</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-brand-sky font-bold">•</span>
                    <p>Write detailed descriptions to attract buyers</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-brand-sky font-bold">•</span>
                    <p>Set competitive pricing for faster sales</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-brand-sky font-bold">•</span>
                    <p>Preview your product before publishing</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Preview Modal */}
        {showPreview && (
          <ProductPreview
            formData={formData}
            onClose={() => setShowPreview(false)}
          />
        )}
      </div>
    </div>
  );
};

export default ProductManager;
