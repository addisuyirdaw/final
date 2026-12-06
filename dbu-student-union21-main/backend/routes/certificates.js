/** @format */
const express = require('express');
const mongoose = require('mongoose');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const Club = require('../models/Club');
const { resolveCurrentCertificateSignatories } = require('../services/certificateSignatories');
const {
  protect,
  adminOnly,
  checkIsClubAuthorized,
  isAssignedClubManager,
} = require('../middleware/auth');

const router = express.Router();

const OFFICIAL_CERT_ISSUER_ROLES = [
  'admin',
  'system_admin',
  'clubs_coordinator',
  'council_president',
  'council_secretary',
  'academic_affairs',
];

const LEADERSHIP_CERT_ROLES = [
  'club representative',
  'president',
  'vice president',
  'vice_president',
  'secretary',
  'treasurer',
  'officer',
];

const hasAmharicOnlyText = (value) => {
  const text = String(value || '');
  return /[\u1200-\u137F]/.test(text) && !/[A-Za-z]/.test(text);
};

async function verifyCertificateIssuanceAuthority({ requester, targetUser, club, requestedRole }) {
  const requesterId = String(requester._id || requester.id || '');
  const targetId = String(targetUser._id);

  const isPrivilegedOfficial =
    requester.isAdmin === true || OFFICIAL_CERT_ISSUER_ROLES.includes(requester.role);

  const clubLeadershipIds = [
    club.leadership?.president,
    club.leadership?.vicePresident,
    club.leadership?.secretary,
    club.leadership?.treasurer,
  ]
    .filter(Boolean)
    .map(String);

  const isTargetClubLeader = clubLeadershipIds.includes(targetId);
  const isSelfRequest = requesterId === targetId;
  const isRequesterClubManager =
    checkIsClubAuthorized(club, requester) || isAssignedClubManager(club, requester);

  if (!isPrivilegedOfficial && !isRequesterClubManager && !isSelfRequest) {
    return {
      authorized: false,
      status: 403,
      message: 'Access denied. You are not authorized to issue certificates for another student.',
    };
  }

  const approvedMember = (club.members || []).find(
    (m) => m.user && String(m.user) === targetId && m.status === 'approved'
  );

  if (!isPrivilegedOfficial) {
    if (!isTargetClubLeader && !approvedMember) {
      return {
        authorized: false,
        status: 403,
        message: 'Access denied. Student is not an approved member or leader of this club.',
      };
    }

    if (!isTargetClubLeader) {
      const normalizedRequestedRole = String(requestedRole || '').trim().toLowerCase();
      if (LEADERSHIP_CERT_ROLES.includes(normalizedRequestedRole)) {
        return {
          authorized: false,
          status: 403,
          message: 'Access denied. Only verified club leaders or administrators may hold leadership role certificates.',
        };
      }
    }
  }

  return { authorized: true };
}

// ────────────────────────────────────────────────────────────────────────────
// POST /api/certificates/issue
// Submit a certificate request or retrieve the existing request/released certificate
// Auth: Verified privileged official, verified club leader for their club, or eligible self-claiming member
// ────────────────────────────────────────────────────────────────────────────
router.post('/issue', protect, async (req, res) => {
  try {
    const {
      studentId,
      clubId,
      role,
      roleAm,
      clubNameAm,
      joinedAt,
      startDateGC,
      endDateGC,
      startDateEC,
      endDateEC,
    } = req.body;

    if (!studentId || !clubId || !role) {
      return res.status(400).json({ success: false, message: 'studentId, clubId, and role are required' });
    }

    if (!mongoose.Types.ObjectId.isValid(studentId) || !mongoose.Types.ObjectId.isValid(clubId)) {
      return res.status(400).json({ success: false, message: 'Invalid studentId or clubId' });
    }

    const [targetUser, club] = await Promise.all([
      User.findById(studentId).select('name nameAm username department year profileImage isActive'),
      Club.findById(clubId),
    ]);

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target student record not found' });
    }
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    const authCheck = await verifyCertificateIssuanceAuthority({
      requester: req.user,
      targetUser,
      club,
      requestedRole: role,
    });

    if (!authCheck.authorized) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }

    const canonicalStudentId = String(targetUser._id);
    const canonicalClubId = String(club._id);
    const canonicalStudentName = targetUser.name;
    const canonicalClubName = club.name;

    // ── Idempotency: return existing VALID certificate for same student+club+role ──
    const existing = await Certificate.findOne({
      studentId: canonicalStudentId,
      clubId: canonicalClubId,
      role: String(role).trim(),
      status: 'VALID',
    });

    if (existing) {
      return res.status(200).json({
        success: true,
        isExisting: true,
        certificate: {
          certificateNumber: existing.certificateNumber,
          verificationCode: existing.verificationCode,
          status: existing.status,
          issueDate: existing.issueDate,
          studentName: canonicalStudentName,
          clubName: existing.clubName,
          role: existing.role,
          startDateGC: existing.startDateGC,
          endDateGC: existing.endDateGC,
          startDateEC: existing.startDateEC,
          endDateEC: existing.endDateEC,
          signatories: existing.signatories,
        },
      });
    }

    const pending = await Certificate.findOne({
      studentId: canonicalStudentId,
      clubId: canonicalClubId,
      role: String(role).trim(),
      status: 'PENDING',
    }).sort({ createdAt: -1 });
    if (pending) {
      return res.status(200).json({
        success: true,
        isPending: true,
        message: 'Your certificate request is awaiting administrator review and has not been released.',
        certificate: {
          _id: pending._id,
          status: pending.status,
          studentName: pending.studentName,
          clubName: pending.clubName,
          role: pending.role,
          createdAt: pending.createdAt,
        },
      });
    }

    if (club.certificateDownloadEnabled === false) {
      return res.status(403).json({
        success: false,
        message: 'Certificate issuance is currently paused for this club.',
      });
    }

    const signatoryResolution = await resolveCurrentCertificateSignatories();
    if (!signatoryResolution.signatories) {
      return res.status(409).json({
        success: false,
        message: 'Certificate issuance is blocked because official signatory records are incomplete or ambiguous.',
        missing: signatoryResolution.missing,
      });
    }

    const normalizedRole = String(role).trim().toLowerCase();
    const resolvedRoleAm = String(
      roleAm ||
      ({
        'active member': 'ንቁ አባል',
        'club representative': 'የክለብ ተወካይ',
      }[normalizedRole] || '')
    ).trim();
    const resolvedClubNameAm = String(clubNameAm || club.nameAm || '').trim();
    if (
      !hasAmharicOnlyText(targetUser.nameAm) ||
      !hasAmharicOnlyText(resolvedClubNameAm) ||
      !hasAmharicOnlyText(resolvedRoleAm)
    ) {
      return res.status(409).json({
        success: false,
        message: "A certificate request requires the student's registered Amharic name and the club's and role's official Amharic names.",
      });
    }

    // ── Generate unique identifiers ──
    const certificateNumber = await Certificate.generateCertificateNumber();
    const verificationCode = Certificate.generateVerificationCode();
    const issueDate = new Date();

    // ── Compute server-side HMAC hash (secret never leaves the backend) ──
    const verificationHash = Certificate.computeHash(
      certificateNumber,
      canonicalStudentId,
      canonicalClubId,
      String(role).trim(),
      issueDate
    );
    const signatoriesHash = Certificate.computeSignatoriesHash(signatoryResolution.signatories);

    const cert = await Certificate.create({
      certificateNumber,
      verificationCode,
      studentId: canonicalStudentId,
      studentName: canonicalStudentName,
      studentNameAm: targetUser.nameAm,
      studentUsername: targetUser.username,
      studentDepartment: targetUser.department,
      studentYear: targetUser.year,
      profileImage: targetUser.profileImage,
      clubId: canonicalClubId,
      clubName: canonicalClubName,
      clubNameAm: resolvedClubNameAm,
      role: String(role).trim(),
      roleAm: resolvedRoleAm,
      issueDate,
      joinedAt: joinedAt ? new Date(joinedAt) : undefined,
      startDateGC,
      endDateGC,
      startDateEC,
      endDateEC,
      signatories: signatoryResolution.signatories,
      signatoriesHash,
      requestedBy: req.user._id?.toString() || req.user.id?.toString(),
      requestedByName: req.user.name,
      verificationHash,
      status: 'PENDING',
    });

    return res.status(202).json({
      success: true,
      isPending: true,
      message: 'Your certificate request is awaiting administrator review and has not been released.',
      certificate: {
        _id: cert._id,
        status: cert.status,
        studentName: cert.studentName,
        clubName: cert.clubName,
        role: cert.role,
        createdAt: cert.createdAt,
      },
    });
  } catch (err) {
    console.error('Certificate issue error:', err);
    return res.status(500).json({ success: false, message: 'Failed to issue certificate', error: err.message });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/certificates/verify/ping
// Lightweight health warm-up ping used by VerifyPage before lookup
// ────────────────────────────────────────────────────────────────────────────
router.get('/verify/ping', (_req, res) => {
  return res.status(200).json({ success: true, ok: true });
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/certificates/verify/:certNumber
// Public endpoint — scanned via QR or entered manually
// Returns enough info to display the verification page; NO secret fields
// ────────────────────────────────────────────────────────────────────────────
router.get('/verify/:certNumber', async (req, res) => {
  try {
    const { certNumber } = req.params;
    console.log('🔍 Public verification request received for certNumber:', certNumber);

    const cert = await Certificate.findOne({
      certificateNumber: certNumber.trim().toUpperCase(),
    }).select('+signatoriesHash');

    if (!cert) {
      return res.status(404).json({
        success: false,
        found: false,
        message: 'Certificate not found. This certificate number does not exist in the DBU Student Union registry.',
      });
    }

    if (cert.status === 'PENDING') {
      return res.status(404).json({
        success: false,
        found: false,
        status: 'PENDING',
        message: 'This certificate has not been released by the administrator.',
      });
    }

    // Verify HMAC integrity (detect any DB-level tampering)
    const isIntact = cert.verifyIntegrity();

    if (!isIntact) {
      return res.status(200).json({
        success: true,
        found: true,
        tampered: true,
        status: 'INVALID',
        message: 'Certificate data integrity check failed. This record may have been tampered with.',
        certificate: {
          certificateNumber: cert.certificateNumber,
          status: 'INVALID',
        },
      });
    }

    // Fetch fresh profile image from User record if available
    let profileImage = cert.profileImage;
    try {
      const user = await User.findById(cert.studentId).select('profileImage studentId');
      if (user?.profileImage) profileImage = user.profileImage;
    } catch { /* non-fatal */ }

    return res.status(200).json({
      success: true,
      found: true,
      tampered: false,
      status: cert.status,
      certificate: {
        certificateNumber: cert.certificateNumber,
        verificationCode: cert.verificationCode,
        studentName: cert.studentName,
        studentUsername: cert.studentUsername,
        studentDepartment: cert.studentDepartment,
        studentYear: cert.studentYear,
        profileImage,
        clubName: cert.clubName,
        role: cert.role,
        issueDate: cert.issueDate,
        startDateGC: cert.startDateGC,
        endDateGC: cert.endDateGC,
        signatories: cert.signatories,
        issuedByName: cert.issuedByName,
        status: cert.status,
        revokeReason: cert.status === 'REVOKED' ? cert.revokeReason : undefined,
        revokedAt: cert.status === 'REVOKED' ? cert.revokedAt : undefined,
        createdAt: cert.createdAt,
      },
    });
  } catch (err) {
    console.error('Certificate verify error:', err);
    return res.status(500).json({ success: false, message: 'Verification failed', error: err.message });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/certificates
// Admin: list all certificates, filterable
// ────────────────────────────────────────────────────────────────────────────
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const { search, status, page = 1, limit = 30 } = req.query;
    const query = {};

    if (status) query.status = status;
    if (search) {
      query.$or = [
        { certificateNumber: { $regex: search, $options: 'i' } },
        { studentName: { $regex: search, $options: 'i' } },
        { studentUsername: { $regex: search, $options: 'i' } },
        { clubName: { $regex: search, $options: 'i' } },
        { verificationCode: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [certs, total] = await Promise.all([
      Certificate.find(query)
        .select('-verificationHash -signatoriesHash')   // never expose integrity hashes
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Certificate.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      certificates: certs,
    });
  } catch (err) {
    console.error('Certificate list error:', err);
    return res.status(500).json({ success: false, message: 'Failed to list certificates' });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/certificates/student/:studentId
// Get all certificates for a specific student (auth required, own or admin)
// ────────────────────────────────────────────────────────────────────────────
router.get('/student/:studentId', protect, async (req, res) => {
  try {
    const { studentId } = req.params;
    const requesterId = req.user._id?.toString() || req.user.id?.toString();

    // Only the student themselves or an authorized official can view
    const isOfficial =
      req.user.isAdmin === true || OFFICIAL_CERT_ISSUER_ROLES.includes(req.user.role);
    if (studentId !== requesterId && !isOfficial) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const certs = await Certificate.find({ studentId })
      .select('-verificationHash -signatoriesHash')
      .sort({ createdAt: -1 });

    const certificates = certs.map((certificate) => {
      if (certificate.status !== 'PENDING') return certificate;
      const pending = certificate.toObject();
      delete pending.certificateNumber;
      delete pending.verificationCode;
      delete pending.issueDate;
      delete pending.signatories;
      return pending;
    });

    return res.status(200).json({ success: true, certificates });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch student certificates' });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// GET /api/certificates/club/:clubId
// List certificate records for a club's authorized manager
// ────────────────────────────────────────────────────────────────────────────
router.get('/club/:clubId', protect, async (req, res) => {
  try {
    const { clubId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(clubId)) {
      return res.status(400).json({ success: false, message: 'Invalid club ID' });
    }

    const club = await Club.findById(clubId).select('_id campus leadership');
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    const isOfficial =
      req.user.isAdmin === true || OFFICIAL_CERT_ISSUER_ROLES.includes(req.user.role);
    const isAuthorizedManager =
      checkIsClubAuthorized(club, req.user) || isAssignedClubManager(club, req.user);
    if (!isOfficial && !isAuthorizedManager) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const certificates = await Certificate.find({ clubId: String(club._id) })
      .select(
        'certificateNumber studentId studentName studentUsername clubId clubName role issueDate status revokeReason revokedAt createdAt'
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, certificates });
  } catch (err) {
    console.error('Club certificate lookup error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch club certificates' });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// POST /api/certificates/revoke
// Admin: revoke a certificate
// ────────────────────────────────────────────────────────────────────────────
router.post('/revoke', protect, adminOnly, async (req, res) => {
  try {
    const { certificateNumber, reason } = req.body;
    if (!certificateNumber) {
      return res.status(400).json({ success: false, message: 'certificateNumber is required' });
    }

    const cert = await Certificate.findOneAndUpdate(
      { certificateNumber, status: 'VALID' },
      {
        status: 'REVOKED',
        revokeReason: reason || 'Revoked by administrator',
        revokedAt: new Date(),
        revokedBy: req.user._id?.toString() || req.user.id?.toString(),
      },
      { new: true }
    );

    if (!cert) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    return res.status(200).json({ success: true, message: 'Certificate revoked', certificate: { certificateNumber: cert.certificateNumber, status: cert.status } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to revoke certificate' });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// POST /api/certificates/release
// Admin: release a reviewed pending certificate to its member
// ────────────────────────────────────────────────────────────────────────────
router.post('/release', protect, adminOnly, async (req, res) => {
  try {
    const { certificateNumber } = req.body;
    if (!certificateNumber) {
      return res.status(400).json({ success: false, message: 'certificateNumber is required' });
    }

    const cert = await Certificate.findOne({
      certificateNumber,
      status: 'PENDING',
    }).select('+verificationHash +signatoriesHash');

    if (!cert) {
      return res.status(404).json({ success: false, message: 'Pending certificate request not found' });
    }
    if (!cert.verifyIntegrity()) {
      return res.status(409).json({ success: false, message: 'Certificate integrity validation failed; it cannot be released.' });
    }
    const signers = [cert.signatories?.president, cert.signatories?.studentDean];
    if (
      signers.some((signer) => !signer) ||
      !hasAmharicOnlyText(cert.studentNameAm) ||
      !hasAmharicOnlyText(cert.clubNameAm) ||
      !hasAmharicOnlyText(cert.roleAm) ||
      signers.some((signer) =>
        !signer.name ||
        !hasAmharicOnlyText(signer.nameAm) ||
        !signer.title ||
        !hasAmharicOnlyText(signer.titleAm) ||
        !signer.signatureUrl
      )
    ) {
      return res.status(409).json({
        success: false,
        message: 'Student, club, role, and official signatory bilingual details and signatures must be complete before release.',
      });
    }

    cert.status = 'VALID';
    cert.issuedBy = req.user._id?.toString() || req.user.id?.toString();
    cert.issuedByName = req.user.name;
    cert.releasedAt = new Date();
    await cert.save();

    return res.status(200).json({
      success: true,
      message: 'Certificate released to the member.',
      certificate: {
        certificateNumber: cert.certificateNumber,
        status: cert.status,
        releasedAt: cert.releasedAt,
      },
    });
  } catch (err) {
    console.error('Certificate release error:', err);
    return res.status(500).json({ success: false, message: 'Failed to release certificate' });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// POST /api/certificates/reactivate
// Admin: reactivate a revoked certificate
// ────────────────────────────────────────────────────────────────────────────
router.post('/reactivate', protect, adminOnly, async (req, res) => {
  try {
    const { certificateNumber } = req.body;
    if (!certificateNumber) {
      return res.status(400).json({ success: false, message: 'certificateNumber is required' });
    }

    const cert = await Certificate.findOneAndUpdate(
      { certificateNumber, status: 'REVOKED' },
      {
        status: 'VALID',
        $unset: { revokeReason: 1, revokedAt: 1, revokedBy: 1 },
      },
      { new: true }
    );

    if (!cert) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    return res.status(200).json({ success: true, message: 'Certificate reactivated', certificate: { certificateNumber: cert.certificateNumber, status: cert.status } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to reactivate certificate' });
  }
});

module.exports = router;
