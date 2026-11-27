// src/components/forms/ProductToggles.jsx
import React from "react";
import ToggleSwitch from "./ToggleSwitch";
import { isProductSold } from "../../utils/soldState";

const ProductToggles = ({ formData, setFormData, canEdit }) => (
  <div className="flex justify-around flex-wrap gap-4">
    <ToggleSwitch
      label="Status"
      checked={formData.status === "available"}
      onChange={() =>
        setFormData((prev) => ({
          ...prev,
          status: prev.status === "available" ? "reserved" : "available",
        }))
      }
      // A sold product's status is driven by "Mark as Sold Out"; flipping it
      // here would leave sold_out/sold_at behind on an "available" product.
      disabled={!canEdit || isProductSold(formData)}
      valueLabel={isProductSold(formData) ? "Sold" : undefined}
    />

    <ToggleSwitch
      label="Visible"
      checked={formData.visible !== false}
      onChange={() =>
        setFormData((prev) => ({
          ...prev,
          visible: !prev.visible,
        }))
      }
      disabled={!canEdit}
    />
  </div>
);

export default ProductToggles;
