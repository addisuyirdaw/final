/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  Layers,
  Clock,
  Calendar,
  ArrowRight,
  Compass,
  MapPin,
  AlertCircle,
  RefreshCw,
  Megaphone,
  Shield
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { apiService } from "../../services/api";
import {
  CLUB_CATEGORIES,
  getClubLogoUrl,
  getClubInitials,
  getCategoryMonogramClass,
  getClubCampus
} from "../../utils/clubHelpers";
import { ClubCard } from "../Clubs/ClubCard";

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const normalizedRole = String(user?.role || "").toLowerCase().replace(/[\s-]+/g, "_");
  const userIdentifier = String(user?.studentId || user?.username || "").toLowerCase().trim();
  const isClubAdminOnly =
    ["club_admin", "clubadmin", "club_administrator"].includes(normalizedRole) ||
    userIdentifier === "dbu10101040";

  const [searchQuery, setSearchQuery] = useState("");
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
  const [discoverClubs, setDiscoverClubs] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [eventsSource, setEventsSource] = useState("my"); // 'my' | 'campus'

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const loadStudentData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [myClubsRes, clubsRes, myEventsRes, campusEventsRes] =
        await Promise.allSettled([
          apiService.getMyClubMemberships(),
          apiService.getClubs({ status: "active" }),
          apiService.getMyUpcomingEvents(),
          apiService.getUpcomingEvents()
        ]);

      let joinedIds = new Set();
      if (myClubsRes.status === "fulfilled" && myClubsRes.value) {
        const list = myClubsRes.value.memberships || [];
        setMemberships(list);
        setSummary(
          myClubsRes.value.summary || {
            total: list.length,
            approved: list.filter((i) => i.membership?.status === "approved").length,
            pending: list.filter((i) => i.membership?.status === "pending").length,
            rejected: list.filter((i) => i.membership?.status === "rejected").length,
            withdrawn: list.filter((i) => i.membership?.status === "withdrawn").length
          }
        );
        joinedIds = new Set(
          list
            .filter((i) => ["approved", "pending"].includes(i.membership?.status))
            .map((i) => String(i.club?._id || i.club?.id))
        );
      } else {
        setMemberships([]);
      }

      if (clubsRes.status === "fulfilled") {
        const allClubs = Array.isArray(clubsRes.value) ? clubsRes.value : [];
        const activeClubs = allClubs.filter(
          (c) => !c.status || c.status === "active"
        );
        const unjoinedFirst = [
          ...activeClubs.filter((c) => !joinedIds.has(String(c._id || c.id))),
          ...activeClubs.filter((c) => joinedIds.has(String(c._id || c.id)))
        ];
        setDiscoverClubs(unjoinedFirst.slice(0, 3));
      }

      const myEventsList =
        myEventsRes.status === "fulfilled" && Array.isArray(myEventsRes.value?.events)
          ? myEventsRes.value.events
          : [];
      const campusEventsList =
        campusEventsRes.status === "fulfilled" && Array.isArray(campusEventsRes.value?.events)
          ? campusEventsRes.value.events
          : [];

      if (myEventsList.length > 0) {
        setUpcomingEvents(myEventsList.slice(0, 4));
        setEventsSource("my");
      } else {
        setUpcomingEvents(campusEventsList.slice(0, 4));
        setEventsSource("campus");
      }

      if (
        myClubsRes.status === "rejected" &&
        clubsRes.status === "rejected" &&
        myEventsRes.status === "rejected"
      ) {
        setError("Unable to load your dashboard right now. Please try again.");
      }
    } catch (err) {
      setError(err.message || "Unable to load your dashboard right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/clubs?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/clubs");
    }
  };

  const firstName =
    user?.name?.trim()?.split(/\s+/)?.[0] || user?.username || "Student";

  const managedClubEntry = memberships.find((m) => m.isOfficer || m.canManage);
  const managedClubId =
    managedClubEntry?.club?._id || managedClubEntry?.club?.id || user?.clubId;

  const previewMemberships = [...memberships]
    .filter((item) => ["approved", "pending"].includes(item.membership?.status))
    .sort((a, b) => {
      if (a.membership?.status === "approved" && b.membership?.status !== "approved") {
        return -1;
      }
      if (a.membership?.status !== "approved" && b.membership?.status === "approved") {
        return 1;
      }
      return 0;
    })
    .slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Section A: Clean Personalized Welcome */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {getTimeGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isClubAdminOnly
              ? "Manage your assigned club, discover student communities, and stay updated on campus activities."
              : "Track your club memberships, discover student communities at DBU, and stay updated on campus activities."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {managedClubId && (
            <Link
              to={`/clubs/${managedClubId}/manage`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              <Shield className="w-4 h-4" />
              <span>Manage Assigned Club</span>
            </Link>
          )}
          <button
            type="button"
            onClick={loadStudentData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            title="Refresh dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadStudentData}
            className="text-xs font-semibold text-rose-700 underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Section B: Personal Activity Summary (3 Compact Clickable Indicators) */}
      <section aria-label="Personal activity summary">
        <div className={`grid grid-cols-1 ${isClubAdminOnly ? "sm:grid-cols-1" : "sm:grid-cols-3"} gap-4`}>
          {!isClubAdminOnly && (
            <Link
              to="/my-clubs"
              className="group bg-white border border-slate-200 rounded-xl p-5 hover:border-sky-300 hover:shadow-xs transition-all flex items-center justify-between"
            >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                My Clubs
              </p>
              {loading ? (
                <div className="h-8 w-12 bg-slate-200 rounded animate-pulse mt-1.5" />
              ) : (
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {summary.approved}
                </p>
              )}
              <p className="text-xs text-slate-500 mt-1">
                Active club memberships
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center shrink-0 group-hover:bg-sky-600 group-hover:text-white transition-colors">
              <Layers className="w-5 h-5" />
            </div>
            </Link>
          )}

          {!isClubAdminOnly && (
            <Link
              to="/my-clubs?tab=pending"
              className="group bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-300 hover:shadow-xs transition-all flex items-center justify-between"
            >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pending Applications
              </p>
              {loading ? (
                <div className="h-8 w-12 bg-slate-200 rounded animate-pulse mt-1.5" />
              ) : (
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {summary.pending}
                </p>
              )}
              <p className="text-xs text-slate-500 mt-1">
                Awaiting club review
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 border border-amber-100 flex items-center justify-center shrink-0 group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Clock className="w-5 h-5" />
            </div>
            </Link>
          )}

          <Link
            to="/events"
            className="group bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-300 hover:shadow-xs transition-all flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Upcoming Events
              </p>
              {loading ? (
                <div className="h-8 w-12 bg-slate-200 rounded animate-pulse mt-1.5" />
              ) : (
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {upcomingEvents.length}
                </p>
              )}
              <p className="text-xs text-slate-500 mt-1">
                {eventsSource === "my" && upcomingEvents.length > 0
                  ? "From your joined clubs"
                  : "Scheduled across campus"}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <Calendar className="w-5 h-5" />
            </div>
          </Link>
        </div>
      </section>

      {/* Section C: My Clubs Preview */}
      {!isClubAdminOnly && <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Clubs</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Your approved memberships and pending club applications.
            </p>
          </div>
          <Link
            to="/my-clubs"
            className="inline-flex items-center gap-1 text-sm font-semibold text-sky-700 hover:text-sky-800 shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse h-28"
              />
            ))}
          </div>
        ) : previewMemberships.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                You are not in any clubs yet
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Explore recognized clubs at Debre Berhan University and apply in under a minute.
              </p>
            </div>
            <Link
              to="/clubs"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0 transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>Discover Clubs</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {previewMemberships.map(({ club, membership }) => {
              const clubId = club._id || club.id;
              const logoUrl = getClubLogoUrl(club);
              const latestAnnouncement = club.recentAnnouncements?.[0];
              const isApproved = membership.status === "approved";

              return (
                <Link
                  key={clubId}
                  to={`/clubs/${clubId}`}
                  className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 hover:border-sky-300 hover:shadow-xs transition-all flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={club.name}
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center text-sm font-bold shrink-0 ${getCategoryMonogramClass(
                            club.category
                          )}`}
                        >
                          {getClubInitials(club.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                          {club.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {club.category || "Club"} · {getClubCampus(club)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${
                        isApproved
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {isApproved ? "Member" : "Pending"}
                    </span>
                  </div>

                  {latestAnnouncement ? (
                    <div className="bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-2 flex items-start gap-2">
                      <Megaphone className="w-3.5 h-3.5 text-sky-600 mt-0.5 shrink-0" />
                      <p className="text-xs text-slate-700 truncate">
                        <span className="font-semibold">Update:</span> {latestAnnouncement.title}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {isApproved
                        ? club.meetingSchedule
                          ? `Schedule: ${club.meetingSchedule}`
                          : "Open club profile for activities and updates"
                        : "Waiting for club leadership review"}
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </section>}

      {/* Section D: Discover Communities */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Discover Communities
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Search by interest or jump straight into a club category.
            </p>
          </div>
          <Link
            to="/clubs"
            className="inline-flex items-center gap-1 text-sm font-semibold text-sky-700 hover:text-sky-800 shrink-0"
          >
            <span>Browse Directory</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clubs by name, topic, or interest..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors shrink-0"
            >
              Search Clubs
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">
              Categories:
            </span>
            {CLUB_CATEGORIES.slice(0, 6).map((cat) => (
              <Link
                key={cat}
                to={`/clubs?category=${encodeURIComponent(cat)}`}
                className="px-3 py-1 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200 transition-colors"
              >
                {cat}
              </Link>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse h-44"
              />
            ))}
          </div>
        ) : discoverClubs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {discoverClubs.map((club) => (
              <ClubCard
                key={club._id || club.id}
                club={club}
                user={user}
              />
            ))}
          </div>
        ) : null}
      </section>

      {/* Section E: Upcoming Events */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Upcoming Events</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {eventsSource === "my" && upcomingEvents.length > 0
                ? "Scheduled activities from clubs you belong to."
                : "Approved upcoming student club events across campus."}
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1 text-sm font-semibold text-sky-700 hover:text-sky-800 shrink-0"
          >
            <span>All Events</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse h-20"
              />
            ))}
          </div>
        ) : upcomingEvents.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
            <Calendar className="w-6 h-6 text-slate-400 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-900">
              No upcoming events scheduled
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Approved workshops, meetings, and club events will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingEvents.map((ev) => {
              const evDate = ev.date ? new Date(ev.date) : null;
              const clubId = ev.club?._id;
              const clubName = ev.club?.name;

              return (
                <div
                  key={ev._id || `${ev.title}-${ev.date}`}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-4 hover:border-slate-300 transition-colors"
                >
                  {evDate && !Number.isNaN(evDate.getTime()) && (
                    <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-100 text-sky-800 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold uppercase leading-none">
                        {evDate.toLocaleDateString(undefined, { month: "short" })}
                      </span>
                      <span className="text-base font-bold leading-tight mt-0.5">
                        {evDate.getDate()}
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">
                      {ev.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                      {clubName && (
                        <span className="font-medium text-sky-700">{clubName}</span>
                      )}
                      {ev.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          <span>{ev.location}</span>
                        </span>
                      )}
                      {ev.startTime && <span>{ev.startTime}</span>}
                    </div>
                  </div>

                  {clubId && (
                    <Link
                      to={`/clubs/${clubId}`}
                      className="text-xs font-semibold text-sky-700 hover:text-sky-800 shrink-0 self-center"
                    >
                      View
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
