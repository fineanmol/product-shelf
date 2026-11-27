// src/components/forms/ToggleSwitch.jsx
import React from "react";

const ToggleSwitch = ({ label, checked, onChange, disabled = false, valueLabel }) => {
  // Determine label dynamically; valueLabel overrides it (e.g. "Sold").
  const statusLabel = valueLabel ??
    (label === "Status"
      ? checked
        ? "Available"
        : "Reserved"
      : checked
      ? "Visible"
      : "Hidden");

  const statusColor = checked && !valueLabel ? "bg-brand-mint text-white" : "bg-stone-200 text-stone-800";
  
  return (
    <label
      className={`flex items-center gap-3 ${
        disabled ? "cursor-not-allowed opacity-70" : ""
      }`}
    >
      <span className="text-sm font-medium">{label}</span>

      <div className="toggle-wrapper">
        <input
          type="checkbox"
          className="toggle-checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          role="switch"
          aria-checked={checked}
          aria-label={`${label}: ${statusLabel}`}
        />
        <span className="toggle-slider" />
      </div>

      <span
        className={`w-20 text-center px-2 py-1 text-xs font-semibold rounded-full ${statusColor}`}
      >
        {statusLabel}
      </span>
    </label>
  );
};

export default ToggleSwitch;
