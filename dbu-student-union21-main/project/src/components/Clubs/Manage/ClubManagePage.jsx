/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Settings,
  Users,
  Megaphone,
  Calendar,
  BookOpen,
  FileText,
  Award,
  Shield,
  CheckCircle2,
  ExternalLink,
  Lock,
  ChevronRight,
  AlertCircle
} from "lucide-react";
import { useAuth } from "../../../contexts/AuthContext";
import { apiService } from "../../../services/api";
import {
  isAuthorizedClubManager,
  getClubCampus,
  getClubLogoUrl,
  getClubInitials,
  getCategoryMonogramClass,
  isAssignedClubAdministrator
} from "../../../utils/clubHelpers";
import { ManageOverviewSection } from "./ManageOverviewSection";
import { ManageMembersSection } from "./ManageMembersSection";
import { ManageAnnouncementsSection } from "./ManageAnnouncementsSection";
import { ManageEventsSection } from "./ManageEventsSection";
import { ManageProjectsSection } from "./ManageProjectsSection";
import { ManageReportsSection } from "./ManageReportsSection";
import { ManageLeadershipSection } from "./ManageLeadershipSection";
import { ManageRenewalSection } from "./ManageRenewalSection";
import { ClubPublishing } from "../Publishing/ClubPublishing";
import { ManageCertificatesSection } from "./ManageCertificatesSection";

const SECTIONS = [
  { id: "overview", label: "Overview & Settings", icon: Settings },
  { id: "members", label: "Members & Applications", icon: Users },
  { id: "certificates", label: "Certificates", icon: Award },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "events", label: "Events & Attendance", icon: Calendar },
  { id: "projects", label: "Projects", icon: BookOpen },
  { id: "posts", label: "Posts & Publishing", icon: FileText },
  { id: "reports", label: "Reports & Proposals", icon: FileText },
  { id: "leadership", label: "Leadership & Handover", icon: Shield },
  { id: "renewal", label: "Annual Renewal", icon: CheckCircle2 }
];

export function ClubManagePage() {
  const { id: clubId, section } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialSection = SECTIONS.some((s) => s.id === section) ? section : "overview";
  const [activeSection, setActiveSection] = useState(initialSection);

  const [club, setClub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (section && SECTIONS.some((s) => s.id === section)) {
      setActiveSection(section);
    }
  }, [section]);

  const loadClub = useCallback(async () => {
    if (!clubId) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiService.getClub(clubId);
      setClub(data || null);
    } catch (err) {
      setError(err.message || "Unable to load club management workspace.");
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    loadClub();
  }, [loadClub]);

  useEffect(() => {
    if (
      club &&
      isAssignedClubAdministrator(club, user) &&
      !isAuthorizedClubManager(club, user) &&
      section !== "certificates" &&
      section !== "posts"
    ) {
      navigate(`/clubs/${clubId}/manage/posts`, { replace: true });
    }
  }, [club, clubId, navigate, section, user]);

  const handleSelectSection = (sectionId) => {
    setActiveSection(sectionId);
    if (sectionId === "overview") {
      navigate(`/clubs/${clubId}/manage`, { replace: true });
    } else {
      navigate(`/clubs/${clubId}/manage/${sectionId}`, { replace: true });
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-14 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="lg:col-span-9 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !club) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">
            Unable to Open Management Workspace
          </h1>
          <p className="text-sm text-slate-600">{error || "Club not found."}</p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to={`/clubs/${clubId}`}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              Back to Club Profile
            </Link>
            <button
              type="button"
              onClick={loadClub}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasFullManagementAccess = isAuthorizedClubManager(club, user);
  const isRestrictedClubAdmin =
    isAssignedClubAdministrator(club, user) && !hasFullManagementAccess;
  const authorized = hasFullManagementAccess || isRestrictedClubAdmin;

  if (!authorized) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Access Denied</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Only authorized officers of <span className="font-semibold text-slate-900">{club.name}</span> or university club administrators can access this management workspace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/clubs/${clubId}`}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              Back to Club Profile
            </Link>
            <Link
              to="/clubs"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Browse Clubs
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingCount = Array.isArray(club.members)
    ? club.members.filter((m) => m?.status === "pending").length
    : 0;
  const logoUrl = getClubLogoUrl(club);
  const visibleSections = isRestrictedClubAdmin
    ? SECTIONS.filter((item) => ["posts", "certificates"].includes(item.id))
    : SECTIONS;
  const displayedSection = isRestrictedClubAdmin
    ? section === "certificates"
      ? "certificates"
      : "posts"
    : activeSection;

  const renderSection = () => {
    switch (displayedSection) {
      case "members":
        return (
          <ManageMembersSection
            club={club}
            currentUser={user}
            onClubUpdated={loadClub}
          />
        );
      case "announcements":
        return <ManageAnnouncementsSection club={club} />;
      case "events":
        return (
          <ManageEventsSection
            club={club}
            currentUser={user}
            onClubUpdated={loadClub}
          />
        );
      case "projects":
        return <ManageProjectsSection club={club} />;
      case "posts":
        return <ClubPublishing clubId={clubId} />;
      case "reports":
        return <ManageReportsSection club={club} currentUser={user} />;
      case "leadership":
        return (
          <ManageLeadershipSection
            club={club}
            currentUser={user}
            onClubUpdated={loadClub}
          />
        );
      case "renewal":
        return <ManageRenewalSection club={club} currentUser={user} />;
      case "certificates":
        return <ManageCertificatesSection club={club} onClubUpdated={loadClub} />;
      case "overview":
      default:
        return <ManageOverviewSection club={club} currentUser={user} onClubUpdated={loadClub} />;
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70">
      {/* Top Breadcrumb & Workspace Header Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500"
          >
            <Link to="/clubs" className="hover:text-sky-700">
              Clubs
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <Link to={`/clubs/${clubId}`} className="hover:text-sky-700 truncate max-w-[200px]">
              {club.name}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-900 font-semibold">Management</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={club.name}
                  className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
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
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                    {club.name}
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                    {club.status || "active"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {club.category || "Club"} · {getClubCampus(club)}
                </p>
              </div>
            </div>

            <Link
              to={`/clubs/${clubId}`}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0 transition-colors"
            >
              <span>View Public Profile</span>
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Mobile Section Selector (< lg) */}
        <div className="lg:hidden mb-5">
          <label htmlFor="manage-section-select" className="sr-only">
            Management Section
          </label>
          <select
            id="manage-section-select"
            value={displayedSection}
            onChange={(e) => handleSelectSection(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-semibold bg-white border border-slate-200 rounded-xl text-slate-900"
          >
            {visibleSections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {s.id === "members" && pendingCount > 0 ? ` (${pendingCount} pending)` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Desktop Left Section Sidebar */}
          <aside
            aria-label="Management Sections"
            className="hidden lg:block w-64 shrink-0 bg-[#F8FAFC] border border-slate-200 rounded-xl p-2 space-y-1 sticky top-20"
          >
            {visibleSections.map((item) => {
              const IconComp = item.icon;
              const isActive = displayedSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                    isActive
                      ? "bg-slate-900 text-white font-semibold"
                      : "text-slate-700 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <IconComp
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-white" : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === "members" && pendingCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none shrink-0 ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Active Workspace Content Panel */}
          <div className="flex-1 min-w-0 w-full">{renderSection()}</div>
        </div>
      </div>
    </div>
  );
}
