/** @format */
import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Mail,
  Plus,
  CheckCircle2,
  XCircle,
  Send,
  Trash2,
  X,
  Download
} from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";
import { isCampusAdminUser, campusesMatch, getClubCampus } from "../../../utils/clubHelpers";

const EMPTY_REPORT = {
  title: "",
  description: "",
  date: new Date().toISOString().split("T")[0],
  reportType: "ACTIVITY",
  documentUrl: "",
  file: null
};

export function ManageReportsSection({ club, currentUser }) {
  const clubId = club?._id || club?.id;
  const isCampusScopedAdmin = Boolean(
    isCampusAdminUser(currentUser) &&
      campusesMatch(getClubCampus(club), currentUser?.managedCampus)
  );
  const isInstitutionalAdmin = Boolean(
    currentUser?.isAdmin === true || isCampusScopedAdmin
  );
  const isCoordinatorOrAdmin = Boolean(
    isInstitutionalAdmin ||
      ["admin", "system_admin", "clubs_coordinator"].includes(currentUser?.role)
  );

  const [reports, setReports] = useState([]);
  const [memberPendingReports, setMemberPendingReports] = useState([]);
  const [inboxMessages, setInboxMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportForm, setReportForm] = useState(EMPTY_REPORT);
  const [submitting, setSubmitting] = useState(false);

  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reportsRes, pendingRes, inboxRes] = await Promise.allSettled([
        apiService.getClubReports(clubId),
        apiService.getPendingManagerReports(clubId),
        apiService.getClubInbox(clubId)
      ]);
      if (reportsRes.status === "fulfilled") {
        setReports(Array.isArray(reportsRes.value) ? reportsRes.value : []);
      }
      if (pendingRes.status === "fulfilled") {
        setMemberPendingReports(Array.isArray(pendingRes.value) ? pendingRes.value : []);
      }
      if (inboxRes.status === "fulfilled") {
        setInboxMessages(
          Array.isArray(inboxRes.value)
            ? inboxRes.value
            : inboxRes.value?.messages || []
        );
      }
    } catch (err) {
      toast.error(err.message || "Failed to load reports and inbox");
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", reportForm.title.trim());
      fd.append("description", reportForm.description.trim());
      fd.append("date", reportForm.date);
      fd.append("reportType", reportForm.reportType);
      if (reportForm.documentUrl.trim()) {
        fd.append("documentUrl", reportForm.documentUrl.trim());
      }
      if (reportForm.file) {
        fd.append("file", reportForm.file);
      }
      await apiService.submitClubReport(clubId, fd);
      toast.success("Report submitted");
      setShowReportForm(false);
      setReportForm(EMPTY_REPORT);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to submit report");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveMemberReport = async (reportId) => {
    setReviewing(true);
    try {
      await apiService.approveReport(reportId, {});
      toast.success("Report approved");
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to approve report");
    } finally {
      setReviewing(false);
    }
  };

  const handleConfirmReturnReport = async () => {
    if (!returnTarget) return;
    setReviewing(true);
    try {
      await apiService.returnReport(returnTarget._id, {
        feedback: returnReason.trim()
      });
      toast.success("Report returned with feedback");
      setReturnTarget(null);
      setReturnReason("");
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to return report");
    } finally {
      setReviewing(false);
    }
  };

  const handleConfirmDeleteReport = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiService.deleteReport(deleteTarget._id);
      toast.success("Report deleted");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to delete report");
    } finally {
      setDeleting(false);
    }
  };

  const handleReplyMessage = async (msgId) => {
    if (!replyText.trim()) return;
    setSendingReply(true);
    try {
      await apiService.replyToClubMessage(msgId, replyText.trim());
      toast.success("Reply sent");
      setReplyingToId(null);
      setReplyText("");
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to send reply");
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Reports &amp; Proposals</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {isInstitutionalAdmin
              ? "Review, approve, or return submitted club activity reports and respond to student inquiries."
              : "Submit club activity reports, review member submissions, and respond to club inquiries."}
          </p>
        </div>

        {!isInstitutionalAdmin && (
          <button
            type="button"
            onClick={() => setShowReportForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{showReportForm ? "Cancel" : "Submit Activity Report"}</span>
          </button>
        )}
      </div>

      {!isInstitutionalAdmin && showReportForm && (
        <form
          onSubmit={handleSubmitReport}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Submit Activity / Annual Report
            </h3>
            <button
              type="button"
              onClick={() => setShowReportForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Title *
              </label>
              <input
                type="text"
                required
                value={reportForm.title}
                onChange={(e) => setReportForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Semester Activity Summary"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Report Type
                </label>
                <select
                  value={reportForm.reportType}
                  onChange={(e) =>
                    setReportForm((p) => ({ ...p, reportType: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="ACTIVITY">Activity Report</option>
                  <option value="ANNUAL_PLAN">Annual Plan</option>
                  <option value="ANNUAL_REPORT">Annual Report</option>
                  <option value="PROPOSAL">Proposal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={reportForm.date}
                  onChange={(e) => setReportForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Summary &amp; Details *
              </label>
              <textarea
                rows={3}
                required
                value={reportForm.description}
                onChange={(e) =>
                  setReportForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Key outcomes, attendance summary, and deliverables..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Attachment (PDF/Doc, optional)
              </label>
              <input
                type="file"
                onChange={(e) =>
                  setReportForm((p) => ({ ...p, file: e.target.files?.[0] || null }))
                }
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-slate-50 file:text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                External Document Link (Optional)
              </label>
              <input
                type="url"
                value={reportForm.documentUrl}
                onChange={(e) =>
                  setReportForm((p) => ({ ...p, documentUrl: e.target.value }))
                }
                placeholder="https://..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowReportForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </button>
          </div>
        </form>
      )}

      {/* Pending Member Submissions for Review */}
      {memberPendingReports.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Pending Member Report Submissions ({memberPendingReports.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {memberPendingReports.map((rep) => (
              <div
                key={rep._id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900">{rep.title}</p>
                  <p className="text-xs text-slate-500">
                    Submitted by {rep.submittedBy?.name || "Member"} ·{" "}
                    {rep.date ? new Date(rep.date).toLocaleDateString() : ""}
                  </p>
                  {rep.description && (
                    <p className="text-sm text-slate-600">{rep.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => handleApproveMemberReport(rep._id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => {
                      setReturnTarget(rep);
                      setReturnReason("");
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Return</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Club Reports History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <FileText className="w-4 h-4 text-sky-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Submitted Reports &amp; Proposals ({reports.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No reports or proposals submitted for this club yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div
                key={rep._id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900">{rep.title}</h4>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {rep.reportType || "ACTIVITY"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border uppercase ${
                        ["APPROVED", "ACCEPTED", "PUBLISHED"].includes(rep.status)
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : ["RETURNED", "REJECTED"].includes(rep.status)
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {rep.status || "PENDING"}
                    </span>
                  </div>
                  {rep.description && (
                    <p className="text-sm text-slate-600">{rep.description}</p>
                  )}
                  {(rep.feedback || rep.coordinatorFeedback) && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5">
                      <span className="font-semibold">Review Feedback: </span>
                      {rep.feedback || rep.coordinatorFeedback}
                    </p>
                  )}
                  <p className="text-xs text-slate-400">
                    {rep.date ? new Date(rep.date).toLocaleDateString() : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rep.fileUrl && (
                    <button
                      type="button"
                      onClick={() => apiService.downloadReportFile(rep.fileUrl, rep.title)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  )}
                  {isCoordinatorOrAdmin && !["APPROVED", "ACCEPTED", "PUBLISHED"].includes(rep.status) && (
                    <>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => handleApproveMemberReport(rep._id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => {
                          setReturnTarget(rep);
                          setReturnReason("");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rep)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Club Inbox Messages */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <Mail className="w-4 h-4 text-sky-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Student Inquiries &amp; Inbox ({inboxMessages.length})
          </h3>
        </div>
        {inboxMessages.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No messages from students right now.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {inboxMessages.map((msg) => (
              <div key={msg._id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {msg.sender?.name || msg.senderName || "Student"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {msg.createdAt ? new Date(msg.createdAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                  {!msg.response && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingToId(replyingToId === msg._id ? null : msg._id);
                        setReplyText("");
                      }}
                      className="text-xs font-semibold text-sky-700 hover:underline self-start sm:self-center"
                    >
                      Reply
                    </button>
                  )}
                </div>
                <p className="text-sm text-slate-700">{msg.content}</p>
                {msg.response && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Club Reply: </span>
                    {msg.response}
                  </div>
                )}
                {replyingToId === msg._id && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a clear response..."
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={sendingReply || !replyText.trim()}
                      onClick={() => handleReplyMessage(msg._id)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="Delete Report?"
        message={`Delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Report"
        tone="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteReport}
      />

      <ConfirmActionModal
        open={Boolean(returnTarget)}
        title="Return Report with Feedback"
        message={`Provide clear feedback for "${returnTarget?.title}".`}
        confirmLabel="Return Report"
        tone="primary"
        loading={reviewing}
        reasonLabel="Feedback for Student"
        reasonRequired
        reasonValue={returnReason}
        onReasonChange={setReturnReason}
        onCancel={() => setReturnTarget(null)}
        onConfirm={handleConfirmReturnReport}
      />
    </div>
  );
}
