// src/components/StepsToBuy.jsx
import React from "react";

const STEPS = [
  {
    title: "Show Interest",
    text: "Tap “I'm Interested” on any product to let the seller know you're interested and explore delivery options.",
    dot: "bg-brand-tint text-brand-sky",
  },
  {
    title: "Fill Your Details",
    text: "Provide your basic contact info so we can confirm the transaction and coordinate pickup or shipping details.",
    dot: "bg-[#e2f0ea] text-brand-mint-text",
  },
  {
    title: "Receive Your Product",
    text: "The seller will contact you to finalize. Pay securely on pickup or receive trackable shipping.",
    dot: "bg-brand-sunshine text-stone-900",
  },
];

const StepsToBuy = () => (
  <section className="border-t border-stone-200 bg-stone-50 text-left">
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="mb-6">
        <h2 className="text-title-lg font-extrabold text-stone-900">How to Buy in 3 Easy Steps</h2>
        <p className="mt-1 text-body text-stone-600">
          A clean, secure, and straightforward process to get the products you love.
        </p>
      </div>
      <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex flex-col gap-2 rounded-lg border border-stone-200 bg-white p-5">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold ${step.dot}`}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <h3 className="text-base font-bold text-stone-900">{step.title}</h3>
            <p className="text-sm leading-relaxed text-stone-700">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default StepsToBuy;
