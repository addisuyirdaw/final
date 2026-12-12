/** @format */

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Institution = require("../models/Institution");
const { runWithTenantContext } = require("../utils/tenantContext");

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

			// Resolve the token subject without trusting any tenant value from the request.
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
			if (req.user.isRestricted && req.originalUrl !== '/api/auth/me') {
				const reason = req.user.restrictionReason || "Violation of community guidelines";
				return res.status(403).json({
					success: false,
					message: `Your account is restricted. Reason: ${reason}`,
					isRestricted: true,
					reason: reason
				});
			}

			let institution = null;
			if (req.user.institutionId) {
				institution = await Institution.findOne({
					_id: req.user.institutionId,
					isActive: true,
				});
			} else if (req.user.platformAdmin === true && req.user.role === "platform_admin") {
				institution = null;
			} else {
				// Existing DBU accounts remain within DBU until reviewed ownership migration.
				institution = await Institution.findOne({ code: "DBU", isActive: true });
				if (institution) req.user.institutionId = institution._id;
			}

			if (!institution && !(req.user.platformAdmin === true && req.user.role === "platform_admin")) {
				return res.status(403).json({
					success: false,
					message: "Account is not assigned to an active institution",
				});
			}

			req.institution = institution;
			runWithTenantContext(
				{
					institutionId: institution?._id || null,
					platformAdmin: req.user.platformAdmin === true && req.user.role === "platform_admin",
					legacyFallback:
						institution?.code === "DBU" &&
						process.env.TENANT_OWNERSHIP_BACKFILL_COMPLETE !== "true",
					userId: req.user._id,
				},
				next
			);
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
	"platform_admin",
	"institution_admin",
];

const ELEVATED_CLUB_OVERSIGHT_ROLES = [
	"admin",
	"council_president",
	"system_admin",
	"clubs_coordinator",
	"institution_admin",
];

const isSuperAdmin = (user) => {
	if (!user) return false;
	if (user.platformAdmin === true && user.role === "platform_admin") return true;
	return user.role !== "campus_admin" &&
		(user.isAdmin === true ||
			["admin", "system_admin", "institution_admin", "council_president"].includes(user.role));
};

const isCampusAdmin = (user) =>
	Boolean(
		user &&
			user.role === "campus_admin" &&
			MANAGED_CAMPUSES.includes(normalizeCampus(user.managedCampus))
	);

const isGlobalClubOversight = (user) => {
	if (!user) return false;
	if (user.platformAdmin === true && user.role === "platform_admin") return true;
	return user.role !== "campus_admin" &&
		(user.isAdmin === true || ELEVATED_CLUB_OVERSIGHT_ROLES.includes(user.role));
};

const isElevatedAdmin = (user) => {
	if (!user) return false;
	if (user.platformAdmin === true && user.role === "platform_admin") return true;
	return user.role !== "campus_admin" &&
		(user.isAdmin === true || ELEVATED_ADMIN_ROLES.includes(user.role));
};

const checkIsClubAuthorized = (club, user) => {
	if (!user || !club) return false;
	const userIdStr = String(user._id || user.id || "");
	const getLeaderId = (leader) => (leader ? String(leader._id || leader) : "");

	const isLeader =
		getLeaderId(club.leadership?.president) === userIdStr ||
		getLeaderId(club.leadership?.vicePresident) === userIdStr ||
		getLeaderId(club.leadership?.secretary) === userIdStr ||
		getLeaderId(club.leadership?.treasurer) === userIdStr;

	if (isLeader || isGlobalClubOversight(user)) {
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
	if (
		req.user &&
		(req.user.role === 'system_admin' ||
			(req.institution?.code === 'DBU' && req.user.username === 'dbu10101030') ||
			(req.user.platformAdmin === true && req.user.role === 'platform_admin'))
	) return next();
	return res.status(403).json({
		success: false,
		message: "Access denied. Institution or platform administrator privileges required.",
	});
};

const superAdminOnly = (req, res, next) => {
	if (isSuperAdmin(req.user)) {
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

		const isPrivileged =
			(req.user.platformAdmin === true && req.user.role === 'platform_admin') ||
			(req.user.role !== "campus_admin" && req.user.isAdmin === true) ||
			['admin', 'council_president', 'system_admin', 'institution_admin'].includes(req.user.role);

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
	if (!req.user) return next();

	try {
		const isPlatformAdmin =
	req.user.platformAdmin === true && req.user.role === "platform_admin";
		const institution = req.user.institutionId
	? await Institution.findOne({ _id: req.user.institutionId, isActive: true })
	: isPlatformAdmin
		? null
		: await Institution.findOne({ code: "DBU", isActive: true });

		if (!institution && !isPlatformAdmin) {
	req.user = null;
	return next();
		}

		if (institution && !req.user.institutionId) req.user.institutionId = institution._id;
		req.institution = institution;
		return runWithTenantContext(
	{
		institutionId: institution?._id || null,
		platformAdmin: isPlatformAdmin,
		legacyFallback:
			institution?.code === "DBU" &&
			process.env.TENANT_OWNERSHIP_BACKFILL_COMPLETE !== "true",
		userId: req.user._id,
	},
	next
		);
	} catch (error) {
		console.error("Optional auth tenant resolution error:", error);
		return res.status(503).json({
	success: false,
	message: "Unable to verify the account institution",
		});
	}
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

module.exports = {
	protect,
	adminOnly,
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
