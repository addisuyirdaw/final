/** @format */
import React, { useState, useMemo } from "react";
import {
  CheckCircle2,
  XCircle,
  Search,
  UserMinus,
  AlertTriangle,
  Users,
  Clock
} from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";

export function ManageMembersSection({ club, currentUser, onClubUpdated }) {
  const clubId = club?._id || club?.id;
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedAppId, setExpandedAppId] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const [actionModal, setActionModal] = useState(null); // { type: 'reject' | 'remove' | 'restrict' | 'unrestrict', member }
  const [reasonText, setReasonText] = useState("");
  const [modalLoading, setModalLoading] = useState(false);

  const members = Array.isArray(club?.members) ? club.members : [];
  const pendingApplications = useMemo(
    () => members.filter((m) => m?.status === "pending"),
    [members]
  );

  const presidentId = String(
    club?.leadership?.president?._id || club?.leadership?.president || ""
  );

  const getOfficerBadgeLabel = (member) => {
    const uid = String(member?.user?._id || member?.user || "");
    if (!uid) return null;
    if (uid === String(club?.leadership?.president?._id || club?.leadership?.president || "")) {
      return "President";
    }
    if (uid === String(club?.leadership?.vicePresident?._id || club?.leadership?.vicePresident || "")) {
      return "Vice President";
    }
    if (uid === String(club?.leadership?.secretary?._id || club?.leadership?.secretary || "")) {
      return "Secretary";
    }
    if (uid === String(club?.leadership?.treasurer?._id || club?.leadership?.treasurer || "")) {
      return "Treasurer";
    }
    return null;
  };

  const activeRoster = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return members
      .filter((m) => ["approved", "restricted"].includes(m?.status))
      .filter((m) => {
        if (!q) return true;
        const name = (m.fullName || m.user?.name || "").toLowerCase();
        const username = (m.user?.username || m.studentId || "").toLowerCase();
        const dept = (m.department || "").toLowerCase();
        return name.includes(q) || username.includes(q) || dept.includes(q);
      })
      .sort((a, b) => {
        const aIsPres = String(a.user?._id || a.user || "") === presidentId;
        const bIsPres = String(b.user?._id || b.user || "") === presidentId;
        return Number(bIsPres) - Number(aIsPres);
      });
  }, [members, searchTerm, presidentId]);

  const handleApprove = async (member) => {
    const targetId = member._id || member.user?._id || member.user;
    setProcessingId(targetId);
    try {
      await apiService.approveClubMember(clubId, targetId);
      toast.success(`Approved ${member.fullName || "applicant"}`);
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to approve applicant");
    } finally {
      setProcessingId(null);
    }
  };

  const openModal = (type, member) => {
    setReasonText("");
    setActionModal({ type, member });
  };

  const handleConfirmModal = async () => {
    if (!actionModal) return;
    const { type, member } = actionModal;
    const targetId = member._id || member.user?._id || member.user;

    setModalLoading(true);
    try {
      if (type === "reject") {
        await apiService.rejectClubMember(clubId, targetId, reasonText);
        toast.success(`Rejected application for ${member.fullName || "student"}`);
      } else if (type === "remove") {
        await apiService.removeClubMember(clubId, targetId);
        toast.success(`Removed ${member.fullName || "member"} from ${club.name}`);
      } else if (type === "restrict") {
        await apiService.restrictClubMember(clubId, targetId, "restricted", reasonText.trim());
        toast.success(`Restricted ${member.fullName || "member"}`);
      } else if (type === "unrestrict") {
        await apiService.restrictClubMember(clubId, targetId, "approved", "");
        toast.success(`Restored active membership for ${member.fullName || "member"}`);
      }
      setActionModal(null);
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Action failed");
    } finally {
      setModalLoading(false);
    }
  };

  const isGlobalAdmin =
    currentUser?.isAdmin === true ||
    ["admin", "system_admin", "clubs_coordinator"].includes(currentUser?.role);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Members &amp; Applications</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Review pending student applications and manage your approved club roster.
        </p>
      </div>

      {/* Pending Applications */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Pending Membership Applications
            </h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              {pendingApplications.length}
            </span>
          </div>
        </div>

        {pendingApplications.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No pending membership applications right now.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingApplications.map((applicant) => {
              const targetId = applicant._id || applicant.user?._id || applicant.user;
              const isExpanded = expandedAppId === targetId;
              const isBusy = processingId === targetId;

              return (
                <div key={targetId} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {applicant.fullName || applicant.user?.name || "Student Applicant"}
                        </span>
                        {(applicant.studentId || applicant.user?.username) && (
                          <span className="text-xs font-medium text-slate-500">
                            {applicant.studentId || applicant.user?.username}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {applicant.department || "Department N/A"} · {applicant.year || "Year N/A"}
                        {applicant.contact ? ` · ${applicant.contact}` : ""}
                      </p>
                      {applicant.background && (
                        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 mt-2">
                          {applicant.background}
                        </p>
                      )}
                      {applicant.applicationData && (
                        <button
                          type="button"
                          onClick={() => setExpandedAppId(isExpanded ? null : targetId)}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-800 mt-1"
                        >
                          {isExpanded ? "Hide recruitment responses" : "View recruitment responses"}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(applicant)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isBusy ? "Approving..." : "Approve"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openModal("reject", applicant)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && applicant.applicationData && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                      {Object.entries(applicant.applicationData).map(([k, v]) => {
                        if (v === null || v === undefined || v === "") return null;
                        const formatted = Array.isArray(v) ? v.join(", ") : String(v);
                        return (
                          <div key={k}>
                            <span className="font-semibold text-slate-900 capitalize">
                              {k.replace(/([A-Z])/g, " $1")}:{" "}
                            </span>
                            <span>{formatted}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Approved Roster */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">Club Member Roster</h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
              {activeRoster.length}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter members..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        {activeRoster.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No matching members found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Student ID</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Year</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRoster.map((member) => {
                  const targetId = member._id || member.user?._id || member.user;
                  const memberUserId = String(member.user?._id || member.user || "");
                  const isPresident = memberUserId && memberUserId === presidentId;
                  const officerLabel = getOfficerBadgeLabel(member);
                  const canModify =
                    isGlobalAdmin || (!isPresident && memberUserId !== String(currentUser?._id || currentUser?.id || ""));

                  return (
                    <tr key={targetId} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{member.fullName || member.user?.name || "Member"}</span>
                          {officerLabel && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-900 text-white">
                              {officerLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {member.user?.username || member.studentId || "---"}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {member.department || "---"}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {member.year || "---"}
                      </td>
                      <td className="px-5 py-3">
                        {member.status === "restricted" ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Restricted
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Approved
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {!canModify ? (
                          <span className="text-xs text-slate-400">Protected</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {member.status === "restricted" ? (
                              <button
                                type="button"
                                onClick={() => openModal("unrestrict", member)}
                                className="px-2.5 py-1 rounded-md text-xs font-semibold border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              >
                                Unrestrict
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openModal("restrict", member)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-amber-200 text-amber-800 hover:bg-amber-50"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                <span>Restrict</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openModal("remove", member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmActionModal
        open={Boolean(actionModal)}
        title={
          actionModal?.type === "reject"
            ? "Reject Membership Application?"
            : actionModal?.type === "remove"
            ? "Remove Member from Club?"
            : actionModal?.type === "restrict"
            ? "Restrict Member Access?"
            : "Restore Member Access?"
        }
        message={
          actionModal?.type === "reject"
            ? `Reject ${actionModal?.member?.fullName || "this student"}'s request to join ${club?.name}.`
            : actionModal?.type === "remove"
            ? `Remove ${actionModal?.member?.fullName || "this student"} from ${club?.name}? Their portal user account and other club memberships remain untouched.`
            : actionModal?.type === "restrict"
            ? `Temporarily restrict ${actionModal?.member?.fullName || "this student"}'s participation in ${club?.name}.`
            : `Restore approved membership status for ${actionModal?.member?.fullName || "this student"}.`
        }
        confirmLabel={
          actionModal?.type === "reject"
            ? "Reject Application"
            : actionModal?.type === "remove"
            ? "Remove from Club"
            : actionModal?.type === "restrict"
            ? "Restrict Member"
            : "Restore Access"
        }
        tone={actionModal?.type === "unrestrict" ? "primary" : "danger"}
        loading={modalLoading}
        reasonLabel={
          actionModal?.type === "reject"
            ? "Reason / Feedback (Optional)"
            : actionModal?.type === "restrict"
            ? "Reason for Restriction"
            : ""
        }
        reasonRequired={actionModal?.type === "restrict"}
        reasonValue={reasonText}
        onReasonChange={setReasonText}
        onCancel={() => setActionModal(null)}
        onConfirm={handleConfirmModal}
      />
    </div>
  );
}
