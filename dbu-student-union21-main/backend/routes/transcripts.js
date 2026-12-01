/** @format */
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const User = require('../models/User');
const Club = require('../models/Club');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const TranscriptRecord = require('../models/TranscriptRecord');
const { protect, adminOnly, optionalAuth } = require('../middleware/auth');

/**
 * Helper: compile full co-curricular transcript data for a student
 */
async function compileStudentTranscript(studentId) {
  const student = await User.findById(studentId).select('-password');
  if (!student) return null;

  // 1. Gather all clubs and leadership roles
  const clubs = await Club.find({
    'members.user': student._id,
    'members.status': { $in: ['approved', 'restricted'] },
  }).lean();

  const leadershipPositions = [];
  const clubMemberships = [];

  clubs.forEach((club) => {
    const memberRecord = club.members.find(
      (m) => m.user?.toString() === student._id.toString()
    );

    const isPresident = club.leadership?.president?.toString() === student._id.toString();
    const isVP = club.leadership?.vicePresident?.toString() === student._id.toString();

    let displayRole = memberRecord ? memberRecord.role : 'member';
    if (isPresident) displayRole = 'president';
    else if (isVP) displayRole = 'vice_president';

    if (['president', 'vice_president', 'officer', 'secretary', 'treasurer'].includes(displayRole)) {
      leadershipPositions.push({
        clubName: club.name,
        role: displayRole.replace('_', ' ').toUpperCase(),
        category: club.category,
        academicYear: '2025/2026',
        joinedAt: memberRecord?.joinedAt || club.createdAt,
        status: 'Active',
      });
    }

    clubMemberships.push({
      clubId: club._id,
      clubName: club.name,
      category: club.category,
      role: displayRole.replace('_', ' ').toUpperCase(),
      joinedAt: memberRecord?.joinedAt || club.createdAt,
      attendanceCount: memberRecord?.attendanceCount || 0,
      image: club.image || null,
    });
  });

  // 2. Gather verified attendance records
  const attendances = await Attendance.find({ studentId: student._id })
    .sort({ scannedAt: -1 })
    .lean();

  const verifiedEvents = attendances.map((att) => ({
    id: att._id,
    title: att.eventTitle || 'Campus Leadership Session',
    organization: att.clubName || 'Student Union',
    date: att.scannedAt,
    hours: att.hoursCredit || 1,
    status: att.status,
    verificationMethod: att.verificationMethod,
    isOfficialEvent: Boolean(att.eventId),
    type: att.eventId ? 'OFFICIAL_EVENT' : 'LEGACY_ACTIVITY',
  }));

  // 3. Gather verified certificates if any
  let certificates = [];
  try {
    certificates = await Certificate.find({
      status: 'VALID',
      $or: [
        { studentId: String(student._id) },
        ...(student.username ? [{ studentUsername: student.username }] : []),
      ],
    })
      .select('-verificationHash')
      .lean();
  } catch (err) {
    console.warn('Certificate lookup note:', err.message);
  }

  // 4. Gather manual/supplementary transcript records if any
  const savedRecord = await TranscriptRecord.findOne({ studentId: student._id }).lean();
  const additionalActivities = savedRecord?.activities || [];
  const additionalAwards = savedRecord?.honorsAndAwards || [];

  // Calculate totals
  const attendanceHours = attendances.reduce((acc, curr) => acc + (curr.hoursCredit || 1), 0);
  const extraHours = additionalActivities.reduce((acc, curr) => acc + (curr.hoursContributed || 0), 0);
  const totalHours = attendanceHours + extraHours;

  // Grade/Honor distinction formula based on co-curricular hours & leadership
  let distinction = 'Developing Contributor';
  if (totalHours >= 60 || leadershipPositions.length >= 2) {
    distinction = 'Distinguished Campus Leader (Highest Honors)';
  } else if (totalHours >= 30 || leadershipPositions.length >= 1) {
    distinction = 'Exemplary Co-Curricular Fellow (Honors)';
  } else if (totalHours >= 15) {
    distinction = 'Active Co-Curricular Scholar';
  }

  // Digital verification fingerprint
  const rawPayload = `${student._id}_${student.username}_${totalHours}_${attendances.length}_DBU_OFFICIAL`;
  const digitalSignature = crypto.createHash('sha256').update(rawPayload).digest('hex').substring(0, 24).toUpperCase();

  return {
    transcriptId: `DBU-CCT-${student.username?.toUpperCase() || student._id.toString().substring(0, 8)}`,
    verificationHash: digitalSignature,
    issuedAt: new Date().toISOString(),
    academicInstitution: {
      name: 'Debre Berhan University',
      nativeName: 'ደብረ ብርሃን ዩኒቨርሲቲ',
      office: 'Office of the Vice President for Academic Affairs & Student Union',
      location: 'Debre Berhan, Amhara, Ethiopia',
      established: 2007,
    },
    student: {
      id: student._id,
      name: student.name,
      username: student.username?.toUpperCase(),
      email: student.email,
      department: student.department,
      year: student.year,
      role: student.role,
      profileImage: student.profileImage || null,
    },
    summary: {
      totalVerifiedHours: totalHours,
      totalEventsAttended: attendances.length,
      activeClubsCount: clubMemberships.length,
      leadershipRolesCount: leadershipPositions.length,
      certificatesCount: certificates.length,
      coCurricularStanding: distinction,
      academicYear: '2025/2026',
    },
    sections: {
      leadershipPositions,
      clubMemberships,
      verifiedEvents,
      certificates: certificates.map((c) => ({
        id: c._id,
        title: c.title || c.certificateName || 'Certificate of Achievement',
        issueDate: c.issueDate || c.createdAt,
        issuer: c.issuedBy || 'Debre Berhan University',
        certificateNumber: c.certificateNumber || c._id,
      })),
      supplementaryActivities: additionalActivities,
      honorsAndAwards: additionalAwards,
    },
    signatories: [
      {
        title: 'Dean of Students Affairs',
        name: 'Office of Student Services',
        status: 'Digitally Verified',
      },
      {
        title: 'President, DBU Student Union',
        name: 'Executive Committee',
        status: 'Digitally Verified',
      },
    ],
  };
}

// @desc    Get currently logged in student's own transcript
// @route   GET /api/transcripts/me
// @access  Private
router.get('/me', protect, async (req, res) => {
  try {
    const transcript = await compileStudentTranscript(req.user._id);
    if (!transcript) {
      return res.status(404).json({
        success: false,
        message: 'Transcript records not found.',
      });
    }

    res.json({
      success: true,
      transcript,
    });
  } catch (error) {
    console.error('Fetch my transcript error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error generating your transcript',
      error: error.message,
    });
  }
});

const TRANSCRIPT_OFFICIAL_ROLES = [
  'admin',
  'system_admin',
  'clubs_coordinator',
  'academic_affairs',
  'council_president',
  'council_secretary',
];

const isTranscriptOfficial = (user) =>
  Boolean(user && (user.isAdmin === true || TRANSCRIPT_OFFICIAL_ROLES.includes(user.role)));

// @desc    Append manual co-curricular activity (Admin / Coordinator)
// @route   POST /api/transcripts/record
// @access  Private (Admin / Coordinator)
router.post('/record', protect, adminOnly, async (req, res) => {
  try {
    if (!isTranscriptOfficial(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only academic coordinators or authorized officials can add manual transcript records',
      });
    }

    const { studentId, title, activityType, organization, hours, role, category } = req.body;
    if (!studentId || !title || !organization) {
      return res.status(400).json({
        success: false,
        message: 'studentId, title, and organization are required',
      });
    }

    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid studentId format',
      });
    }

    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
      });
    }

    const activityEntry = {
      title,
      organization,
      category: category || activityType || 'Leadership',
      role: role || 'Participant',
      hoursContributed: Math.max(0, Number(hours) || 0),
      verifiedBy: req.user.name || 'DBU Student Union Affairs',
      status: 'VERIFIED',
    };

    const transcriptDoc = await TranscriptRecord.findOneAndUpdate(
      { studentId: student._id },
      {
        $setOnInsert: { studentId: student._id },
        $push: { activities: activityEntry },
      },
      { upsert: true, new: true }
    );

    const savedActivity = transcriptDoc.activities[transcriptDoc.activities.length - 1];

    res.status(201).json({
      success: true,
      message: 'Co-curricular record appended successfully',
      record: savedActivity,
    });
  } catch (error) {
    console.error('Add transcript record error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding transcript record',
      error: error.message,
    });
  }
});

// @desc    Get co-curricular transcript for student by ID
// @route   GET /api/students/:id/transcript or /api/transcripts/student/:id
// @access  Public verification (PII omitted unless authenticated owner or official)
router.get('/:id/transcript', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Resolve by Mongo ObjectId or by DBU username (e.g., dbu10304058)
    let student = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      student = await User.findById(id);
    } else {
      student = await User.findOne({ username: id.toLowerCase() });
    }

    if (!student) {
      return res.status(404).json({
        success: false,
        message: `Student with ID or Code "${id}" not found.`,
      });
    }

    const transcript = await compileStudentTranscript(student._id);
    if (!transcript) {
      return res.status(404).json({
        success: false,
        message: 'Could not compile transcript records.',
      });
    }

    const requesterId = String(req.user?._id || req.user?.id || '');
    const isOwner = Boolean(requesterId && requesterId === String(student._id));
    if (!isOwner && !isTranscriptOfficial(req.user) && transcript.student) {
      delete transcript.student.email;
    }

    res.json({
      success: true,
      transcript,
    });
  } catch (error) {
    console.error('Fetch transcript error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error generating co-curricular transcript',
      error: error.message,
    });
  }
});

module.exports = router;
