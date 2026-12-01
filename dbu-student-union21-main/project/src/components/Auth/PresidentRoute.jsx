import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

export function PresidentRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Dedicated Union President & SuperAdmin credentials
  const allowedUsernames = ["dbu10101020", "dbu10101030"];
  const userIdentifier = (user ? user.studentId || user.username || "" : "").toLowerCase().trim();

  // Dedicated Union President (dbu10101020), Super Admin (dbu10101030), or Electoral Committee
  const isDedicatedPresident = userIdentifier === "dbu10101020";
  const isDedicatedSuperAdmin = userIdentifier === "dbu10101030";
  const isElectoralCommittee = user && (user.role === "electoral_admin" || user.role === "asmerach_committee");

  // All non-admin users holding generic 'president' (club reps) or club roles are excluded from Union President routes
  const isClubUser =
    user &&
    (!allowedUsernames.includes(userIdentifier) && (
      (user.role === "president" && user.isAdmin !== true) ||
      user.role === "club_admin" ||
      user.role === "clubs_coordinator" ||
      user.role === "club_coordinator" ||
      user.role === "club_leader" ||
      user.role === "CLUB_ADMIN" ||
      user.role === "clubAdmin" ||
      user.role === "CLUB_REP" ||
      user.role === "club_rep" ||
      Boolean(user.clubId) ||
      Boolean(user.club) ||
      userIdentifier === "dbu10101040"
    ));

  const isAuthorizedOfficial = (isDedicatedPresident || isDedicatedSuperAdmin || isElectoralCommittee) && !isClubUser;

  if (!isAuthorizedOfficial) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
