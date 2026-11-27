import React from "react";
import AdminFeedback from "./AdminFeedback";

function FeedbackPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="text-left">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[28px] font-extrabold text-stone-900">Feedback Management</h1>
              <p className="text-stone-600 mt-1">
                Manage customer feedback and feature requests.
              </p>
            </div>
          </div>
        </div>

        {/* Feedback Component */}
        <AdminFeedback />
      </div>
    </div>
  );
}

export default FeedbackPage; 