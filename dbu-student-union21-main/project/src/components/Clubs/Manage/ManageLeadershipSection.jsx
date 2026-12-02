/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { Shield, Plus, BookOpen, CheckCircle2, Send, X } from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";
import { isCampusAdminUser, campusesMatch, getClubCampus } from "../../../utils/clubHelpers";

const ROLE_SLOTS = [
  {
    key: "president",
    label: "President / Representative",
    coordinatorOnly: true
  },
  {
    key: "vicePresident",
    label: "Vice President",
    coordinatorOnly: false
  },
  {
    key: "secretary",
    label: "Tsehafi (Secretary)",
    coordinatorOnly: false
  },
  {
    key: "treasurer",
    label: "Treasurer",
    coordinatorOnly: false
  }
];

const EMPTY_HANDOVER = {
  termYear: "",
  achievements: "",
  challenges: "",
  lessonsLearned: "",
  recommendations: "",
  pendingDeadlines: "",
  keyRelationships: ""
};

export function ManageLeadershipSection({ club, currentUser, onClubUpdated }) {
  const clubId = club?._id || club?.id;
  const isMainCoordinator = Boolean(
    currentUser?.role === "admin" ||
      currentUser?.role === "system_admin" ||
      currentUser?.role === "clubs_coordinator" ||
      currentUser?.isAdmin === true ||
      (isCampusAdminUser(currentUser) &&
        campusesMatch(getClubCampus(club), currentUser?.managedCampus))
  );

  const [editingSlotKey, setEditingSlotKey] = useState(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [updatingRole, setUpdatingRole] = useState(false);

  const [handovers, setHandovers] = useState([]);
  const [loadingHandovers, setLoadingHandovers] = useState(true);
  const [showHandoverForm, setShowHandoverForm] = useState(false);
  const [editingHandover, setEditingHandover] = useState(null);
  const [handoverForm, setHandoverForm] = useState(EMPTY_HANDOVER);
  const [savingHandover, setSavingHandover] = useState(false);
  const [submitHandoverTarget, setSubmitHandoverTarget] = useState(null);
  const [submittingHandover, setSubmittingHandover] = useState(false);

  const loadHandovers = useCallback(async () => {
    setLoadingHandovers(true);
    try {
      const resp = await apiService.getClubHandovers(clubId);
      setHandovers(Array.isArray(resp?.handovers) ? resp.handovers : []);
    } catch {
      setHandovers([]);
    } finally {
      setLoadingHandovers(false);
    }
  }, [clubId]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  const approvedMembers = (Array.isArray(club?.members) ? club.members : []).filter(
    (m) => m?.status === "approved" && (m?.user?._id || m?.user)
  );

  const filteredCandidates = approvedMembers.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    const name = (m.fullName || m.user?.name || "").toLowerCase();
    const uname = (m.user?.username || m.studentId || "").toLowerCase();
    return name.includes(q) || uname.includes(q);
  });

  const handleAssignSlot = async (roleKey, userId) => {
    setUpdatingRole(true);
    try {
      if (roleKey === "president") {
        await apiService.assignClubLeader(clubId, userId);
      } else {
        await apiService.assignClubOfficerRole(clubId, roleKey, userId);
      }
      toast.success("Leadership role updated");
      setEditingSlotKey(null);
      setMemberSearch("");
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to update leadership assignment");
    } finally {
      setUpdatingRole(false);
    }
  };

  const handleSaveHandover = async (e) => {
    e.preventDefault();
    setSavingHandover(true);
    try {
      if (editingHandover) {
        await apiService.updateHandover(editingHandover._id, handoverForm);
        toast.success("Handover draft updated");
      } else {
        await apiService.createHandover(clubId, handoverForm);
        toast.success("Handover draft created");
      }
      setShowHandoverForm(false);
      setEditingHandover(null);
      setHandoverForm(EMPTY_HANDOVER);
      await loadHandovers();
    } catch (err) {
      toast.error(err.message || "Failed to save handover");
    } finally {
      setSavingHandover(false);
    }
  };

  const handleConfirmSubmitHandover = async () => {
    if (!submitHandoverTarget) return;
    setSubmittingHandover(true);
    try {
      await apiService.submitHandover(submitHandoverTarget._id);
      toast.success("Handover submitted");
      setSubmitHandoverTarget(null);
      await loadHandovers();
    } catch (err) {
      toast.error(err.message || "Failed to submit handover");
    } finally {
      setSubmittingHandover(false);
    }
  };

  const handleAcceptHandover = async (handoverId) => {
    try {
      await apiService.acceptHandover(handoverId);
      toast.success("Handover accepted");
      await loadHandovers();
    } catch (err) {
      toast.error(err.message || "Failed to accept handover");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Leadership &amp; Handover</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage executive roles for {club?.name} and prepare end-of-term continuity handovers.
        </p>
      </div>

      {/* Executive Positions */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Shield className="w-4 h-4 text-sky-600" />
          <h3 className="text-sm font-bold text-slate-900">Club Executive Leadership</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ROLE_SLOTS.map((slot) => {
            const holder = club?.leadership?.[slot.key];
            const holderName =
              typeof holder === "object" && holder !== null
                ? holder.name || holder.username
                : holder
                ? "Assigned Leader"
                : null;
            const holderUsername =
              typeof holder === "object" && holder !== null ? holder.username : null;

            const canEditSlot = slot.coordinatorOnly ? isMainCoordinator : true;
            const isEditing = editingSlotKey === slot.key;

            return (
              <div
                key={slot.key}
                className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {slot.label}
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {holderName || "Not yet assigned"}
                    </p>
                    {holderUsername && (
                      <p className="text-xs text-slate-500">@{holderUsername}</p>
                    )}
                  </div>

                  {canEditSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSlotKey(isEditing ? null : slot.key);
                        setMemberSearch("");
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      {isEditing ? "Close" : holderName ? "Change" : "Assign"}
                    </button>
                  )}
                </div>

                {slot.coordinatorOnly && !isMainCoordinator && (
                  <p className="text-[11px] text-slate-500">
                    Club President appointments are managed by the Clubs Coordinator.
                  </p>
                )}

                {isEditing && (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search approved members..."
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                      />
                      {!slot.coordinatorOnly && holderName && (
                        <button
                          type="button"
                          disabled={updatingRole}
                          onClick={() => handleAssignSlot(slot.key, null)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                      {filteredCandidates.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                          No approved members match your filter.
                        </p>
                      ) : (
                        filteredCandidates.map((m) => {
                          const uid = m.user?._id || m.user;
                          return (
                            <div
                              key={uid}
                              className="py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {m.fullName || m.user?.name}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {m.user?.username || m.studentId || ""}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={updatingRole}
                                onClick={() => handleAssignSlot(slot.key, uid)}
                                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0 disabled:opacity-50"
                              >
                                Select
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Handover & Continuity */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Leadership Handover Records
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingHandover(null);
              setHandoverForm(EMPTY_HANDOVER);
              setShowHandoverForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{showHandoverForm ? "Cancel" : "Create Handover Draft"}</span>
          </button>
        </div>

        {showHandoverForm && (
          <form
            onSubmit={handleSaveHandover}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">
                {editingHandover ? "Edit Handover Draft" : "New Handover Draft"}
              </h4>
              <button
                type="button"
                onClick={() => setShowHandoverForm(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Academic Term *
                </label>
                <input
                  type="text"
                  required
                  value={handoverForm.termYear}
                  onChange={(e) =>
                    setHandoverForm((p) => ({ ...p, termYear: e.target.value }))
                  }
                  placeholder="e.g. 2026/2027"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Key Achievements *
                </label>
                <textarea
                  rows={2}
                  required
                  value={handoverForm.achievements}
                  onChange={(e) =>
                    setHandoverForm((p) => ({ ...p, achievements: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Recommendations for Incoming Leadership *
                </label>
                <textarea
                  rows={2}
                  required
                  value={handoverForm.recommendations}
                  onChange={(e) =>
                    setHandoverForm((p) => ({ ...p, recommendations: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Challenges
                </label>
                <textarea
                  rows={2}
                  value={handoverForm.challenges}
                  onChange={(e) =>
                    setHandoverForm((p) => ({ ...p, challenges: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Lessons Learned
                </label>
                <textarea
                  rows={2}
                  value={handoverForm.lessonsLearned}
                  onChange={(e) =>
                    setHandoverForm((p) => ({ ...p, lessonsLearned: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pending Deadlines
                </label>
                <textarea
                  rows={2}
                  value={handoverForm.pendingDeadlines}
                  onChange={(e) =>
                    setHandoverForm((p) => ({
                      ...p,
                      pendingDeadlines: e.target.value
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Key Contacts / Relationships
                </label>
                <textarea
                  rows={2}
                  value={handoverForm.keyRelationships}
                  onChange={(e) =>
                    setHandoverForm((p) => ({
                      ...p,
                      keyRelationships: e.target.value
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHandoverForm(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingHandover}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {savingHandover ? "Saving..." : "Save Draft"}
              </button>
            </div>
          </form>
        )}

        {loadingHandovers ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
            Loading handover records...
          </div>
        ) : handovers.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            No leadership handover documents recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {handovers.map((h) => (
              <div
                key={h._id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      Term {h.termYear} Handover
                    </h4>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border uppercase ${
                        h.status === "ACCEPTED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : h.status === "SUBMITTED"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {h.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {h.status === "DRAFT" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHandover(h);
                            setHandoverForm({
                              termYear: h.termYear || "",
                              achievements: h.achievements || "",
                              challenges: h.challenges || "",
                              lessonsLearned: h.lessonsLearned || "",
                              recommendations: h.recommendations || "",
                              pendingDeadlines: h.pendingDeadlines || "",
                              keyRelationships: h.keyRelationships || ""
                            });
                            setShowHandoverForm(true);
                          }}
                          className="px-3 py-1 rounded-md text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubmitHandoverTarget(h)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
                        >
                          <Send className="w-3 h-3" />
                          <span>Submit</span>
                        </button>
                      </>
                    )}
                    {h.status === "SUBMITTED" && (
                      <button
                        type="button"
                        onClick={() => handleAcceptHandover(h._id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept Handover</span>
                      </button>
                    )}
                  </div>
                </div>

                {h.achievements && (
                  <p className="text-sm text-slate-600">
                    <span className="font-semibold text-slate-900">Achievements: </span>
                    {h.achievements}
                  </p>
                )}
                {h.recommendations && (
                  <p className="text-sm text-slate-600">
                    <span className="font-semibold text-slate-900">Recommendations: </span>
                    {h.recommendations}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmActionModal
        open={Boolean(submitHandoverTarget)}
        title="Submit Leadership Handover?"
        message={`Submit the Term ${submitHandoverTarget?.termYear || ""} handover? It cannot be edited after submission.`}
        confirmLabel="Submit Handover"
        tone="primary"
        loading={submittingHandover}
        onCancel={() => setSubmitHandoverTarget(null)}
        onConfirm={handleConfirmSubmitHandover}
      />
    </div>
  );
}
