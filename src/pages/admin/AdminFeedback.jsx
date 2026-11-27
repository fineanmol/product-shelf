import React, { useEffect, useState, useMemo } from "react";
import { ref, onValue, update } from "firebase/database";
import { db, analytics } from "../../firebase";
import { showToast } from "../../utils/showToast";
import { logEvent } from "firebase/analytics";
import emailjs from "emailjs-com";
import {
  FaBug,
  FaLightbulb,
  FaSearch,
  FaCheckCircle,
  FaClock,
  FaTools,
  FaTimes,
  FaExclamationTriangle,
  FaUser,
  FaCalendar,
  FaTag,
  FaFlag,
} from "react-icons/fa";

const AdminFeedback = () => {
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(null);

  useEffect(() => {
    const feedbackRef = ref(db, "feedback");
    const unsubscribe = onValue(feedbackRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const feedbackList = Object.entries(data).map(([id, item]) => ({
          id,
          ...item,
        }));
        setFeedback(feedbackList);
      } else {
        setFeedback([]);
      }
      setLoading(false);
    }, (err) => {
      // Without an error callback a refused read left the spinner forever.
      console.error("Failed to load feedback:", err);
      showToast("❌ Failed to load feedback");
      setLoading(false);
    });

    // Log admin feedback view
    if (analytics) logEvent(analytics, "admin_view_feedback");

    return () => unsubscribe();
  }, []);

  const updateFeedbackStatus = async (feedbackId, newStatus) => {
    setUpdatingStatus(feedbackId);
    try {
      await update(ref(db, `feedback/${feedbackId}`), {
        status: newStatus,
        updatedAt: Date.now(),
      });

      showToast(`✅ Status updated to "${newStatus}"`);
      if (analytics) {
        logEvent(analytics, "admin_update_feedback_status", {
          feedback_id: feedbackId,
          new_status: newStatus,
        });
      }

      // Notify the original submitter by email, if they provided one.
      // This is best-effort: the RTDB status write above has already
      // succeeded and must not be rolled back or blocked by an email
      // failure, so this runs in its own try/catch and only logs on error.
      const feedbackItem = feedback.find((item) => item.id === feedbackId);
      const submitterEmail = feedbackItem?.email?.trim();
      if (submitterEmail) {
        try {
          // TODO(EmailJS dashboard setup required before this succeeds in production):
          // "template_feedback_status_update" is a PLACEHOLDER template ID. It must be
          // created in the EmailJS dashboard (same account/service as "service_kff4yqy",
          // used by ProductInterestModal.jsx) before this send will actually deliver mail.
          // The template must accept these variables: title, status, name, message.
          await emailjs.send(
            "service_kff4yqy",
            "template_feedback_status_update",
            {
              name: feedbackItem?.name || "there",
              title: feedbackItem?.title || "your feedback",
              status: newStatus,
              email: submitterEmail,
              message: `Hi,\n\nThe status of your feedback "${
                feedbackItem?.title || ""
              }" has been updated to "${newStatus}".\n\nThank you for helping us improve!`,
              time: new Date().toLocaleString(),
            },
            "hjrAAqHXUVuBPn-AD"
          );
        } catch (emailError) {
          // Do not surface this to the admin as an error toast; the status
          // update itself succeeded regardless of email delivery.
          console.error(
            "Failed to send feedback status-update email:",
            emailError
          );
        }
      }
    } catch (error) {
      console.error("Failed to update feedback status:", error);
      showToast("❌ Failed to update status");
    } finally {
      setUpdatingStatus(null);
    }
  };

  // Memoize expensive filtering and sorting operations
  const filteredFeedback = useMemo(() => {
    // First sort by timestamp descending (newest first)
    const sorted = [...feedback].sort(
      (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
    );

    // Then apply filters
    return sorted
      .filter(
        (item) =>
          item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.description?.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .filter((item) => (typeFilter ? item.type === typeFilter : true))
      .filter((item) => (statusFilter ? item.status === statusFilter : true))
      .filter((item) =>
        priorityFilter ? item.priority === priorityFilter : true
      );
  }, [feedback, searchTerm, typeFilter, statusFilter, priorityFilter]);

  const getStatusIcon = (status) => {
    const icons = {
      todo: <FaClock className="text-brand-sky" />,
      "in progress": <FaTools className="text-brand-warn" />,
      resolved: <FaCheckCircle className="text-brand-mint" />,
      "not required": <FaTimes className="text-stone-500" />,
    };
    return icons[status] || <FaClock className="text-brand-sky" />;
  };

  const getStatusColor = (status) => {
    const colors = {
      todo: "bg-brand-tint text-brand-sky",
      "in progress": "bg-brand-warn-tint text-brand-warn",
      resolved: "bg-brand-success-tint text-brand-mint-text",
      "not required": "bg-stone-100 text-stone-800",
    };
    return colors[status] || "bg-brand-tint text-brand-sky";
  };

  const getPriorityColor = (priority) => {
    const colors = {
      low: "bg-stone-100 text-stone-800",
      medium: "bg-brand-tint text-brand-sky",
      high: "bg-brand-warn-tint text-brand-warn",
      urgent: "bg-brand-danger-tint text-brand-danger",
    };
    return colors[priority] || "bg-stone-100 text-stone-800";
  };

  const getTypeIcon = (type) => {
    return type === "feature" ? (
      <FaLightbulb className="text-brand-warn" />
    ) : (
      <FaBug className="text-brand-danger" />
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-brand-sky border-t-transparent rounded-full animate-spin"></div>
          <div className="text-stone-600">Loading feedback...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex flex-wrap gap-4">
          {/* Search */}
          <div className="flex-1 min-w-64">
            <div className="relative">
              <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search feedback..."
                className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sky"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Type Filter */}
          <select
            className="border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-sky"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Types</option>
            <option value="feature">Feature Requests</option>
            <option value="bug">Bug Reports</option>
          </select>

          {/* Status Filter */}
          <select
            className="border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-sky"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Status</option>
            <option value="todo">Todo</option>
            <option value="in progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="not required">Not Required</option>
          </select>

          {/* Priority Filter */}
          <select
            className="border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-sky"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
      </div>

      {/* Feedback List */}
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div className="bg-stone-50 border-b p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-stone-900">All Feedback</h3>
              <p className="text-stone-600 text-sm">
                Total: {feedback.length} | Filtered: {filteredFeedback.length}
              </p>
            </div>
          </div>
        </div>

        {filteredFeedback.length === 0 ? (
          <div className="p-8 text-center text-stone-500">
            <FaExclamationTriangle className="text-4xl mx-auto mb-4 text-stone-300" />
            <p>No feedback found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                    Feedback
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                    Details
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredFeedback.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50">
                    <td className="px-6 py-4">
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 mt-1">
                          {getTypeIcon(item.type)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-stone-900 truncate">
                            {item.title}
                          </div>
                          <div className="text-sm text-stone-500 line-clamp-2">
                            {item.description}
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(
                                item.priority
                              )}`}
                            >
                              <FaFlag className="inline mr-1" />
                              {item.priority}
                            </span>
                            <span className="px-2 py-1 bg-stone-100 text-stone-700 rounded-full text-xs font-medium">
                              <FaTag className="inline mr-1" />
                              {item.category}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="text-sm space-y-1">
                        {item.email && (
                          <div className="flex items-center gap-1 text-stone-600">
                            <FaUser className="text-xs" />
                            <span>{item.email}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-stone-600">
                          <FaCalendar className="text-xs" />
                          <span>
                            {new Date(item.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                          item.status
                        )}`}
                      >
                        {getStatusIcon(item.status)}
                        {item.status || "todo"}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <select
                          value={item.status || "todo"}
                          onChange={(e) =>
                            updateFeedbackStatus(item.id, e.target.value)
                          }
                          disabled={updatingStatus === item.id}
                          className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-brand-sky disabled:opacity-50"
                        >
                          <option value="todo">Todo</option>
                          <option value="in progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="not required">Not Required</option>
                        </select>

                        <button
                          onClick={() => setSelectedFeedback(item)}
                          className="text-brand-sky hover:text-brand-sky text-sm font-medium"
                        >
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Feedback Detail Modal */}
      {selectedFeedback && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-detail-modal-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[95vh] overflow-hidden">
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-brand-sky to-brand-sky p-6 text-white">
              <button
                onClick={() => setSelectedFeedback(null)}
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm flex items-center justify-center text-white hover:text-stone-100 transition-all duration-200"
                aria-label="Close modal"
              >
                <FaTimes className="text-lg" />
              </button>

              <div className="flex items-start gap-4 pr-12">
                <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0">
                  {getTypeIcon(selectedFeedback.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
                        selectedFeedback.type === "feature"
                          ? "bg-brand-warn-tint text-brand-warn"
                          : "bg-brand-danger-tint text-brand-danger"
                      }`}
                    >
                      {selectedFeedback.type === "feature" ? (
                        <>
                          <FaLightbulb className="text-brand-warn" />
                          Feature Request
                        </>
                      ) : (
                        <>
                          <FaBug className="text-brand-danger" />
                          Bug Report
                        </>
                      )}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${getStatusColor(
                        selectedFeedback.status
                      )}`}
                    >
                      {getStatusIcon(selectedFeedback.status)}
                      {selectedFeedback.status || "todo"}
                    </span>
                  </div>
                  <h2 id="feedback-detail-modal-title" className="text-2xl font-bold text-white mb-2 leading-tight">
                    {selectedFeedback.title}
                  </h2>
                  <div className="flex items-center gap-4 text-white/80 text-sm">
                    <div className="flex items-center gap-1.5">
                      <FaCalendar className="text-white/60" />
                      {new Date(selectedFeedback.timestamp).toLocaleDateString(
                        "en-US",
                        {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        }
                      )}
                    </div>
                    {selectedFeedback.email && (
                      <div className="flex items-center gap-1.5">
                        <FaUser className="text-white/60" />
                        {selectedFeedback.email}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Content */}
            <div className="overflow-y-auto max-h-[calc(95vh-200px)]">
              <div className="p-6 space-y-6">
                {/* Priority and Category Pills */}
                <div className="flex flex-wrap gap-3">
                  <div
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium ${getPriorityColor(
                      selectedFeedback.priority
                    )}`}
                  >
                    <FaFlag className="text-sm" />
                    {selectedFeedback.priority} Priority
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-stone-100 text-stone-700">
                    <FaTag className="text-sm" />
                    {selectedFeedback.category}
                  </div>
                </div>

                {/* Description Section */}
                <div className="bg-stone-50 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
                    <div className="w-2 h-2 bg-brand-sky rounded-full"></div>
                    Description
                  </h3>
                  <div className="prose max-w-none">
                    <p className="text-stone-700 leading-relaxed whitespace-pre-wrap text-base">
                      {selectedFeedback.description}
                    </p>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Contact Information */}
                  {selectedFeedback.email && (
                    <div className="bg-brand-tint rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-brand-sky mb-3 uppercase tracking-wide">
                        Contact Information
                      </h3>
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-brand-tint rounded-lg flex items-center justify-center">
                            <FaUser className="text-brand-sky text-sm" />
                          </div>
                          <div>
                            <div className="text-xs text-brand-sky font-medium">
                              Email
                            </div>
                            <div className="text-brand-sky font-medium">
                              {selectedFeedback.email}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Timeline */}
                  <div className="bg-brand-success-tint rounded-xl p-5">
                    <h3 className="text-sm font-semibold text-brand-mint-text mb-3 uppercase tracking-wide">
                      Timeline
                    </h3>
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-brand-success-tint rounded-lg flex items-center justify-center">
                          <FaCalendar className="text-brand-mint text-sm" />
                        </div>
                        <div>
                          <div className="text-xs text-brand-mint font-medium">
                            Submitted
                          </div>
                          <div className="text-brand-mint-text font-medium">
                            {new Date(
                              selectedFeedback.timestamp
                            ).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>
                      </div>

                      {selectedFeedback.updatedAt && (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-brand-success-tint rounded-lg flex items-center justify-center">
                            <FaClock className="text-brand-mint text-sm" />
                          </div>
                          <div>
                            <div className="text-xs text-brand-mint font-medium">
                              Last Updated
                            </div>
                            <div className="text-brand-mint-text font-medium">
                              {new Date(
                                selectedFeedback.updatedAt
                              ).toLocaleString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Technical Details */}
                {selectedFeedback.url && (
                  <div className="bg-brand-warn-tint rounded-xl p-5">
                    <h3 className="text-sm font-semibold text-brand-warn mb-3 uppercase tracking-wide flex items-center gap-2">
                      <div className="w-2 h-2 bg-brand-warn rounded-full"></div>
                      Technical Details
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <div className="text-xs text-brand-warn font-medium mb-1">
                          Page URL
                        </div>
                        <div className="bg-white rounded-lg p-3 border border-brand-sunshine">
                          <code className="text-sm text-stone-700 break-all">
                            {selectedFeedback.url}
                          </code>
                        </div>
                      </div>
                      {selectedFeedback.userAgent && (
                        <div>
                          <div className="text-xs text-brand-warn font-medium mb-1">
                            User Agent
                          </div>
                          <div className="bg-white rounded-lg p-3 border border-brand-sunshine">
                            <code className="text-xs text-stone-600 break-all">
                              {selectedFeedback.userAgent}
                            </code>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="border-t border-stone-200 bg-stone-50 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-stone-500">
                    Feedback ID:{" "}
                    <code className="text-xs bg-stone-200 px-2 py-1 rounded">
                      {selectedFeedback.id}
                    </code>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSelectedFeedback(null)}
                      className="px-6 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-700 font-medium rounded-xl transition-colors duration-200"
                    >
                      Close
                    </button>
                    {selectedFeedback.email && (
                      <a
                        href={`mailto:${selectedFeedback.email}?subject=Re: ${selectedFeedback.title}&body=Hi,%0D%0A%0D%0AThank you for your feedback regarding "${selectedFeedback.title}".%0D%0A%0D%0A`}
                        className="px-6 py-2.5 bg-brand-sky hover:bg-brand-navy text-white font-medium rounded-xl transition-colors duration-200 flex items-center gap-2"
                      >
                        <FaUser className="text-sm" />
                        Reply via Email
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFeedback;
