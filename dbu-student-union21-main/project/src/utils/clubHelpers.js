import bookingLogo from "../assets/club-logos/booking.png";
import careerLogo from "../assets/club-logos/career.png";
import truthLogo from "../assets/club-logos/truth.png";
import ideaLogo from "../assets/club-logos/idea.png";
import lawLogo from "../assets/club-logos/law.png";
import mechanicalLogo from "../assets/club-logos/mechanical.png";
import CLUB_CATEGORIES from "../../shared/clubCategories.json";

export { CLUB_CATEGORIES };

export const MANAGED_CAMPUSES = [
  "Main Campus",
  "Asrat Woldeyes Health Science Campus",
  "Mehal Meda Campus",
];

export const CLUB_CAMPUSES = [
  "Main Campus",
  "Mehal Meda Campus",
  "Asrat Woldeyes Health Science Campus",
];

const ALL_RECOGNIZED_CAMPUSES = [
  "Main Campus",
  "Mehal Meda",
  "Mehal Meda Campus",
  "Asrat Woldeyes Tena Campus",
  "Asrat Woldeyes Health Science Campus",
];

export function normalizeCampusName(campus) {
  if (!campus || typeof campus !== "string") return "";
  const lower = campus.trim().toLowerCase();
  if (!lower) return "";
  if (lower === "main campus" || lower === "main") return "Main Campus";
  if (lower === "mehal meda" || lower === "mehal meda campus") {
    return "Mehal Meda Campus";
  }
  if (
    lower === "asrat woldeyes tena campus" ||
    lower === "asrat woldeyes health science campus"
  ) {
    return "Asrat Woldeyes Health Science Campus";
  }
  return campus.trim();
}

export function campusesMatch(campusA, campusB) {
  const a = normalizeCampusName(campusA || "Main Campus");
  const b = normalizeCampusName(campusB || "");
  if (!a || !b) return false;
  return a === b;
}

export function isCampusAdminUser(user) {
  if (!user || user.role !== "campus_admin") return false;
  return MANAGED_CAMPUSES.includes(normalizeCampusName(user.managedCampus));
}

const DEFAULT_CUSTOM_LOGOS = {
  "Book Club": bookingLogo,
  "Booking": bookingLogo,
  "Career Development": careerLogo,
  "Career": careerLogo,
  "Truth Culture": truthLogo,
  "Idea Hub": ideaLogo,
  "Law Club": lawLogo,
  "Law": lawLogo,
  "Mechanical Engineering": mechanicalLogo,
  "Mechanical Engineering Club": mechanicalLogo,
  "Mechanical": mechanicalLogo,
};

const CATEGORY_MONOTONE_PALETTES = {
  Academic: "bg-slate-100 text-slate-700 border-slate-200",
  Technology: "bg-sky-50 text-sky-800 border-sky-200",
  Service: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cultural: "bg-amber-50 text-amber-800 border-amber-200",
  Sports: "bg-blue-50 text-blue-800 border-blue-200",
  Arts: "bg-rose-50 text-rose-800 border-rose-200",
  Professional: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Social: "bg-teal-50 text-teal-800 border-teal-200",
  Other: "bg-slate-100 text-slate-700 border-slate-200",
};

export function getClubInitials(name) {
  if (!name || typeof name !== "string") return "CL";
  const words = name
    .replace(/[()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["club", "of", "and", "the", "dbu"].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  const clean = name.trim();
  return clean.slice(0, 2).toUpperCase() || "CL";
}

export function getCategoryMonogramClass(category) {
  return CATEGORY_MONOTONE_PALETTES[category] || CATEGORY_MONOTONE_PALETTES.Other;
}

export function getClubLogoUrl(club) {
  if (!club) return null;
  const img = club.image;
  if (img && typeof img === "string") {
    const lower = img.toLowerCase();
    const isStockPlaceholder =
      lower.includes("images.pexels.com") ||
      lower.includes("unsplash.com") ||
      lower.includes("dblogo.png");
    if (!isStockPlaceholder && img.trim().length > 0) {
      return img;
    }
  }
  const clubNameLower = (club.name || "").toLowerCase();
  const matchedKey = Object.keys(DEFAULT_CUSTOM_LOGOS).find((key) =>
    clubNameLower.includes(key.toLowerCase())
  );
  return matchedKey ? DEFAULT_CUSTOM_LOGOS[matchedKey] : null;
}

export function getClubCampus(club) {
  if (club?.campus && ALL_RECOGNIZED_CAMPUSES.includes(club.campus)) {
    return normalizeCampusName(club.campus);
  }
  return "Main Campus";
}

export function getVerifiedMemberCount(club) {
  if (!club) return null;
  if (typeof club.memberCount === "number") return club.memberCount;
  if (typeof club.members === "number") return club.members;
  if (Array.isArray(club.members)) {
    return club.members.filter((m) => m?.status === "approved").length;
  }
  return null;
}

export function getUserMembershipStatus(club, user) {
  if (!club || !user) return null;
  if (club.userMembershipStatus) return club.userMembershipStatus;
  if (club.userMembership?.status) return club.userMembership.status;

  const userId = String(user._id || user.id || "");
  if (Array.isArray(club.members)) {
    const matched = club.members.find((m) => {
      if (m?.user && String(m.user._id || m.user) === userId) return true;
      if (user.username && m?.studentId && m.studentId.trim().toUpperCase() === user.username.trim().toUpperCase()) return true;
      if (user.email && m?.email && m.email.trim().toLowerCase() === user.email.trim().toLowerCase()) return true;
      return false;
    });
    if (matched) return matched.status;
  }
  return null;
}

export function isClubOpenForApplications(club) {
  if (!club) return false;
  if (club.status && club.status !== "active") return false;
  if (club.acceptingApplications === false) return false;
  return true;
}

export function isAuthorizedClubManager(club, user) {
  if (!user || !club) return false;
  const elevatedRoles = ["admin", "system_admin", "clubs_coordinator", "council_president"];
  if (
    user.role !== "campus_admin" &&
    (user.isAdmin === true || elevatedRoles.includes(user.role))
  ) {
    return true;
  }

  if (isCampusAdminUser(user)) {
    return campusesMatch(getClubCampus(club), user.managedCampus);
  }

  const userId = String(user._id || user.id || "");
  if (!userId) return false;

  const getLeaderId = (leader) => (leader ? String(leader._id || leader) : "");
  return (
    getLeaderId(club.leadership?.president) === userId ||
    getLeaderId(club.leadership?.vicePresident) === userId ||
    getLeaderId(club.leadership?.secretary) === userId ||
    getLeaderId(club.leadership?.treasurer) === userId
  );
}

export function isAssignedClubAdministrator(club, user) {
  const assignedClubRoles = ["club_admin", "club_leader", "club_coordinator"];
  const clubId = String(club?._id || club?.id || "");
  const userClubId = String(user?.clubId?._id || user?.clubId || "");
  return Boolean(
    clubId &&
      userClubId === clubId &&
      assignedClubRoles.includes(user?.role)
  );
}

export function isRotaractClub(club) {
  if (!club) return false;
  const name = String(club.name || "").toLowerCase();
  const desc = String(club.description || "").toLowerCase();
  return name.includes("rotaract") || desc.includes("rotaract");
}
