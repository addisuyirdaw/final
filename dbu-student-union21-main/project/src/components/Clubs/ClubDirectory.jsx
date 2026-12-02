import React, { useMemo } from "react";
import { Search, Plus, FileSearch, ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";
import { ClubCard } from "./ClubCard";
import {
  CLUB_CATEGORIES,
  CLUB_CAMPUSES,
  campusesMatch,
  isCampusAdminUser,
  getClubCampus,
  getVerifiedMemberCount,
  getUserMembershipStatus,
} from "../../utils/clubHelpers";

export function ClubDirectory({
  clubs = [],
  loading = false,
  error = null,
  onRetry,
  user,
  searchTerm,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedCampus,
  onCampusChange,
  sortBy,
  onSortChange,
  onOpenNewProposal,
  onOpenProposalLookup,
  showAdminControls = false,
  pendingProposalsCount = 0,
  onOpenCreateClub,
  onOpenAdminProposals,
  onOpenAdminReports,
}) {
  const categoryOptions = useMemo(() => {
    return ["All", ...(user ? ["Joined"] : []), ...CLUB_CATEGORIES];
  }, [user]);

  const filteredClubs = useMemo(() => {
    const query = (searchTerm || "").trim().toLowerCase();

    const list = clubs.filter((club) => {
      const membership = getUserMembershipStatus(club, user);
      const campus = getClubCampus(club);

      const matchesCategory =
        selectedCategory === "All" ||
        (selectedCategory === "Joined" && membership === "approved") ||
        (club.category && club.category.toLowerCase() === selectedCategory.toLowerCase());

      const matchesCampus =
        !selectedCampus ||
        selectedCampus === "All Campuses" ||
        campusesMatch(campus, selectedCampus);

      const matchesSearch =
        !query ||
        (club.name || "").toLowerCase().includes(query) ||
        (club.description || "").toLowerCase().includes(query) ||
        (club.category || "").toLowerCase().includes(query) ||
        campus.toLowerCase().includes(query);

      return matchesCategory && matchesCampus && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "members") {
        return (getVerifiedMemberCount(b) || 0) - (getVerifiedMemberCount(a) || 0);
      }
      if (sortBy === "newest") {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [clubs, user, searchTerm, selectedCategory, selectedCampus, sortBy]);

  const hasActiveFilters =
    Boolean((searchTerm || "").trim()) ||
    selectedCategory !== "All" ||
    (selectedCampus && selectedCampus !== "All Campuses");

  const clearFilters = () => {
    onSearchChange("");
    onCategoryChange("All");
    onCampusChange("All Campuses");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Clean Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Student Clubs & Organizations
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Explore officially recognized student communities across Debre Berhan University, learn about their activities, and apply to join.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenProposalLookup && (
            <button
              type="button"
              onClick={onOpenProposalLookup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <FileSearch className="w-3.5 h-3.5 text-slate-500" />
              Track Proposal
            </button>
          )}
          {onOpenNewProposal && (
            <button
              type="button"
              onClick={onOpenNewProposal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Propose a New Club
            </button>
          )}
        </div>
      </div>

      {/* Institutional Admin Toolbar - Hidden from ordinary students & club reps */}
      {showAdminControls && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
            <span>Coordinator Administration</span>
            {isCampusAdminUser(user) && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                {user.managedCampus}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenCreateClub && (
              <button
                type="button"
                onClick={onOpenCreateClub}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Club
              </button>
            )}
            {onOpenAdminProposals && (
              <button
                type="button"
                onClick={onOpenAdminProposals}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>Review Proposals</span>
                {pendingProposalsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                    {pendingProposalsCount}
                  </span>
                )}
              </button>
            )}
            {onOpenAdminReports && (
              <button
                type="button"
                onClick={onOpenAdminReports}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Review Reports
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search, Campus, Category & Sort Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-6">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search clubs by name, topic, or category..."
              aria-label="Search clubs"
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-colors"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCampus}
              onChange={(e) => onCampusChange(e.target.value)}
              aria-label="Filter by campus"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            >
              <option value="All Campuses">All Campuses</option>
              {CLUB_CAMPUSES.map((campusName) => (
                <option key={campusName} value={campusName}>
                  {campusName}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort clubs"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            >
              <option value="name">Sort: A to Z</option>
              <option value="members">Sort: Most Members</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {categoryOptions.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onCategoryChange(category)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? "bg-sky-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {category === "Joined" ? "My Joined Clubs" : category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      {!loading && !error && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{filteredClubs.length}</strong> of{" "}
            <strong className="text-slate-800">{clubs.length}</strong> clubs
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sky-700 hover:text-sky-800 font-medium hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-100"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 animate-pulse"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-lg bg-slate-200 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-3 bg-slate-100 rounded w-5/6" />
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-between">
                <div className="h-3 bg-slate-100 rounded w-20" />
                <div className="h-8 bg-slate-200 rounded-lg w-24" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3-Col Desktop / 2-Col Tablet / 1-Col Mobile Grid */}
      {!loading && !error && filteredClubs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredClubs.map((club) => (
            <ClubCard key={club._id || club.id} club={club} user={user} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredClubs.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900">No matching clubs found</h3>
          <p className="text-sm text-slate-500 mt-1">
            {hasActiveFilters
              ? "Try adjusting your search keywords, category, or campus filter."
              : "No active student organizations are currently listed."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex items-center px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors"
            >
              Reset all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
