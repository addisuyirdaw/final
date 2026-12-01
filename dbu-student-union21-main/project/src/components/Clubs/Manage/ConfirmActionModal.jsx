/** @format */
import React from "react";

export function ConfirmActionModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  tone = "danger",
  loading = false,
  reasonLabel = "",
  reasonRequired = false,
  reasonValue = "",
  onReasonChange,
  onCancel,
  onConfirm
}) {
  if (!open) return null;

  const confirmDisabled =
    loading || (reasonRequired && !String(reasonValue || "").trim());

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {message && <p className="text-sm text-slate-600">{message}</p>}

        {reasonLabel && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {reasonLabel}
              {reasonRequired && <span className="text-rose-600 ml-0.5">*</span>}
            </label>
            <textarea
              rows={3}
              value={reasonValue}
              onChange={(e) => onReasonChange?.(e.target.value)}
              placeholder={reasonRequired ? "Please provide a clear reason..." : "Optional feedback for the student..."}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled}
            className={`px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 transition-colors ${
              tone === "danger"
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-slate-900 hover:bg-slate-800"
            }`}
          >
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
