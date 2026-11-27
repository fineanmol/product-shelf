import React, { useState } from "react";
import { FaCommentDots } from "react-icons/fa";
import FeedbackModal from "./FeedbackModal";

const FeedbackButton = () => {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      {/* Floating Feedback Button */}
      <button
        onClick={() => setShowModal(true)}
        aria-label="Send feedback"
        className="fixed bottom-6 right-6 bg-stone-800 hover:bg-stone-900 text-white rounded-full shadow-soft-lg transition-colors z-40"
      >
        {/* Mobile version - just icon */}
        <div className="block sm:hidden p-4">
          <FaCommentDots className="text-xl" />
        </div>

        {/* Desktop version - icon + text */}
        <div className="hidden sm:flex items-center gap-3 py-3 px-5">
          <FaCommentDots className="text-lg" />
          <span className="font-semibold">Feedback</span>
        </div>

      </button>

      {/* Feedback Modal */}
      <FeedbackModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </>
  );
};

export default FeedbackButton;
