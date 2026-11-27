// src/components/admin/BulkActionConfirmModal.jsx
import React from "react";
import { FaTrash, FaEye, FaEyeSlash, FaBoxOpen, FaExclamationTriangle, FaTimesCircle, FaCopy } from "react-icons/fa";

const ACTION_CONFIG = {
  delete:     { color: "red",    icon: <FaTrash />,      label: "Delete",         verb: "permanently deleted" },
  hide:       { color: "gray",   icon: <FaEyeSlash />,   label: "Hide",           verb: "hidden from the public" },
  show:       { color: "blue",   icon: <FaEye />,        label: "Show",           verb: "made visible to the public" },
  available:  { color: "green",  icon: <FaBoxOpen />,    label: "Mark Available", verb: "marked as Available" },
  reserved:   { color: "amber",  icon: <FaBoxOpen />,    label: "Mark Reserved",  verb: "marked as Reserved" },
  soldOut:    { color: "red",    icon: <FaTimesCircle />,label: "Mark Sold Out",  verb: "marked as Sold Out" },
  unsoldOut:  { color: "green",  icon: <FaBoxOpen />,    label: "Unmark Sold Out",verb: "unmarked as Sold Out" },
  duplicate:  { color: "blue",   icon: <FaCopy />,       label: "Duplicate",      verb: "duplicated as new listings" },
};

const COLOR_MAP = {
  red:   { header: "bg-brand-danger-tint border-brand-danger-tint",   icon: "text-brand-danger",   btn: "bg-brand-danger hover:bg-brand-danger text-white" },
  gray:  { header: "bg-stone-50 border-stone-200", icon: "text-stone-500",  btn: "bg-stone-600 hover:bg-stone-700 text-white" },
  blue:  { header: "bg-brand-tint border-brand-mist", icon: "text-brand-sky",  btn: "bg-brand-sky hover:bg-brand-sky text-white" },
  green: { header: "bg-brand-success-tint border-brand-success-tint",icon:"text-brand-mint", btn: "bg-brand-mint hover:bg-brand-mint text-white" },
  amber: { header: "bg-brand-warn-tint border-brand-sunshine",icon:"text-brand-warn", btn: "bg-brand-warn hover:bg-brand-warn text-white" },
};

export default function BulkActionConfirmModal({ action, products, onConfirm, onCancel }) {
  if (!action || !products?.length) return null;

  const cfg = ACTION_CONFIG[action] || ACTION_CONFIG.delete;
  const colors = COLOR_MAP[cfg.color] || COLOR_MAP.red;
  const isDestructive = cfg.color === "red";

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-action-modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onCancel}
        data-testid="modal-backdrop"
      />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">

        {/* Header */}
        <div className={`flex items-start gap-4 p-5 border-b ${colors.header}`}>
          <div className={`text-2xl mt-0.5 flex-shrink-0 ${colors.icon}`}>
            {isDestructive ? <FaExclamationTriangle /> : cfg.icon}
          </div>
          <div>
            <h2 id="bulk-action-modal-title" className="font-bold text-stone-900 text-lg leading-tight">
              {cfg.label} {products.length} product{products.length !== 1 ? "s" : ""}?
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              {products.length === 1
                ? `"${products[0].title}" will be ${cfg.verb}.`
                : `These ${products.length} products will be ${cfg.verb}.`}
              {isDestructive && " This cannot be undone."}
            </p>
          </div>
        </div>

        {/* Product list */}
        <div className="max-h-52 overflow-y-auto divide-y divide-stone-100 bg-stone-50/50">
          {products.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-5 py-2.5">
              <img
                src={p.image || "/placeholder.png"}
                alt={p.title}
                className="w-9 h-9 rounded-lg object-cover border border-stone-200 flex-shrink-0"
                onError={(e) => { e.target.src = "/placeholder.png"; }}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-stone-800 truncate">{p.title}</p>
                <p className="text-xs text-stone-400">
                  {p.currency || "€"}{p.price} · {p.status || "available"}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 p-4 border-t bg-white">
          <button
            onClick={onCancel}
            className="px-5 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 font-medium text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-5 py-2 rounded-xl font-semibold text-sm transition-colors flex items-center gap-2 ${colors.btn}`}
          >
            {cfg.icon}
            {cfg.label}
          </button>
        </div>
      </div>
    </div>
  );
}
