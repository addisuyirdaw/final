/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Compass,
  Calendar,
  Megaphone,
  ArrowRight,
  LogOut,
  RotateCcw,
  AlertCircle,
  MapPin,
  Shield,
  Users
} from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../services/api";
import {
  getClubLogoUrl,
  getClubInitials,
  getCategoryMonogramClass,
  getClubCampus
} from "../../utils/clubHelpers";

export function MyClubsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "all";
  const [activeTab, setActiveTab] = useState(
    ["all", "approved", "pending", "history"].includes(initialTab) ? initialTab : "all"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [memberships, setMemberships] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    withdrawn: 0
  });

  const [confirmAction, setConfirmAction] = useState(null); // { type: 'withdraw' | 'leave', clubId, clubName }
  const [processingAction, setProcessingAction] = useState(false);

  const tabParam = searchParams.get("tab");
  useEffect(() => {
    if (tabParam && ["all", "approved", "pending", "history"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const loadMemberships = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiService.getMyClubMemberships();
      const list = res?.memberships || [];
      setMemberships(list);
      setSummary(
        res?.summary || {
          total: list.length,
          approved: list.filter((i) => i.membership?.status === "approved").length,
          pending: list.filter((i) => i.membership?.status === "pending").length,
          rejected: list.filter((i) => i.membership?.status === "rejected").length,
          withdrawn: list.filter((i) => i.membership?.status === "withdrawn").length
        }
      );
    } catch (err) {
      setError(err.message || "Failed to load your club memberships.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMemberships();
  }, [loadMemberships]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === "all") {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tabId });
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setProcessingAction(true);
    try {
      if (confirmAction.type === "withdraw") {
        await apiService.withdrawClubApplication(confirmAction.clubId);
        toast.success(`Withdrew application for ${confirmAction.clubName}`);
      } else if (confirmAction.type === "leave") {
        await apiService.leaveClub(confirmAction.clubId);
        toast.success(`Left ${confirmAction.clubName}`);
      }
      setConfirmAction(null);
      await loadMemberships();
    } catch (err) {
      toast.error(err.message || "Action failed. Please try again.");
    } finally {
      setProcessingAction(false);
    }
  };

  const filteredItems = memberships.filter((item) => {
    const status = item.membership?.status;
    if (activeTab === "approved") return status === "approved";
    if (activeTab === "pending") return status === "pending";
    if (activeTab === "history") return status === "rejected" || status === "withdrawn";
    return true;
  });

  const historyCount = (summary.rejected || 0) + (summary.withdrawn || 0);

  const renderStatusBadge = (status) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Approved Member</span>
        </span>
      );
    }
    if (status === "pending") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          <Clock className="w-3.5 h-3.5" />
          <span>Pending Review</span>
        </span>
      );
    }
    if (status === "withdrawn") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Withdrawn</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle className="w-3.5 h-3.5" />
        <span>Not Approved</span>
      </span>
    );
  };

  const formatDate = (value) => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            My Clubs
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your confirmed club memberships, track pending applications, and review past application updates.
          </p>
        </div>

        <Link
          to="/clubs"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors shrink-0"
        >
          <Compass className="w-4 h-4" />
          <span>Discover More Clubs</span>
        </Link>
      </div>

      {/* Summary Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleTabChange("approved")}
          className={`text-left bg-white border rounded-xl p-4 transition-all ${
            activeTab === "approved"
              ? "border-emerald-400 ring-1 ring-emerald-200"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Approved Memberships
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {summary.approved || 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("pending")}
          className={`text-left bg-white border rounded-xl p-4 transition-all ${
            activeTab === "pending"
              ? "border-amber-400 ring-1 ring-amber-200"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pending Applications
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {summary.pending || 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("history")}
          className={`text-left bg-white border rounded-xl p-4 transition-all ${
            activeTab === "history"
              ? "border-slate-400 ring-1 ring-slate-200"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Application History
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{historyCount}</p>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: `All (${memberships.length})` },
          { id: "approved", label: `Approved (${summary.approved || 0})` },
          { id: "pending", label: `Pending (${summary.pending || 0})` },
          { id: "history", label: `History (${historyCount})` }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabChange(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
              activeTab === tab.id
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadMemberships}
            className="text-xs font-semibold text-rose-700 underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse h-32"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            {activeTab === "approved"
              ? "No approved club memberships yet"
              : activeTab === "pending"
              ? "No pending club applications"
              : activeTab === "history"
              ? "No past rejected or withdrawn applications"
              : "You haven't joined or applied to any clubs yet"}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Browse the student clubs directory to find communities aligned with your academic or extracurricular interests.
          </p>
          <div className="pt-2">
            <Link
              to="/clubs"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              <span>Explore Clubs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map(({ club, membership, isOfficer, canManage }) => {
            const clubId = club._id || club.id;
            const logoUrl = getClubLogoUrl(club);
            const status = membership.status;
            const joinedDate = formatDate(membership.joinedAt);
            const approvedDate = formatDate(membership.approvedAt);
            const rejectedDate = formatDate(membership.rejectedAt);
            const withdrawnDate = formatDate(membership.withdrawnAt);

            return (
              <div
                key={clubId}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={club.name}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-14 h-14 rounded-xl border flex items-center justify-center text-base font-bold shrink-0 ${getCategoryMonogramClass(
                          club.category
                        )}`}
                      >
                        {getClubInitials(club.name)}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/clubs/${clubId}`}
                          className="text-lg font-bold text-slate-900 hover:text-sky-700 transition-colors"
                        >
                          {club.name}
                        </Link>
                        {renderStatusBadge(status)}
                        {isOfficer && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-900 text-white">
                            <Shield className="w-3 h-3" />
                            <span>Club Leader</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{club.category || "Club"}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          <span>{getClubCampus(club)}</span>
                        </span>
                        {status === "approved" && approvedDate && (
                          <>
                            <span>·</span>
                            <span>Approved {approvedDate}</span>
                          </>
                        )}
                        {status === "pending" && joinedDate && (
                          <>
                            <span>·</span>
                            <span>Applied {joinedDate}</span>
                          </>
                        )}
                        {status === "rejected" && rejectedDate && (
                          <>
                            <span>·</span>
                            <span>Reviewed {rejectedDate}</span>
                          </>
                        )}
                        {status === "withdrawn" && withdrawnDate && (
                          <>
                            <span>·</span>
                            <span>Withdrawn {withdrawnDate}</span>
                          </>
                        )}
                      </div>

                      {club.description && (
                        <p className="text-sm text-slate-600 line-clamp-2 pt-1">
                          {club.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canManage && (
                      <Link
                        to={`/clubs/${clubId}/manage`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Manage Club</span>
                      </Link>
                    )}

                    <Link
                      to={`/clubs/${clubId}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 transition-colors"
                    >
                      <span>View Club</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>

                    {status === "pending" && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: "withdraw",
                            clubId,
                            clubName: club.name
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Withdraw</span>
                      </button>
                    )}

                    {status === "approved" && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: "leave",
                            clubId,
                            clubName: club.name
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Leave Club</span>
                      </button>
                    )}

                    {(status === "rejected" || status === "withdrawn") && (
                      <Link
                        to={`/clubs/${clubId}#apply-section`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors"
                      >
                        <span>Apply Again</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Rejection reason if provided */}
                {status === "rejected" && membership.rejectionReason && (
                  <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800">
                    <span className="font-semibold">Feedback:</span>{" "}
                    {membership.rejectionReason}
                  </div>
                )}

                {/* Member-specific announcements & upcoming activities for Approved clubs */}
                {status === "approved" &&
                  ((club.recentAnnouncements && club.recentAnnouncements.length > 0) ||
                    (club.upcomingEvents && club.upcomingEvents.length > 0)) && (
                    <div className="border-t border-slate-100 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      {club.recentAnnouncements && club.recentAnnouncements.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <Megaphone className="w-3.5 h-3.5 text-sky-600" />
                            <span>Recent Announcements</span>
                          </h4>
                          <div className="space-y-2">
                            {club.recentAnnouncements.slice(0, 2).map((ann) => (
                              <div
                                key={ann._id}
                                className="bg-slate-50 border border-slate-200/70 rounded-lg p-3"
                              >
                                <p className="text-xs font-semibold text-slate-900">
                                  {ann.title}
                                </p>
                                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                                  {ann.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {club.upcomingEvents && club.upcomingEvents.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Upcoming Club Activities</span>
                          </h4>
                          <div className="space-y-2">
                            {club.upcomingEvents.slice(0, 2).map((ev) => (
                              <div
                                key={ev._id}
                                className="bg-slate-50 border border-slate-200/70 rounded-lg p-3 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {ev.title}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                                    {formatDate(ev.date)}
                                    {ev.location ? ` · ${ev.location}` : ""}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {confirmAction.type === "withdraw"
                ? "Withdraw application?"
                : "Leave club?"}
            </h3>
            <p className="text-sm text-slate-600">
              {confirmAction.type === "withdraw"
                ? `Are you sure you want to withdraw your pending application for ${confirmAction.clubName}? You can apply again anytime.`
                : `Are you sure you want to leave ${confirmAction.clubName}? Your active membership in this club will end.`}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={processingAction}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={processingAction}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {processingAction
                  ? "Processing..."
                  : confirmAction.type === "withdraw"
                  ? "Withdraw Application"
                  : "Leave Club"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
