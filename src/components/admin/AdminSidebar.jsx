// src/components/AdminSidebar.jsx
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { FaTimes, FaHome, FaBox, FaUsers, FaCommentDots, FaFileImport, FaChartLine } from "react-icons/fa";
import { getFormattedVersion } from "../../utils/version";

function AdminSidebar({ onClose, userRole }) {
  const location = useLocation();

  const baseLinks = [
    { to: "/admin", label: "Dashboard", icon: <FaHome /> },
    { to: "/admin/products", label: "Products", icon: <FaBox /> },
    { to: "/admin/products/bulk-import", label: "Bulk Import", icon: <FaFileImport /> },
  ];

  const adminOnlyLinks = [
    { to: "/admin/sales-report", label: "Sales Report", icon: <FaChartLine /> },
    { to: "/admin/users", label: "Users", icon: <FaUsers /> },
    { to: "/admin/feedback", label: "Feedback", icon: <FaCommentDots /> },
  ];

  const links = [
    ...baseLinks,
    ...(userRole?.isSuperAdmin ? adminOnlyLinks : []),
  ];

  const handleLinkClick = () => {
    // Only close on mobile (when onClose is provided and screen is small)
    if (onClose && window.innerWidth < 1024) {
      onClose();
    }
  };

  return (
    <div className="w-80 lg:w-64 bg-white flex flex-col h-full border-r border-stone-200 text-left">
      {/* Sidebar header */}
      <div className="px-5 py-5 border-b border-stone-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-brand-mist rounded-lg flex items-center justify-center">
              <span className="text-stone-900 font-extrabold text-sm">S</span>
            </div>
            <div>
              <span className="font-extrabold text-base text-stone-900">Admin Panel</span>
              <p className="text-stone-600 text-xs">Management Console</p>
            </div>
          </div>
          {onClose && (
            <button
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 transition-colors"
              onClick={onClose}
              aria-label="Close sidebar"
            >
              <FaTimes />
            </button>
          )}
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto p-4 space-y-1">
        {links.map((link) => {
          const isActive = location.pathname === link.to;
          return (
            <Link
              key={link.to}
              to={link.to}
              onClick={handleLinkClick}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[44px] items-center px-3 rounded-lg transition-colors ${
                isActive
                  ? "bg-brand-tint text-brand-sky font-bold"
                  : "text-stone-700 font-medium hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              <span className="mr-3 text-lg">{link.icon}</span>
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-stone-200 bg-stone-50">
        <div className="text-center">
          <p className="text-xs text-stone-500">
            Admin Panel {getFormattedVersion()}
          </p>
          <p className="text-xs text-stone-500">
            {new Date().getFullYear()} • Marketplace
          </p>
        </div>
      </div>
    </div>
  );
}

export default AdminSidebar;
