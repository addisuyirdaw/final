/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { AlertCircle, CheckCircle2, Plus, RefreshCw, Send, RotateCcw, X } from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";

const EMPTY_RENEWAL = {
  academicYear: "",
  operatingIntent: false,
  presidentConfirmation: false,
  notes: ""
};

export function ManageRenewalSection({ club, currentUser }) {
  const clubId = club?._id || club?.id;
  const isCoordinatorOrAdmin = Boolean(
    currentUser?.isAdmin === true ||
      ["admin", "system_admin", "clubs_coordinator"].includes(currentUser?.role)
  );

  const [renewals, setRenewals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingRenewal, setEditingRenewal] = useState(null);
  const [formData, setFormData] = useState(EMPTY_RENEWAL);
  const [saving, setSaving] = useState(false);

  const [confirmModal, setConfirmModal] = useState(null); // { type: 'submit' | 'approve' | 'return', renewal }
  const [returnReason, setReturnReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const loadRenewals = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const resp = await apiService.getClubRenewals(clubId);
      setRenewals(Array.isArray(resp?.renewals) ? resp.renewals : []);
    } catch (err) {
      setLoadError(err?.message || "Unable to load renewal records. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    loadRenewals();
  }, [loadRenewals]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingRenewal) {
        await apiService.updateRenewal(editingRenewal._id, formData);
        toast.success("Renewal draft updated");
      } else {
        await apiService.createRenewal(clubId, formData);
        toast.success("Renewal application draft created");
      }
      setShowForm(false);
      setEditingRenewal(null);
      setFormData(EMPTY_RENEWAL);
      await loadRenewals();
    } catch (err) {
      toast.error(err.message || "Failed to save renewal draft");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirmModal) return;
    setProcessing(true);
    try {
      if (confirmModal.type === "submit") {
        await apiService.submitRenewal(confirmModal.renewal._id);
        toast.success("Renewal submitted for review");
      } else if (confirmModal.type === "approve") {
        await apiService.approveRenewal(confirmModal.renewal._id);
        toast.success("Club renewal approved");
      } else if (confirmModal.type === "return") {
        await apiService.returnRenewal(confirmModal.renewal._id, returnReason.trim());
        toast.success("Renewal returned with feedback");
      }
      setConfirmModal(null);
      setReturnReason("");
      await loadRenewals();
    } catch (err) {
      toast.error(err.message || "Action failed");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Annual Renewal</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Confirm active status and submit annual club recognition renewals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingRenewal(null);
            setFormData(EMPTY_RENEWAL);
            setShowForm((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? "Cancel" : "Start Renewal Application"}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {editingRenewal ? "Edit Renewal Draft" : "New Renewal Application"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Academic Year *
              </label>
              <input
                type="text"
                required
                value={formData.academicYear}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, academicYear: e.target.value }))
                }
                placeholder="e.g. 2026/2027"
                className="w-full sm:w-64 px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Additional Notes
              </label>
              <textarea
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Planned focus or leadership transition notes..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.operatingIntent}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, operatingIntent: e.target.checked }))
                  }
                  className="w-4 h-4 accent-sky-600"
                />
                <span className="text-sm text-slate-700">
                  We intend to operate actively during this academic year.
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.presidentConfirmation}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      presidentConfirmation: e.target.checked
                    }))
                  }
                  className="w-4 h-4 accent-sky-600"
                />
                <span className="text-sm text-slate-700">
                  I confirm that current club records and leadership details are accurate.
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Draft"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
          Loading renewal records...
        </div>
      ) : loadError ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button type="button" onClick={loadRenewals} className="inline-flex items-center gap-1.5 font-semibold underline">
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      ) : renewals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-900">
            No renewal applications yet
          </p>
          <p className="text-xs text-slate-500">
            Start a renewal application draft when preparing for the new academic year.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {renewals.map((r) => (
            <div
              key={r._id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Academic Year {r.academicYear}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border uppercase ${
                      r.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : r.status === "SUBMITTED"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : r.status === "RETURNED"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                {r.notes && <p className="text-sm text-slate-600">{r.notes}</p>}
                {r.coordinatorFeedback && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1.5">
                    Coordinator Feedback: {r.coordinatorFeedback}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {["DRAFT", "RETURNED"].includes(r.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRenewal(r);
                        setFormData({
                          academicYear: r.academicYear || "",
                          operatingIntent: Boolean(r.operatingIntent),
                          presidentConfirmation: Boolean(r.presidentConfirmation),
                          notes: r.notes || ""
                        });
                        setShowForm(true);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ type: "submit", renewal: r })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit</span>
                    </button>
                  </>
                )}
                {isCoordinatorOrAdmin && r.status === "SUBMITTED" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ type: "approve", renewal: r })}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReturnReason("");
                        setConfirmModal({ type: "return", renewal: r });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Return</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmModal)}
        title={
          confirmModal?.type === "submit"
            ? "Submit Renewal Application?"
            : confirmModal?.type === "approve"
            ? "Approve Club Renewal?"
            : "Return Renewal with Feedback"
        }
        message={
          confirmModal?.type === "submit"
            ? `Submit the ${confirmModal?.renewal?.academicYear} renewal application for ${club?.name}?`
            : confirmModal?.type === "approve"
            ? `Approve active recognition renewal for ${club?.name} (${confirmModal?.renewal?.academicYear})?`
            : `Return this renewal application to club leadership with clear feedback.`
        }
        confirmLabel={
          confirmModal?.type === "submit"
            ? "Submit Renewal"
            : confirmModal?.type === "approve"
            ? "Approve Renewal"
            : "Return Renewal"
        }
        tone={confirmModal?.type === "return" ? "danger" : "primary"}
        loading={processing}
        reasonLabel={confirmModal?.type === "return" ? "Coordinator Feedback" : ""}
        reasonRequired={confirmModal?.type === "return"}
        reasonValue={returnReason}
        onReasonChange={setReturnReason}
        onCancel={() => setConfirmModal(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
