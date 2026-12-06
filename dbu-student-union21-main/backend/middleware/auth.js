/** @format */

const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Protect routes - require authentication
const protect = async (req, res, next) => {
	let token;

	if (
		req.headers.authorization &&
		req.headers.authorization.startsWith("Bearer")
	) {
		try {
			// Get token from header
			token = req.headers.authorization.split(" ")[1];

			// Verify cryptographic JWT signature
			const decoded = jwt.verify(token, process.env.JWT_SECRET);

			// Get user from token
			req.user = await User.findById(decoded.id).select("-password");

			if (!req.user) {
				console.warn('Auth Failure: Decoded ID', decoded.id, 'not found in database');
				return res.status(401).json({
					success: false,
					message: "Not authorized, user not found",
				});
			}

			if (!req.user.isActive) {
				return res.status(401).json({
					success: false,
					message: "Account has been deactivated",
				});
			}

			// Global Guard: Block restricted users from all non-essential API routes
			if (req.user.isRestricted && req.originalUrl !== '/api/auth/profile') {
				const reason = req.user.restrictionReason || "Violation of community guidelines";
				return res.status(403).json({
					success: false,
					message: `Your account is restricted. Reason: ${reason}`,
					isRestricted: true,
					reason: reason
				});
			}

			next();
		} catch (error) {
			console.error("Token verification error:", error);
			return res.status(401).json({
				success: false,
				message: "Not authorized, token failed",
			});
		}
	}

	if (!token) {
		return res.status(401).json({
			success: false,
			message: "Not authorized, no token",
		});
	}
};

const MANAGED_CAMPUSES = [
	"Main Campus",
	"Asrat Woldeyes Health Science Campus",
	"Mehal Meda Campus",
];

const CAMPUS_ALIAS_MAP = {
	"Main Campus": ["Main Campus", "Main"],
	"Asrat Woldeyes Health Science Campus": [
		"Asrat Woldeyes Health Science Campus",
		"Asrat Woldeyes Tena Campus",
	],
	"Mehal Meda Campus": ["Mehal Meda Campus", "Mehal Meda"],
};

const normalizeCampus = (campus) => {
	if (!campus || typeof campus !== "string") return null;
	const trimmed = campus.trim();
	if (!trimmed) return null;
	const lower = trimmed.toLowerCase();
	if (lower === "main campus" || lower === "main") return "Main Campus";
	if (
		lower === "asrat woldeyes health science campus" ||
		lower === "asrat woldeyes tena campus"
	) {
		return "Asrat Woldeyes Health Science Campus";
	}
	if (lower === "mehal meda campus" || lower === "mehal meda") {
		return "Mehal Meda Campus";
	}
	return trimmed;
};

const getCampusAliases = (campus) => {
	const canonical = normalizeCampus(campus);
	if (!canonical) return [];
	return CAMPUS_ALIAS_MAP[canonical] || [canonical];
};

const isCampusMatch = (targetCampus, managedCampus) => {
	const normalizedManaged = normalizeCampus(managedCampus);
	if (!normalizedManaged) return false;
	const normalizedTarget = normalizeCampus(targetCampus || "Main Campus");
	return normalizedTarget === normalizedManaged;
};

const buildCampusFilterQuery = (managedCampus, field = "campus") => {
	const canonical = normalizeCampus(managedCampus);
	if (!canonical) {
		return { _id: { $exists: false } };
	}
	const aliases = getCampusAliases(canonical);
	if (canonical === "Main Campus") {
		return {
			$or: [
				{ [field]: { $in: aliases } },
				{ [field]: { $exists: false } },
				{ [field]: null },
				{ [field]: "" },
			],
		};
	}
	return { [field]: { $in: aliases } };
};

const ELEVATED_ADMIN_ROLES = [
	"admin",
	"council_president",
	"council_secretary",
	"clubs_coordinator",
	"academic_affairs",
	"system_admin",
];

const ELEVATED_CLUB_OVERSIGHT_ROLES = [
	"admin",
	"council_president",
	"system_admin",
	"clubs_coordinator",
];

const isSuperAdmin = (user) =>
	Boolean(
		user &&
			user.role !== "campus_admin" &&
			(user.role === "system_admin" ||
				user.role === "admin" ||
				user.isAdmin === true ||
				user.username === "dbu10101030")
	);

const isCampusAdmin = (user) =>
	Boolean(
		user &&
			user.role === "campus_admin" &&
			MANAGED_CAMPUSES.includes(normalizeCampus(user.managedCampus))
	);

const isGlobalClubOversight = (user) =>
	Boolean(
		user &&
			user.role !== "campus_admin" &&
			(user.isAdmin === true || ELEVATED_CLUB_OVERSIGHT_ROLES.includes(user.role))
	);

const isElevatedAdmin = (user) =>
	Boolean(
		user &&
			user.role !== "campus_admin" &&
			(user.isAdmin === true || ELEVATED_ADMIN_ROLES.includes(user.role))
	);

const checkIsClubAuthorized = (club, user) => {
	if (!user || !club) return false;
	const userIdStr = String(user._id || user.id || "");
	const getLeaderId = (leader) => (leader ? String(leader._id || leader) : "");

	const isLeader =
		getLeaderId(club.leadership?.president) === userIdStr ||
		getLeaderId(club.leadership?.vicePresident) === userIdStr ||
		getLeaderId(club.leadership?.secretary) === userIdStr ||
		getLeaderId(club.leadership?.treasurer) === userIdStr;

	if (isLeader || isGlobalClubOversight(user) || isAssignedClubManager(club, user)) {
		return true;
	}

	if (isCampusAdmin(user)) {
		return isCampusMatch(club.campus, user.managedCampus);
	}

	return false;
};

const isAssignedClubManager = (club, user) =>
	Boolean(
		club &&
			user &&
			["club_admin", "club_leader", "club_coordinator"].includes(user.role) &&
			String(user.clubId || "") === String(club._id)
	);

const adminOnly = (req, res, next) => {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			message: "Not authorized",
		});
	}

	if (isElevatedAdmin(req.user)) {
		return next();
	}

	return res.status(403).json({
		success: false,
		message: "Access denied. Higher privileges required.",
	});
};

const carouselAdminOnly = (req, res, next) => {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			message: "Not authorized",
		});
	}

	const userIdentifier = (req.user.studentId || req.user.username || "").toLowerCase().trim();
	const isClubUser =
		[
			"club_admin",
			"club_leader",
			"club_coordinator",
			"CLUB_ADMIN",
			"clubAdmin",
			"CLUB_REP",
			"club_rep",
		].includes(req.user.role) ||
		Boolean(req.user.clubId) ||
		Boolean(req.user.club) ||
		(req.user.role === "president" && userIdentifier !== "dbu10101020");
	const isUnionPresident = userIdentifier === "dbu10101020";

	if (!isClubUser && (isElevatedAdmin(req.user) || isUnionPresident)) {
		return next();
	}

	return res.status(403).json({
		success: false,
		message: "Access denied. Official homepage carousel management privileges required.",
	});
};

const clubAdminOnly = (req, res, next) => {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			message: "Not authorized",
		});
	}

	if (isGlobalClubOversight(req.user)) {
		req.campusScope = {};
		return next();
	}

	if (req.user.role === "campus_admin") {
		if (!isCampusAdmin(req.user)) {
			return res.status(403).json({
				success: false,
				message: "Campus Admin account does not have a valid assigned campus.",
			});
		}
		req.campusScope = buildCampusFilterQuery(req.user.managedCampus);
		return next();
	}

	if (isElevatedAdmin(req.user)) {
		req.campusScope = {};
		return next();
	}

	return res.status(403).json({
		success: false,
		message: "Access denied. Club administration privileges required.",
	});
};

const systemAdminOnly = (req, res, next) => {
	if (req.user && (req.user.isAdmin || req.user.role === 'admin' || req.user.role === 'system_admin') && req.user.username === 'dbu10101030') {
		next();
	} else {
		res.status(403).json({
			success: false,
			message: "Access denied. Only System Administrator with username 10101030 is permitted to perform this action.",
		});
	}
};

const superAdminOnly = (req, res, next) => {
	if (
		req.user &&
		req.user.role !== 'campus_admin' &&
		(req.user.role === 'system_admin' ||
			req.user.role === 'admin' ||
			req.user.isAdmin === true ||
			req.user.username === 'dbu10101030')
	) {
		return next();
	}
	return res.status(403).json({
		success: false,
		message: "Access denied. Super Admin privileges required.",
	});
};


// Specific role access
const authorize = (...roles) => {
	return (req, res, next) => {
		if (!req.user) {
			return res.status(401).json({
				success: false,
				message: "Not authorized",
			});
		}

		const isPrivileged = (req.user.role !== "campus_admin" && req.user.isAdmin === true) ||
			['admin', 'council_president', 'system_admin'].includes(req.user.role);

		if (!roles.includes(req.user.role) && !isPrivileged) {
			return res.status(403).json({
				success: false,
				message: `User role ${req.user.role} is not authorized to access this route`,
			});
		}

		next();
	};
};

const studentOnly = (req, res, next) => {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			message: "Not authorized",
		});
	}

	if (req.user.role !== "student" || req.user.isAdmin === true) {
		return res.status(403).json({
			success: false,
			message: "Only student accounts can submit club registrations.",
		});
	}

	return next();
};

// Optional authentication - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
	let token;

	if (
		req.headers.authorization &&
		req.headers.authorization.startsWith("Bearer")
	) {
		try {
			token = req.headers.authorization.split(" ")[1];

			const decoded = jwt.verify(token, process.env.JWT_SECRET);
			req.user = await User.findById(decoded.id).select("-password");
			if (req.user && (!req.user.isActive || req.user.isRestricted)) {
				req.user = null;
			}
		} catch (error) {
			// Token is invalid, continue without user for optional auth
			console.log('Optional auth token verification failed:', error.message);
		}
	}

	req.user = req.user || null;
	next();
};

// Club Leader access (for specific club or scoped campus_admin)
const clubLeader = async (req, res, next) => {
	try {
		if (!req.user) {
			return res.status(401).json({
				success: false,
				message: "Not authorized",
			});
		}

		if (isGlobalClubOversight(req.user)) {
			return next();
		}

		const Club = require("../models/Club");
		const club = await Club.findById(req.params.id);

		if (!club) {
			return res.status(404).json({
				success: false,
				message: "Club not found"
			});
		}

		if (checkIsClubAuthorized(club, req.user)) {
			return next();
		}

		if (req.user.role === "campus_admin") {
			return res.status(403).json({
				success: false,
				message: "Access denied. This club belongs to another campus."
			});
		}

		return res.status(403).json({
			success: false,
			message: "Access denied. Club leadership privileges required."
		});
	} catch (error) {
		console.error("Club leader check error:", error);
		res.status(500).json({
			success: false,
			message: "Server error checking permissions",
			error: error.message
		});
	}
};

// Dedicated RBAC Guard: Strictly Union President (dbu10101020), Super Admin (dbu10101030), or Electoral Committee
const isPresidentOrElectoralAdmin = async (req, res, next) => {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			message: "Authentication required.",
		});
	}

	// Dedicated Union President & SuperAdmin credentials
	const allowedUsernames = ['dbu10101020', 'dbu10101030'];
	const userIdentifier = (req.user.studentId || req.user.username || '').toLowerCase().trim();

	// Dedicated credentials check
	const isDedicatedOfficial = allowedUsernames.includes(userIdentifier);
	const isElectoralCommittee = req.user.role === 'electoral_admin' || req.user.role === 'asmerach_committee';
	const isUnionPresident =
		userIdentifier === 'dbu10101020' ||
		req.user.role === 'council_president' ||
		(req.user.role === 'president' && req.user.isAdmin === true);
	const isSystemAdmin = req.user.role === 'system_admin' || (req.user.isAdmin === true && userIdentifier === 'dbu10101030');

	// Non-admin users holding generic 'president' (historical club rep role) or club roles are excluded from Union President / Electoral routes
	const isGenericClubPresident = req.user.role === 'president' && req.user.isAdmin !== true && userIdentifier !== 'dbu10101020';
	const isClubUser =
		!isDedicatedOfficial && (
			isGenericClubPresident ||
			req.user.role === 'campus_admin' ||
			req.user.role === 'club_admin' ||
			req.user.role === 'clubs_coordinator' ||
			req.user.role === 'club_coordinator' ||
			req.user.role === 'club_leader' ||
			req.user.role === 'CLUB_ADMIN' ||
			req.user.role === 'clubAdmin' ||
			req.user.role === 'CLUB_REP' ||
			req.user.role === 'club_rep' ||
			Boolean(req.user.clubId) ||
			Boolean(req.user.club) ||
			userIdentifier === 'dbu10101040'
		);

	if (isClubUser || (!isDedicatedOfficial && !isUnionPresident && !isSystemAdmin && !isElectoralCommittee)) {
		return res.status(403).json({
			success: false,
			message: "ይህ ገጽ የተከለከለ ነው! የሥራ አስፈጻሚ እጩዎች ፕሮፖዛል የሚፈቀደው ለተማሪዎች ህብረት ፕሬዚዳንትና አስመራጭ ኮሚቴ ብቻ ነው።",
		});
	}

	// Double-check against Club models: ensure user is not a leader of any club (e.g., Food Engineering, Booking, etc.)
	if (!isDedicatedOfficial) {
		try {
			const Club = require('../models/Club');
			const isClubOfficial = await Club.exists({
				$or: [
					{ 'leadership.president': req.user._id },
					{ 'leadership.vicePresident': req.user._id },
					{ 'leadership.secretary': req.user._id },
					{ 'leadership.treasurer': req.user._id },
					{ 'members.user': req.user._id, 'members.role': { $in: ['president', 'vice_president', 'officer', 'secretary', 'treasurer'] } }
				]
			});
			if (isClubOfficial) {
				return res.status(403).json({
					success: false,
					message: "ይህ ገጽ የተከለከለ ነው! የሥራ አስፈጻሚ እጩዎች ፕሮፖዛል የሚፈቀደው ለተማሪዎች ህብረት ፕሬዚዳንትና አስመራጭ ኮሚቴ ብቻ ነው።",
				});
			}
		} catch (dbErr) {
			// Ignore DB lookup error and proceed if memory check passed
		}
	}

	next();
};

const presidentOnly = isPresidentOrElectoralAdmin;
const committeeOrPresidentOnly = isPresidentOrElectoralAdmin;

// Club Post Authorization: requires club leader or global admin
const clubPostAuthorize = async (req, res, next) => {
	try {
		if (!req.user) {
			return res.status(401).json({
				success: false,
				message: "Authentication required",
			});
		}

		// Global club oversight admins can manage any club's posts
		if (isGlobalClubOversight(req.user)) {
			req.isClubLeader = true;
			return next();
		}

		const Club = require("../models/Club");
		const club = await Club.findById(req.params.clubId);

		if (!club) {
			return res.status(404).json({
				success: false,
				message: "Club not found"
			});
		}

		// Check if user is a club leader
		if (checkIsClubAuthorized(club, req.user)) {
			req.isClubLeader = true;
			return next();
		}

		// Log attempt to touch another club's posts
		console.warn(`Unauthorized club post access attempt: User ${req.user._id} (${req.user.username}) attempted to modify posts for club ${req.params.clubId}`);

		return res.status(403).json({
			success: false,
			message: "Access denied. Club leadership privileges required.",
		});
	} catch (error) {
		console.error("Club post authorization check error:", error);
		res.status(500).json({
			success: false,
			message: "Server error checking permissions",
			error: error.message
		});
	}
};

module.exports = {
	protect,
	adminOnly,
	carouselAdminOnly,
	clubAdminOnly,
	presidentOnly,
	isPresidentOrElectoralAdmin,
	committeeOrPresidentOnly,
	systemAdminOnly,
	superAdminOnly,
	authorize,
	studentOnly,
	optionalAuth,
	clubLeader,
	clubPostAuthorize,
	isElevatedAdmin,
	isSuperAdmin,
	isCampusAdmin,
	isGlobalClubOversight,
	checkIsClubAuthorized,
	isAssignedClubManager,
	MANAGED_CAMPUSES,
	normalizeCampus,
	getCampusAliases,
	isCampusMatch,
	buildCampusFilterQuery,
	ELEVATED_ADMIN_ROLES,
	ELEVATED_CLUB_OVERSIGHT_ROLES
};
