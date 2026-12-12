/** @format */
const express = require('express');
const mongoose = require('mongoose');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const Club = require('../models/Club');
const {
  buildCertificatePresentation,
  certificateToPresentation,
  containsAmharic,
  evaluateCertificateEligibility,
  resolveCertificateSignatories,
} = require('../utils/certificateService');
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

const getCertificateIntegrityData = (certificate, overrides = {}) => ({
  studentName: certificate.studentName,
  studentNameAm: certificate.studentNameAm,
  clubName: certificate.clubName,
  clubNameAm: certificate.clubNameAm,
  roleAm: certificate.roleAm,
  startDateGC: certificate.startDateGC,
  endDateGC: certificate.endDateGC,
  startDateEC: certificate.startDateEC,
  endDateEC: certificate.endDateEC,
  joinedAt: certificate.joinedAt,
  signatories: certificate.signatories?.toObject
    ? certificate.signatories.toObject()
    : certificate.signatories,
  verificationCode: certificate.verificationCode,
  status: overrides.status ?? certificate.status,
  revokeReason: overrides.revokeReason !== undefined
    ? overrides.revokeReason
    : certificate.revokeReason,
  revokedAt: overrides.revokedAt !== undefined ? overrides.revokedAt : certificate.revokedAt,
  revokedBy: overrides.revokedBy !== undefined ? overrides.revokedBy : certificate.revokedBy,
  issuedBy: certificate.issuedBy,
  issuedByName: certificate.issuedByName,
  studentUsername: certificate.studentUsername,
  studentDepartment: certificate.studentDepartment,
  studentYear: certificate.studentYear,
  statusHistory: overrides.statusHistory ?? certificate.statusHistory,
});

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

  const approvedMember = (club.members || []).some(
    (member) => member.user && String(member.user) === targetId && member.status === 'approved'
  );
  if (!isPrivilegedOfficial && !isTargetClubLeader && !approvedMember) {
    return {
      authorized: false,
      status: 403,
      message: 'Access denied. Student is not an approved member or leader of this club.',
    };
  }

  const isTargetClubPresident =
    String(club.leadership?.president || '') === targetId;
  const expectedRole = isTargetClubPresident ? 'Club Representative' : 'Active Member';
  if (String(requestedRole || '').trim() !== expectedRole) {
    return {
      authorized: false,
      status: 403,
      message: `The certificate role must match the verified club role: ${expectedRole}.`,
    };
  }

  return { authorized: true, isRepresentative: isTargetClubPresident };
}

// ────────────────────────────────────────────────────────────────────────────
// POST /api/certificates/preview
// Return the exact bilingual data used for issuance without allocating or writing a certificate.
// ────────────────────────────────────────────────────────────────────────────
router.post('/preview', protect, async (req, res) => {
  try {
    const { studentId, clubId } = req.body;
    if (!mongoose.Types.ObjectId.isValid(studentId) || !mongoose.Types.ObjectId.isValid(clubId)) {
      return res.status(400).json({ success: false, message: 'Valid studentId and clubId are required.' });
    }

    const [student, club] = await Promise.all([
      User.findById(studentId).select('name nameAm username department year profileImage isActive'),
      Club.findById(clubId),
    ]);
    if (!student || !club) {
      return res.status(404).json({ success: false, message: !student ? 'Student not found.' : 'Club not found.' });
    }

    const role = String(club.leadership?.president || '') === String(student._id)
      ? 'Club Representative'
      : 'Active Member';
    const authCheck = await verifyCertificateIssuanceAuthority({
      requester: req.user,
      targetUser: student,
      club,
      requestedRole: role,
    });
    if (!authCheck.authorized) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }
    const eligibility = await evaluateCertificateEligibility(club, student._id);
    if (!eligibility.eligible) {
      return res.status(422).json({
        success: false,
        eligible: false,
        missingRequirements: eligibility.missingRequirements,
        message: eligibility.message || 'This student is not currently eligible.',
      });
    }

    const missingDetails = [];
    if (!containsAmharic(student.nameAm)) missingDetails.push('Student official Amharic name is missing from the student profile.');
    if (!containsAmharic(club.nameAm)) missingDetails.push('Official Amharic club name is not configured.');
    if (!eligibility.member?.joinedAt && !eligibility.member?.createdAt) {
      missingDetails.push('Verified club membership start date is unavailable.');
    }
    const { signatories, errors: signatoryErrors } = await resolveCertificateSignatories();
    missingDetails.push(...signatoryErrors);
    if (missingDetails.length) {
      return res.status(422).json({
        success: false,
        eligible: true,
        missingRequirements: missingDetails,
        message: 'Certificate preview is unavailable until the required official information is configured.',
      });
    }

    const data = buildCertificatePresentation({
      student,
      club,
      eligibility,
      signatories,
    });
    return res.status(200).json({ success: true, eligible: true, data });
  } catch (err) {
    console.error('Certificate preview error:', err);
    return res.status(500).json({ success: false, message: 'Failed to prepare certificate preview.' });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// POST /api/certificates/issue
// Issue (or retrieve existing) certificate for an eligible student + club + role
// Auth: Verified privileged official, verified club leader for their club, or eligible self-claiming member
// ────────────────────────────────────────────────────────────────────────────
router.post('/issue', protect, async (req, res) => {
  try {
    const { studentId, clubId, role } = req.body;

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
          studentName: existing.studentName,
          studentNameAm: existing.studentNameAm || '',
          clubName: existing.clubName,
          clubNameAm: existing.clubNameAm || '',
          role: existing.role,
          roleAm: existing.roleAm || '',
          signatories: existing.signatories || {},
          startDateGC: existing.startDateGC,
          endDateGC: existing.endDateGC,
          startDateEC: existing.startDateEC,
          endDateEC: existing.endDateEC,
        },
        presentation: certificateToPresentation(existing),
      });
    }

    if (club.certificateDownloadEnabled === false) {
      return res.status(403).json({
        success: false,
        message: 'Certificate issuance is currently paused for this club.',
      });
    }

    const eligibility = await evaluateCertificateEligibility(club, targetUser._id);
    if (!eligibility.eligible) {
      return res.status(422).json({
        success: false,
        eligible: false,
        missingRequirements: eligibility.missingRequirements,
        message: eligibility.message || 'This student is not currently eligible.',
      });
    }

    if (!containsAmharic(targetUser.nameAm)) {
      return res.status(422).json({
        success: false,
        missingRequirements: ['Student official Amharic name is missing from the student profile.'],
        message: 'Certificate issuance requires the student’s official Amharic name.',
      });
    }
    if (!containsAmharic(club.nameAm)) {
      return res.status(422).json({
        success: false,
        missingRequirements: ['Official Amharic club name is not configured.'],
        message: 'Certificate issuance requires the club’s official Amharic name.',
      });
    }
    if (!eligibility.member?.joinedAt && !eligibility.member?.createdAt) {
      return res.status(422).json({
        success: false,
        missingRequirements: ['Verified club membership start date is unavailable.'],
        message: 'Certificate issuance requires a verified membership start date.',
      });
    }

    const { signatories, errors: signatoryErrors } = await resolveCertificateSignatories();
    if (signatoryErrors.length) {
      return res.status(422).json({
        success: false,
        missingRequirements: signatoryErrors,
        message: 'Both official certificate signatories must be configured before issuance.',
      });
    }

    // ── Generate unique identifiers ──
    const certificateNumber = await Certificate.generateCertificateNumber();
    const verificationCode = Certificate.generateVerificationCode();
    const issueDate = new Date();
    const joinedAt = eligibility.member.joinedAt || eligibility.member.createdAt;
    const presentation = buildCertificatePresentation({
      student: targetUser,
      club,
      eligibility,
      signatories,
      issueDate,
    });

    // ── Compute server-side HMAC hash (secret never leaves the backend) ──
    const issuedBy = req.user._id?.toString() || req.user.id?.toString();
    const statusHistory = [{
      fromStatus: null,
      toStatus: 'VALID',
      changedBy: issuedBy,
      changedAt: issueDate,
    }];
    const certificateSnapshot = {
      studentName: canonicalStudentName,
      studentNameAm: targetUser.nameAm,
      clubName: canonicalClubName,
      clubNameAm: club.nameAm,
      roleAm: presentation.student_role_am,
      startDateGC: presentation.start_date_gc,
      endDateGC: presentation.end_date_gc,
      startDateEC: presentation.start_date_ec,
      endDateEC: presentation.end_date_ec,
      joinedAt,
      signatories,
      verificationCode,
      status: 'VALID',
      issuedBy,
      issuedByName: req.user.name,
      studentUsername: targetUser.username,
      studentDepartment: targetUser.department,
      studentYear: targetUser.year,
      statusHistory,
    };
    const verificationHash = Certificate.computeHash(
      certificateNumber,
      canonicalStudentId,
      canonicalClubId,
      String(role).trim(),
      issueDate,
      certificateSnapshot,
      3
    );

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
      clubNameAm: club.nameAm,
      role: String(role).trim(),
      roleAm: presentation.student_role_am,
      signatories,
      issueDate,
      joinedAt,
      startDateGC: presentation.start_date_gc,
      endDateGC: presentation.end_date_gc,
      startDateEC: presentation.start_date_ec,
      endDateEC: presentation.end_date_ec,
      issuedBy,
      issuedByName: req.user.name,
      status: 'VALID',
      statusHistory,
      verificationHash,
      integrityVersion: 3,
    });

    return res.status(201).json({
      success: true,
      isExisting: false,
      certificate: {
        certificateNumber: cert.certificateNumber,
        verificationCode: cert.verificationCode,
        status: cert.status,
        issueDate: cert.issueDate,
        studentName: cert.studentName,
        studentNameAm: cert.studentNameAm,
        clubName: cert.clubName,
        clubNameAm: cert.clubNameAm,
        role: cert.role,
        roleAm: cert.roleAm,
        signatories: cert.signatories,
        startDateGC: cert.startDateGC,
        endDateGC: cert.endDateGC,
        startDateEC: cert.startDateEC,
        endDateEC: cert.endDateEC,
      },
      presentation: certificateToPresentation(cert),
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
    });

    if (!cert) {
      return res.status(404).json({
        success: false,
        found: false,
        message: 'Certificate not found. This certificate number does not exist in the DBU Student Union registry.',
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

    return res.status(200).json({
      success: true,
      found: true,
      tampered: false,
      status: cert.status,
      certificate: {
        certificateNumber: cert.certificateNumber,
        verificationCode: cert.verificationCode,
        studentName: cert.studentName,
        studentNameAm: cert.studentNameAm,
        clubName: cert.clubName,
        clubNameAm: cert.clubNameAm,
        role: cert.role,
        roleAm: cert.roleAm,
        signatories: cert.signatories,
        issueDate: cert.issueDate,
        startDateGC: cert.startDateGC,
        endDateGC: cert.endDateGC,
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
        .select('-verificationHash')   // never expose the hash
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
      .select('-verificationHash')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      certificates: certs.map((certificate) => ({
        ...certificate.toObject(),
        presentation: certificateToPresentation(certificate),
      })),
    });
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

    const cert = await Certificate.findOne({ certificateNumber });
    if (!cert) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }
    if (cert.status !== 'VALID') {
      return res.status(409).json({ success: false, message: 'Only valid certificates can be revoked' });
    }

    const revokedAt = new Date();
    const revokedBy = req.user._id?.toString() || req.user.id?.toString();
    const revokeReason = reason || 'Revoked by administrator';
    const statusHistory = [
      ...(cert.statusHistory || []),
      { fromStatus: cert.status, toStatus: 'REVOKED', changedBy: revokedBy, changedAt: revokedAt },
    ];
    const verificationHash = Certificate.computeHash(
      cert.certificateNumber,
      cert.studentId,
      cert.clubId,
      cert.role,
      cert.issueDate,
      getCertificateIntegrityData(cert, {
        status: 'REVOKED',
        revokeReason,
        revokedAt,
        revokedBy,
        statusHistory,
      }),
      3
    );
    const updatedCert = await Certificate.findOneAndUpdate(
      { _id: cert._id, status: cert.status, verificationHash: cert.verificationHash },
      {
        $set: {
          status: 'REVOKED',
          revokeReason,
          revokedAt,
          revokedBy,
          verificationHash,
          integrityVersion: 3,
        },
        $push: {
          statusHistory: {
            fromStatus: cert.status,
            toStatus: 'REVOKED',
            changedBy: revokedBy,
            changedAt: revokedAt,
          },
        },
      },
      { new: true, runValidators: true }
    );
    if (!updatedCert) {
      return res.status(409).json({ success: false, message: 'Certificate changed; reload and retry' });
    }

    return res.status(200).json({ success: true, message: 'Certificate revoked', certificate: { certificateNumber: updatedCert.certificateNumber, status: updatedCert.status } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to revoke certificate' });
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

    const cert = await Certificate.findOne({ certificateNumber });
    if (!cert) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }
    if (cert.status !== 'REVOKED') {
      return res.status(409).json({ success: false, message: 'Only revoked certificates can be reactivated' });
    }

    const changedAt = new Date();
    const changedBy = req.user._id?.toString() || req.user.id?.toString();
    const statusHistory = [
      ...(cert.statusHistory || []),
      { fromStatus: cert.status, toStatus: 'VALID', changedBy, changedAt },
    ];
    const verificationHash = Certificate.computeHash(
      cert.certificateNumber,
      cert.studentId,
      cert.clubId,
      cert.role,
      cert.issueDate,
      getCertificateIntegrityData(cert, {
        status: 'VALID',
        revokeReason: '',
        revokedAt: null,
        revokedBy: '',
        statusHistory,
      }),
      3
    );
    const updatedCert = await Certificate.findOneAndUpdate(
      { _id: cert._id, status: cert.status, verificationHash: cert.verificationHash },
      {
        $set: { status: 'VALID', verificationHash, integrityVersion: 3 },
        $unset: { revokeReason: 1, revokedAt: 1, revokedBy: 1 },
        $push: { statusHistory: { fromStatus: cert.status, toStatus: 'VALID', changedBy, changedAt } },
      },
      { new: true, runValidators: true }
    );
    if (!updatedCert) {
      return res.status(409).json({ success: false, message: 'Certificate changed; reload and retry' });
    }

    return res.status(200).json({ success: true, message: 'Certificate reactivated', certificate: { certificateNumber: updatedCert.certificateNumber, status: updatedCert.status } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to reactivate certificate' });
  }
});

module.exports = router;
