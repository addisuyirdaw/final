/** @format */
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Plus,
  MapPin,
  Users,
  Send,
  CheckCircle2,
  XCircle,
  Play,
  Square,
  ExternalLink,
  X,
  Pencil
} from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";

const EMPTY_EVENT = {
  title: "",
  description: "",
  date: "",
  location: "",
  resourceId: "",
  startTime: "",
  endTime: "",
  expectedAttendance: 0,
  hasExternalGuests: false,
  isOffCampus: false
};

export function ManageEventsSection({ club, currentUser, onClubUpdated }) {
  const clubId = club?._id || club?.id;
  const isAdminOrCoordinator = Boolean(
    currentUser?.isAdmin === true ||
      ["admin", "system_admin", "clubs_coordinator"].includes(currentUser?.role)
  );

  const [resources, setResources] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT);
  const [saving, setSaving] = useState(false);

  const [busyEventId, setBusyEventId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    apiService
      .getResources()
      .then((res) => setResources(Array.isArray(res?.resources) ? res.resources : []))
      .catch(() => setResources([]));
  }, []);

  const events = Array.isArray(club?.events)
    ? [...club.events].sort((a, b) => new Date(b.date) - new Date(a.date))
    : [];

  const openForm = (ev = null) => {
    if (ev) {
      setEditingEvent(ev);
      setEventForm({
        title: ev.title || "",
        description: ev.description || "",
        date: ev.date ? String(ev.date).slice(0, 10) : "",
        location: ev.location || "",
        resourceId: ev.resourceId || "",
        startTime: ev.startTime ? String(ev.startTime).slice(0, 16) : "",
        endTime: ev.endTime ? String(ev.endTime).slice(0, 16) : "",
        expectedAttendance: Number(ev.expectedAttendance) || 0,
        hasExternalGuests: Boolean(ev.hasExternalGuests),
        isOffCampus: Boolean(ev.isOffCampus)
      });
    } else {
      setEditingEvent(null);
      setEventForm(EMPTY_EVENT);
    }
    setShowForm(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...eventForm,
        resourceId: eventForm.resourceId || undefined,
        startTime: eventForm.resourceId ? eventForm.startTime : undefined,
        endTime: eventForm.resourceId ? eventForm.endTime : undefined
      };
      if (editingEvent) {
        await apiService.updateClubEvent(clubId, editingEvent._id, payload);
        toast.success("Event updated");
      } else {
        await apiService.createClubEvent(clubId, payload);
        toast.success("Event draft created");
      }
      setShowForm(false);
      setEditingEvent(null);
      setEventForm(EMPTY_EVENT);
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to save event");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForApproval = async (eventId) => {
    setBusyEventId(eventId);
    try {
      await apiService.submitClubEvent(clubId, eventId);
      toast.success("Event submitted for approval");
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to submit event");
    } finally {
      setBusyEventId(null);
    }
  };

  const handleApproveEvent = async (eventId) => {
    setBusyEventId(eventId);
    try {
      await apiService.reviewClubEvent(clubId, eventId, "approved");
      toast.success("Event approved");
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to approve event");
    } finally {
      setBusyEventId(null);
    }
  };

  const handleConfirmRejectEvent = async () => {
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      await apiService.reviewClubEvent(
        clubId,
        rejectTarget._id,
        "rejected",
        rejectionReason.trim() || null
      );
      toast.success("Event rejected");
      setRejectTarget(null);
      setRejectionReason("");
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to reject event");
    } finally {
      setRejecting(false);
    }
  };

  const handleStartCheckIn = async (eventId) => {
    setBusyEventId(eventId);
    try {
      const res = await apiService.startCheckInSession(clubId, eventId);
      toast.success(
        res?.code
          ? `Live check-in started (Code: ${res.code})`
          : "Live check-in session started"
      );
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to start check-in session");
    } finally {
      setBusyEventId(null);
    }
  };

  const handleEndCheckIn = async (eventId) => {
    setBusyEventId(eventId);
    try {
      await apiService.endCheckInSession(clubId, eventId);
      toast.success("Check-in session closed");
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to close check-in session");
    } finally {
      setBusyEventId(null);
    }
  };

  const renderStatusPill = (status) => {
    const map = {
      draft: "bg-slate-100 text-slate-700 border-slate-200",
      pending_approval: "bg-amber-50 text-amber-800 border-amber-200",
      approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
      planned: "bg-sky-50 text-sky-700 border-sky-200",
      ongoing: "bg-emerald-100 text-emerald-800 border-emerald-300",
      completed: "bg-slate-200 text-slate-800 border-slate-300",
      rejected: "bg-rose-50 text-rose-700 border-rose-200"
    };
    return (
      <span
        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
          map[status] || map.draft
        }`}
      >
        {(status || "draft").replace("_", " ")}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Events &amp; Attendance</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Schedule club events, submit for approval, and manage live QR attendance sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openForm()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Event</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSaveEvent}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {editingEvent ? "Edit Event Draft" : "Create New Event"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Event Title *
              </label>
              <input
                type="text"
                required
                value={eventForm.title}
                onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Monthly Tech Talk"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date *
              </label>
              <input
                type="date"
                required
                value={eventForm.date}
                onChange={(e) => setEventForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Location
              </label>
              <input
                type="text"
                value={eventForm.location}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, location: e.target.value }))
                }
                placeholder="e.g. Auditorium B, Main Campus"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Expected Attendance
              </label>
              <input
                type="number"
                min="0"
                value={eventForm.expectedAttendance}
                onChange={(e) =>
                  setEventForm((p) => ({
                    ...p,
                    expectedAttendance: Number(e.target.value) || 0
                  }))
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description
              </label>
              <textarea
                rows={2}
                value={eventForm.description}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Topics covered, speakers, or member instructions..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-700">
                Institutional Resource Reservation (Optional)
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={eventForm.resourceId}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, resourceId: e.target.value }))
                  }
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="">-- No venue resource --</option>
                  {resources.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name} ({r.type})
                    </option>
                  ))}
                </select>
                <input
                  type="datetime-local"
                  value={eventForm.startTime}
                  disabled={!eventForm.resourceId}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, startTime: e.target.value }))
                  }
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:opacity-50"
                />
                <input
                  type="datetime-local"
                  value={eventForm.endTime}
                  disabled={!eventForm.resourceId}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, endTime: e.target.value }))
                  }
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="ext-guests"
                type="checkbox"
                checked={eventForm.hasExternalGuests}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, hasExternalGuests: e.target.checked }))
                }
                className="w-4 h-4 accent-sky-600"
              />
              <label htmlFor="ext-guests" className="text-sm text-slate-700">
                Includes external guests or speakers
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="off-campus"
                type="checkbox"
                checked={eventForm.isOffCampus}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, isOffCampus: e.target.checked }))
                }
                className="w-4 h-4 accent-sky-600"
              />
              <label htmlFor="off-campus" className="text-sm text-slate-700">
                Off-campus activity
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
              {saving ? "Saving..." : editingEvent ? "Update Event" : "Save Draft Event"}
            </button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Calendar className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-900">No events recorded yet</p>
          <p className="text-xs text-slate-500">
            Create an event draft above, submit it for review, and run live attendance tracking.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const busy = busyEventId === ev._id;
            return (
              <div
                key={ev._id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{ev.title}</h3>
                    {renderStatusPill(ev.status)}
                    {ev.activeCheckIn && ev.attendanceCode && (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-slate-900 text-white">
                        Code: {ev.attendanceCode}
                      </span>
                    )}
                  </div>
                  {ev.description && (
                    <p className="text-sm text-slate-600">{ev.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      {ev.date ? new Date(ev.date).toLocaleDateString() : "Date TBA"}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{ev.location}</span>
                      </span>
                    )}
                    {ev.status === "completed" && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        <span>{ev.attendees?.length || 0} attended</span>
                      </span>
                    )}
                  </div>
                  {ev.rejectionReason && ev.status === "rejected" && (
                    <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1.5">
                      Review feedback: {ev.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {["draft", "planned", "rejected"].includes(ev.status) && (
                    <button
                      type="button"
                      onClick={() => openForm(ev)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}

                  {["draft", "rejected"].includes(ev.status) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSubmitForApproval(ev._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit for Approval</span>
                    </button>
                  )}

                  {ev.status === "pending_approval" && isAdminOrCoordinator && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApproveEvent(ev._id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(ev);
                          setRejectionReason("");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {["approved", "planned"].includes(ev.status) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStartCheckIn(ev._id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{busy ? "Starting..." : "Start Check-In"}</span>
                    </button>
                  )}

                  {ev.status === "ongoing" && ev.activeCheckIn && (
                    <>
                      <Link
                        to={`/attendance?clubId=${clubId}&eventId=${ev._id}&autoStart=true`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Show Live QR</span>
                      </Link>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleEndCheckIn(ev._id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>End Session</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(rejectTarget)}
        title="Reject Event Submission?"
        message={`Reject "${rejectTarget?.title}"?`}
        confirmLabel="Reject Event"
        tone="danger"
        loading={rejecting}
        reasonLabel="Rejection Reason (Optional)"
        reasonValue={rejectionReason}
        onReasonChange={setRejectionReason}
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleConfirmRejectEvent}
      />
    </div>
  );
}
