import React, { useState, useEffect, useCallback } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import {
  ArrowLeft,
  Users,
  MapPin,
  Mail,
  Globe,
  Calendar,
  Clock,
  FolderKanban,
  Megaphone,
  UserCheck,
  Settings,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  FileText,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { apiService } from "../../services/api";
import {
  getClubLogoUrl,
  getClubInitials,
  getCategoryMonogramClass,
  getClubCampus,
  getVerifiedMemberCount,
  getUserMembershipStatus,
  isClubOpenForApplications,
  isAuthorizedClubManager,
} from "../../utils/clubHelpers";
import { MembershipApplicationSection } from "./MembershipApplicationSection";
import { PublishedPostsSection } from "./Publishing/PublishedPostsSection";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "activities", label: "Activities" },
  { id: "leadership", label: "Leadership" },
  { id: "events", label: "Events" },
  { id: "gallery", label: "Gallery" },
];

export function ClubProfilePage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();

  const [club, setClub] = useState(null);
  const [projects, setProjects] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [showApplySection, setShowApplySection] = useState(false);
  const gallery = Array.isArray(club?.gallery)
    ? club.gallery.filter((imageUrl) => typeof imageUrl === "string" && imageUrl.trim())
    : [];
  const [failedCoverUrl, setFailedCoverUrl] = useState("");

  const loadClubProfile = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);

      const clubData = await apiService.getClub(id);
      if (!clubData || (!clubData._id && !clubData.id)) {
        setClub(null);
        setError("Club not found.");
        return;
      }

      setClub(clubData);
      const resolvedId = clubData._id || clubData.id;

      const [projRes, annRes] = await Promise.allSettled([
        apiService.getClubProjects(resolvedId),
        user ? apiService.getClubAnnouncements(resolvedId, { limit: 5 }) : Promise.resolve(null),
      ]);

      setProjects(
        projRes.status === "fulfilled" && Array.isArray(projRes.value)
          ? projRes.value
          : []
      );
      setAnnouncements(
        annRes.status === "fulfilled" && annRes.value?.announcements
          ? annRes.value.announcements
          : []
      );
    } catch (err) {
      setClub(null);
      setError(err?.message || "Unable to load club profile.");
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    loadClubProfile();
  }, [loadClubProfile]);

  useEffect(() => {
    if (location.hash !== "#apply-section") return;

    setShowApplySection(true);
    const timeoutId = window.setTimeout(() => {
      document
        .getElementById("apply-section")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);

    return () => window.clearTimeout(timeoutId);
  }, [location.hash, club]);

  useEffect(() => {
    if (activeTab === "gallery" && gallery.length === 0) {
      setActiveTab("overview");
    }
  }, [activeTab, gallery.length]);

  const handleOpenApply = () => {
    setShowApplySection(true);
    setTimeout(() => {
      const el = document.getElementById("apply-section");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-4 bg-slate-200 rounded w-36 animate-pulse" />
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-slate-200" />
            <div className="space-y-2 flex-1">
              <div className="h-6 bg-slate-200 rounded w-1/3" />
              <div className="h-4 bg-slate-100 rounded w-1/4" />
            </div>
          </div>
          <div className="h-4 bg-slate-100 rounded w-3/4" />
        </div>
      </div>
    );
  }

  if (error || !club) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Club not found</h1>
          <p className="text-sm text-slate-600">
            {error || "The club profile you requested does not exist or is currently unavailable."}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to="/clubs"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Club Directory
            </Link>
            <button
              type="button"
              onClick={loadClubProfile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const clubId = club._id || club.id;
  const logoUrl = getClubLogoUrl(club);
  const coverImage =
    typeof club.coverImage === "string" && club.coverImage.trim()
      ? club.coverImage.trim()
      : "";
  const showCoverImage = coverImage && failedCoverUrl !== coverImage;
  const initials = getClubInitials(club.name);
  const monogramClasses = getCategoryMonogramClass(club.category);
  const campus = getClubCampus(club);
  const memberCount = getVerifiedMemberCount(club);
  const membershipStatus = getUserMembershipStatus(club, user);
  const isOpen = isClubOpenForApplications(club);
  const isInstitutionalAdmin = Boolean(
    user?.isAdmin === true || user?.role === "campus_admin"
  );
  const canManageClub = isAuthorizedClubManager(club, user);
  const isApprovedMember = membershipStatus === "approved";

  const leadershipSlots = [
    { role: "President / Representative", holder: club.leadership?.president },
    { role: "Vice President", holder: club.leadership?.vicePresident },
    { role: "Tsehafi (Secretary)", holder: club.leadership?.secretary },
    { role: "Treasurer", holder: club.leadership?.treasurer },
  ];

  const publishedEvents = Array.isArray(club.events)
    ? [...club.events].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    : [];
  const availableTabs = TABS.filter((tab) => tab.id !== "gallery" || gallery.length > 0);

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % availableTabs.length;
    if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + availableTabs.length) % availableTabs.length;
    }
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = availableTabs.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = availableTabs[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`club-tab-${nextTab.id}`)?.focus();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/clubs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-sky-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Clubs Directory</span>
        </Link>
      </div>

      {/* Club Profile Identity Header */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {showCoverImage && (
          <div className="h-40 sm:h-52 lg:h-64 bg-slate-100">
            <img
              src={coverImage}
              alt=""
              className="h-full w-full object-cover"
              loading="eager"
              onError={() => setFailedCoverUrl(coverImage)}
            />
          </div>
        )}
        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={club.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                onError={(event) => {
                  event.currentTarget.hidden = true;
                }}
              />
            ) : (
              <div
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border flex items-center justify-center text-xl font-bold shrink-0 ${monogramClasses}`}
                aria-hidden="true"
              >
                {initials}
              </div>
            )}

            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                {club.name}
              </h1>

              <p className="text-sm text-slate-600">
                <span>{club.category || "General"}</span>
                <span> &middot; </span>
                <span>{campus}</span>
                {memberCount !== null && (
                  <>
                    <span> &middot; </span>
                    <span>
                      {memberCount} {memberCount === 1 ? "member" : "members"}
                    </span>
                  </>
                )}
                {!isOpen && (
                  <>
                    <span> &middot; </span>
                    <span className="font-medium text-slate-500">Closed</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Primary Membership Status / CTA + Leader Manage CTA */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {canManageClub && (
              <Link
                to={`/clubs/${clubId}/manage`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 shadow-sm transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Manage Club</span>
              </Link>
            )}

            {!isInstitutionalAdmin && (
              membershipStatus === "approved" ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4" />
                    Member
                  </span>
                  {club.telegramInviteUrl && (
                    <a
                      href={club.telegramInviteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors"
                    >
                      <span>Official Community</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </>
              ) : membershipStatus === "pending" ? (
                <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Clock className="w-4 h-4" />
                  Application Pending
                </span>
              ) : !isOpen ? (
                <span className="inline-flex items-center px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  Applications Closed
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenApply}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors"
                >
                  {membershipStatus === "withdrawn" ? "Apply Again" : "Apply to Join"}
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Shared club website section navigation */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div
          role="tablist"
          aria-label="Club website sections"
          className="flex border-b border-slate-200 overflow-x-auto"
        >
          {availableTabs.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                id={`club-tab-${tab.id}`}
                aria-controls="club-profile-tabpanel"
                type="button"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`px-5 py-3.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-700 ${
                  selected
                    ? "border-sky-600 text-sky-700 bg-sky-50/40"
                    : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          id="club-profile-tabpanel"
          role="tabpanel"
          aria-labelledby={`club-tab-${activeTab}`}
          tabIndex={0}
          className="p-6"
        >
          {/* Tab 1: Overview */}
          {activeTab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">About & Mission</h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {club.description || "No description provided yet."}
                  </p>
                </div>

                {club.requirements && (
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Participation & Requirements
                    </h2>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      {club.requirements}
                    </p>
                  </div>
                )}

                {/* Member-Only Updates Preview */}
                {(isApprovedMember || canManageClub) && (
                  <div className="border-t border-slate-200 pt-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <Megaphone className="w-4 h-4 text-sky-600" />
                      <span>Member Announcements</span>
                    </div>
                    {announcements.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No recent club announcements for members.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {announcements.map((ann) => (
                          <div
                            key={ann._id}
                            className="bg-slate-50 border border-slate-200 rounded-lg p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-semibold text-slate-900">
                                {ann.title}
                              </h3>
                              <span className="text-xs text-slate-500">
                                {ann.createdAt
                                  ? new Date(ann.createdAt).toLocaleDateString()
                                  : ""}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {ann.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Recent Published Posts Section */}
                <div className="border-t border-slate-200 pt-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="w-4 h-4 text-sky-600" />
                    <span>Recent Club Posts</span>
                  </div>
                  <PublishedPostsSection clubId={clubId} />
                </div>
              </div>

              {/* Structured Info Card */}
              <aside className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
                  Club Details
                </h2>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Campus</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">{campus}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Meeting Schedule</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">
                      {club.meetingSchedule || "Not specified"}
                    </dd>
                  </div>
                  {club.officeLocation && (
                    <div>
                      <dt className="text-xs text-slate-500">Office Location</dt>
                      <dd className="font-medium text-slate-800 mt-0.5">
                        {club.officeLocation}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-slate-500">Approval Process</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">
                      {club.requireApproval === false
                        ? "Instant enrollment for verified students"
                        : "Reviewed by club leadership"}
                    </dd>
                  </div>
                  {club.contactEmail && (
                    <div>
                      <dt className="text-xs text-slate-500">Contact Email</dt>
                      <dd className="mt-0.5">
                        <a
                          href={`mailto:${club.contactEmail}`}
                          className="inline-flex items-center gap-1.5 text-sky-700 hover:underline font-medium break-all"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          {club.contactEmail}
                        </a>
                      </dd>
                    </div>
                  )}
                  {club.website && (
                    <div>
                      <dt className="text-xs text-slate-500">Website</dt>
                      <dd className="mt-0.5">
                        <a
                          href={club.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sky-700 hover:underline font-medium break-all"
                        >
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          {club.website}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </aside>
            </div>
          )}

          {/* Tab 2: Activities */}
          {activeTab === "activities" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Club Projects & Activities
                </h2>
                <span className="text-xs text-slate-500">
                  {projects.length} {projects.length === 1 ? "activity" : "activities"}
                </span>
              </div>

              {projects.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center">
                  <FolderKanban className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700">
                    No activities or projects recorded yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Published initiatives and projects for {club.name} will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projects.map((proj) => (
                    <div
                      key={proj._id}
                      className="border border-slate-200 rounded-xl p-4 bg-white space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {proj.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 capitalize shrink-0">
                          {proj.status || "planning"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {proj.description}
                      </p>
                      {(proj.startDate || proj.endDate) && (
                        <p className="text-[11px] text-slate-500">
                          {proj.startDate
                            ? `Starts ${new Date(proj.startDate).toLocaleDateString()}`
                            : ""}
                          {proj.endDate
                            ? ` · Ends ${new Date(proj.endDate).toLocaleDateString()}`
                            : ""}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Leadership (Structured for future President, VP, Tsehafi, Treasurer scaling) */}
          {activeTab === "leadership" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Club Executive Leadership
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Official student leadership roles registered for {club.name}.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {leadershipSlots.map((slot) => {
                  const holderName =
                    slot.holder && typeof slot.holder === "object"
                      ? slot.holder.name
                      : null;
                  return (
                    <div
                      key={slot.role}
                      className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                          <UserCheck className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                            {slot.role}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                            {holderName || "Not yet assigned"}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 ${
                          holderName
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                        }`}
                      >
                        {holderName ? "Assigned" : "Vacant"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 4: Events */}
          {activeTab === "events" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Club Events</h2>
                <span className="text-xs text-slate-500">
                  {publishedEvents.length} {publishedEvents.length === 1 ? "event" : "events"}
                </span>
              </div>

              {publishedEvents.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center">
                  <Calendar className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700">
                    No published events scheduled right now
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Check back later or browse campus-wide events for upcoming workshops.
                  </p>
                  <Link
                    to="/events"
                    className="inline-flex items-center mt-3 text-xs font-semibold text-sky-700 hover:underline"
                  >
                    Browse All Campus Events
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {publishedEvents.map((ev) => (
                    <div
                      key={ev._id}
                      className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">
                            {ev.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 capitalize">
                            {ev.status}
                          </span>
                        </div>
                        {ev.description && (
                          <p className="text-xs text-slate-600">{ev.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {ev.date ? new Date(ev.date).toLocaleDateString() : "Date TBD"}
                          </span>
                          {ev.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {ev.location}
                            </span>
                          )}
                        </div>
                      </div>

                      {ev.activeCheckIn && (
                        <Link
                          to="/attendance"
                          className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
                        >
                          Attendance Check-In
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "gallery" && (
            <section aria-labelledby="club-gallery-heading" className="space-y-4">
              <div>
                <h2 id="club-gallery-heading" className="text-base font-semibold text-slate-900">
                  {club.name} Gallery
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Photos shared by this club.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {gallery.map((imageUrl, index) => (
                  <img
                    key={`${imageUrl}-${index}`}
                    src={imageUrl}
                    alt={`${club.name} gallery image ${index + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full rounded-lg border border-slate-200 bg-slate-100 object-cover"
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Inline Membership Application Section (Hidden for institutional admins) */}
      {!isInstitutionalAdmin && (showApplySection || membershipStatus === "rejected") && (
        <MembershipApplicationSection
          club={club}
          user={user}
          membershipStatus={membershipStatus}
          onSubmitted={loadClubProfile}
          onCancel={() => setShowApplySection(false)}
        />
      )}
    </div>
  );
}
