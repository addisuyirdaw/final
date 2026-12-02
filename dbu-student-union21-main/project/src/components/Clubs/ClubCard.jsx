import React from "react";
import { Link } from "react-router-dom";
import { Users, MapPin, ArrowRight } from "lucide-react";
import {
  getClubLogoUrl,
  getClubInitials,
  getCategoryMonogramClass,
  getClubCampus,
  getVerifiedMemberCount,
  getUserMembershipStatus,
  isClubOpenForApplications,
} from "../../utils/clubHelpers";

export function ClubCard({ club, user }) {
  const clubId = club?._id || club?.id;
  const logoUrl = getClubLogoUrl(club);
  const initials = getClubInitials(club?.name);
  const monogramClasses = getCategoryMonogramClass(club?.category);
  const campus = getClubCampus(club);
  const memberCount = getVerifiedMemberCount(club);
  const isInstitutionalAdmin = Boolean(
    user?.isAdmin === true || user?.role === "campus_admin"
  );
  const membershipStatus = isInstitutionalAdmin ? null : getUserMembershipStatus(club, user);
  const isOpen = isClubOpenForApplications(club);

  let statusLabel = "View Club";
  let statusPill = null;
  let buttonClasses =
    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors";

  if (!isInstitutionalAdmin && membershipStatus === "approved") {
    statusLabel = "Member";
    statusPill = (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
        Member
      </span>
    );
    buttonClasses =
      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors";
  } else if (!isInstitutionalAdmin && membershipStatus === "pending") {
    statusLabel = "Pending";
    statusPill = (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
        Pending
      </span>
    );
    buttonClasses =
      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors";
  } else if (!isInstitutionalAdmin && !isOpen) {
    statusLabel = "Closed";
    statusPill = (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
        Closed
      </span>
    );
    buttonClasses =
      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 transition-colors";
  }

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-sky-300 hover:shadow-sm transition-all">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={club.name}
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div
                className={`w-12 h-12 rounded-lg border flex items-center justify-center text-sm font-bold tracking-tight shrink-0 ${monogramClasses}`}
                aria-hidden="true"
              >
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 leading-snug line-clamp-2">
                <Link
                  to={`/clubs/${clubId}`}
                  className="hover:text-sky-700 focus:outline-hidden focus:underline"
                >
                  {club.name}
                </Link>
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-slate-500">
                <span className="font-medium text-slate-700">
                  {club.category || "General"}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                  {campus}
                </span>
              </div>
            </div>
          </div>

          {statusPill}
        </div>

        <p className="mt-3.5 text-sm text-slate-600 leading-relaxed line-clamp-2">
          {club.description || "Student organization at Debre Berhan University."}
        </p>
      </div>

      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {memberCount !== null
            ? `${memberCount} ${memberCount === 1 ? "member" : "members"}`
            : "Members"}
        </span>

        <Link to={`/clubs/${clubId}`} className={buttonClasses}>
          <span>{statusLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
