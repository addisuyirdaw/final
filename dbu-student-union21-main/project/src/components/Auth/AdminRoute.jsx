import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

const PRIVILEGED_CAROUSEL_ROLES = [
  "admin",
  "system_admin",
  "council_president",
  "council_secretary",
  "clubs_coordinator",
  "academic_affairs",
];

const CLUB_ROLES = [
  "club_admin",
  "club_leader",
  "club_coordinator",
  "CLUB_ADMIN",
  "clubAdmin",
  "CLUB_REP",
  "club_rep",
];

export const canManageCarousel = (user) => {
  if (!user) return false;

  const identifier = (user.studentId || user.username || "").toLowerCase().trim();
  if (
    user.role === "campus_admin" ||
    CLUB_ROLES.includes(user.role) ||
    user.clubId ||
    user.club ||
    (user.role === "president" && identifier !== "dbu10101020")
  ) {
    return false;
  }

  return (
    identifier === "dbu10101020" ||
    user.isAdmin === true ||
    PRIVILEGED_CAROUSEL_ROLES.includes(user.role)
  );
};

export function AdminRoute({ children }) {
  const { user } = useAuth();

  const isAdministrator =
    user &&
    (user.isAdmin === true ||
      ["admin", "system_admin", "council_president", "council_secretary", "academic_affairs", "clubs_coordinator"].includes(user.role));

  if (!isAdministrator) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export function CarouselAdminRoute({ children }) {
  const { user } = useAuth();

  if (!canManageCarousel(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}