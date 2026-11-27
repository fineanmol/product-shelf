/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Misty blue palette (redesign, Nov 2026). Token names are kept so
        // every existing class picks up the new colours; the values changed:
        //   navy  -> slate ink        sky   -> dusty blue (primary action)
        //   mint  -> sage (success)   coral -> muted rust (deals, danger)
        //   sunshine -> pale sand (reserved)
        // All are dark enough for white text, so "bg-brand-sky text-white"
        // and "hover:bg-brand-mint" buttons stay readable (WCAG AA).
        brand: {
          navy: "#2b3440",
          sky: "#3f6e8c",
          sunshine: "#f1e6c8",
          mint: "#2f6b55",
          coral: "#a6532f",
          "sky-text": "#3f6e8c",
          "mint-text": "#2f6b55",
          mist: "#8db3cc",
          tint: "#e7eff5",
          // Status colours (text on white passes WCAG AA; tints are fills).
          danger: "#a93f3f",
          "danger-tint": "#f6e3e1",
          "success-tint": "#e2f0ea",
          warn: "#7a5418",
          "warn-tint": "#f6eed9",
        },
        // Cool grey-blue neutrals. 500+ pass WCAG AA as text on white/50.
        stone: {
          50: "#f6f8fa",
          100: "#eef2f5",
          200: "#e3e8ee",
          300: "#cfd7df",
          400: "#94a0ac",
          500: "#64707d",
          600: "#5a6672",
          700: "#4f5b68",
          800: "#3a4552",
          900: "#2b3440",
        },
      },
      fontSize: {
        // One shared type scale used consistently across all redesigned
        // pages, instead of each page picking its own ad hoc sizes.
        "display-lg": ["2.75rem", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "700" }],
        "display": ["2.25rem", { lineHeight: "1.15", letterSpacing: "-0.015em", fontWeight: "700" }],
        "title-lg": ["1.5rem", { lineHeight: "1.3", fontWeight: "600" }],
        "title": ["1.25rem", { lineHeight: "1.35", fontWeight: "600" }],
        "body-lg": ["1.0625rem", { lineHeight: "1.6" }],
        "body": ["0.9375rem", { lineHeight: "1.6" }],
        "caption": ["0.8125rem", { lineHeight: "1.5" }],
      },
      boxShadow: {
        // Soft, single-layer shadows -- restrained, not the heavy multi-layer
        // "glass glow" the old system used.
        "soft": "0 1px 2px rgba(43, 52, 64, 0.06), 0 1px 3px rgba(43, 52, 64, 0.08)",
        "soft-md": "0 2px 8px rgba(43, 52, 64, 0.08)",
        "soft-lg": "0 4px 16px rgba(43, 52, 64, 0.1)",
      },
      borderRadius: {
        "xl2": "1.25rem",
      },
    },
  },
  plugins: [],
};
