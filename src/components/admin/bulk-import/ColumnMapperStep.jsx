// src/components/admin/bulk-import/ColumnMapperStep.jsx
import React from "react";
import { FIELD_DEFS } from "../../../utils/bulkImportUtils";
import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";

export default function ColumnMapperStep({ headers, mapping, onChange, sampleRow }) {
  const unmappedRequired = FIELD_DEFS.filter(
    (f) => f.required && !mapping[f.key]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-brand-navy">Map Your Columns</h2>
        <p className="text-sm text-stone-500 mt-1">
          Match each product field to the corresponding column from your file.
          Required fields are marked with <span className="text-brand-danger font-semibold">*</span>.
        </p>
      </div>

      {unmappedRequired.length > 0 && (
        <div
          className="flex items-start gap-3 p-3 bg-brand-warn-tint border border-brand-sunshine rounded-xl text-sm"
          aria-live="polite"
        >
          <FaExclamationTriangle className="text-brand-warn mt-0.5 flex-shrink-0" />
          <p className="text-brand-warn">
            <strong>Required fields not yet mapped:</strong>{" "}
            {unmappedRequired.map((f) => f.label).join(", ")}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {FIELD_DEFS.map((field) => {
          const mapped = mapping[field.key];
          const sample = mapped && sampleRow ? sampleRow[mapped] : null;
          return (
            <div
              key={field.key}
              className={`grid grid-cols-12 items-center gap-3 p-3 rounded-xl border transition-colors ${
                mapped
                  ? "bg-brand-success-tint/50 border-brand-success-tint"
                  : field.required
                  ? "bg-brand-danger-tint/40 border-brand-danger-tint"
                  : "bg-stone-50 border-stone-100"
              }`}
            >
              {/* Field label */}
              <div className="col-span-4 flex items-center gap-2 min-w-0">
                {mapped ? (
                  <FaCheckCircle className="text-brand-mint text-sm flex-shrink-0" />
                ) : (
                  <span className="w-3 h-3 rounded-full border-2 border-stone-300 flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-stone-800 text-sm truncate">
                    {field.label}
                    {field.required && <span className="text-brand-danger ml-0.5">*</span>}
                  </p>
                  <p className="text-xs text-stone-400 truncate">{field.description}</p>
                </div>
              </div>

              {/* Column select */}
              <div className="col-span-4">
                <select
                  value={mapping[field.key] || ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  aria-label={`Source column mapped to ${field.label}${field.required ? " (required)" : ""}`}
                  className="w-full text-sm border border-stone-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-sky focus:border-transparent transition-all"
                >
                  <option value="">— Not mapped —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>

              {/* Sample value */}
              <div className="col-span-4">
                {sample !== null && sample !== undefined && sample !== "" ? (
                  <span className="inline-block bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs text-stone-600 max-w-full truncate font-mono">
                    {String(sample)}
                  </span>
                ) : mapped ? (
                  <span className="text-xs text-stone-400 italic">— empty in row 1 —</span>
                ) : (
                  <span className="text-xs text-stone-300 italic">no column selected</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
