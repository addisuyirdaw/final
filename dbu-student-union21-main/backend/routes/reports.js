const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ActivityReport = require('../models/ActivityReport');
const Club = require('../models/Club');
const {
  protect,
  adminOnly,
  clubLeader,
  isCampusAdmin,
  isCampusMatch,
  buildCampusFilterQuery
} = require('../middleware/auth');

const router = express.Router();

const uploadDir = path.join(__dirname, '../uploads/reports');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_REPORT_EXTS = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.png', '.jpg', '.jpeg', '.webp', '.txt']);
const ALLOWED_REPORT_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
]);

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_REPORT_EXTS.has(ext) && ALLOWED_REPORT_MIMES.has(file.mimetype)) {
      return cb(null, true);
    }
    const fileError = new Error('Unsupported report file type. Allowed: PDF, Office documents, images, and TXT.');
    fileError.statusCode = 400;
    return cb(fileError);
  },
});

const REPORT_ADMIN_ROLES = ['admin', 'system_admin', 'clubs_coordinator', 'academic_affairs', 'council_president', 'council_secretary'];

const isReportOfficial = (user, club = null) => {
  if (!user) return false;
  if (user.role === 'campus_admin' && user.isAdmin !== true) {
    if (!club) return false;
    return isCampusMatch(club.campus, user.managedCampus);
  }
  return Boolean(user.isAdmin === true || REPORT_ADMIN_ROLES.includes(user.role));
};

const isClubReportLeader = (club, user) => {
  if (!user || !club?.leadership) return false;
  const requesterId = String(user._id || user.id || '');
  return [
    club.leadership.president,
    club.leadership.vicePresident,
    club.leadership.secretary,
    club.leadership.treasurer,
  ]
    .filter(Boolean)
    .some((id) => String(id) === requesterId);
};

// @desc    Force download of attached report files (authenticated & authorized)
// @route   GET /api/reports/download/:filename
// @access  Private
router.get('/download/:filename', protect, async (req, res) => {
  try {
    const safeFilename = path.basename(req.params.filename || '');
    if (!safeFilename || safeFilename !== req.params.filename) {
      return res.status(400).send('Invalid filename.');
    }

    const escapedName = safeFilename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const report = await ActivityReport.findOne({ fileUrl: { $regex: `/${escapedName}$` } }).select('+fileData');

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report attachment not found.' });
    }

    if (!['PUBLISHED', 'APPROVED'].includes(report.status)) {
      const requesterId = String(req.user._id || req.user.id || '');
      const club = report.club ? await Club.findById(report.club).select('leadership campus') : null;
      const isOfficial = isReportOfficial(req.user, club);
      const isSubmitter = report.submittedBy && String(report.submittedBy) === requesterId;
      const isLeader = !isOfficial && !isSubmitter && club ? isClubReportLeader(club, req.user) : false;
      if (!isOfficial && !isSubmitter && !isLeader) {
        return res.status(403).json({ success: false, message: 'Access denied to unpublished report attachment.' });
      }
    }

    const filePath = path.join(uploadDir, safeFilename);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (fs.existsSync(filePath)) {
      return res.download(filePath);
    }

    if (report && report.fileData) {
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      const fileBuffer = Buffer.from(report.fileData, 'base64');
      fs.writeFileSync(filePath, fileBuffer);
      return res.download(filePath);
    }

    return res.status(404).send('File not found.');
  } catch (error) {
    console.error('Download error:', error);
    return res.status(500).send('Server error retrieving file.');
  }
});

// @desc    Submit new activity report (Club Rep or Member)
// @route   POST /api/reports/club/:clubId
// @access  Private/Club Leader or Member
router.post('/club/:clubId', protect, upload.single('file'), async (req, res) => {
  try {
    console.log('Keys received:', Object.keys(req.body));
    console.log('FILE RECEIVED:', req.file);
    const data = req.file ? req.body : req.body;
    if (!req.body.title) { console.log('BODY IS EMPTY - MULTIPLE PARSING FAIL'); }

    const { title, description, date, photos, documentUrl, reportType, eventId, objectives, results, outcomes, challenges, lessonsLearned, followUpActions, participantFeedback, status } = data;
    // We intentionally map to /uploads/ instead of req.file.path to maintain valid browser URL static routing
    const fileUrl = req.file ? `/uploads/reports/${req.file.filename}` : undefined;

    // Read and encode file data directly to base64 for persistent cloud storage in MongoDB Atlas
    let fileData, fileName, fileMimeType;
    if (req.file) {
      try {
        const fileBuffer = fs.readFileSync(req.file.path);
        fileData = fileBuffer.toString('base64');
        fileName = req.file.originalname;
        fileMimeType = req.file.mimetype;
      } catch (err) {
        console.error('Error reading uploaded file for DB storage:', err);
      }
    }

    const cleanupTempUpload = () => {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch (_) { }
      }
    };

    // Check if user is member or leader
    const club = await Club.findById(req.params.clubId);
    if (!club) {
      cleanupTempUpload();
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    const isLeader = isClubReportLeader(club, req.user) ||
      req.user.isAdmin === true ||
      ['admin', 'system_admin', 'clubs_coordinator', 'council_president'].includes(req.user.role);

    const isMember = club.members?.find(m => m.user?.toString() === req.user._id?.toString() && m.status === 'approved');

    if (!isLeader && !isMember) {
      cleanupTempUpload();
      return res.status(403).json({ success: false, message: 'You must be a member or leader of this club to submit a report' });
    }

    // Only leaders can submit structured administrative documents
    if (!isLeader && reportType && ['ANNUAL_REPORT', 'DOCUMENT', 'ADMIN_REQUEST'].includes(reportType)) {
      cleanupTempUpload();
      return res.status(403).json({ success: false, message: 'Only Club Representatives can submit structured administrative documents.' });
    }

    // Safe parsing for form-data strings
    const safeParse = (val) => {
      try { return typeof val === 'string' ? JSON.parse(val) : val; }
      catch (e) { return val; }
    };

    // If eventId is provided, enforce the new evidence workflow rules
    if (eventId) {
      if (!isLeader) {
        return res.status(403).json({ success: false, message: 'Only club leaders can create official outcome reports.' });
      }

      const eventExists = club.events && club.events.some(e => e._id.toString() === eventId.toString());
      if (!eventExists) {
        return res.status(400).json({ success: false, message: 'Event not found in this club.' });
      }
    }

    // Determine initial status securely
    let initialStatus = isLeader ? 'PENDING_REVIEW' : 'PENDING_MANAGER';

    if (eventId) {
      // New evidence workflow MUST start as DRAFT
      initialStatus = 'DRAFT';
    } else if (status === 'DRAFT' && isLeader) {
      // Legacy behavior preservation
      initialStatus = 'DRAFT';
    }

    // Create report
    const report = await ActivityReport.create({
      club: req.params.clubId,
      eventId: eventId || null,
      title,
      description: description || 'Attached file report',
      date: date || new Date(),
      photos: photos || [],
      documentUrl,
      fileUrl,
      fileData,
      fileName,
      fileMimeType,
      reportType: reportType || 'ACTIVITY',
      status: initialStatus,
      submittedBy: req.user._id,
      objectives: safeParse(objectives),
      results,
      outcomes: safeParse(outcomes),
      challenges,
      lessonsLearned,
      followUpActions: safeParse(followUpActions),
      participantFeedback: safeParse(participantFeedback)
    });

    res.status(201).json({
      success: true,
      message: 'Report submitted successfully',
      report
    });
  } catch (error) {
    console.error('Submit report error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error submitting report',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get pending reports from members (Club Rep)
// @route   GET /api/reports/club/:clubId/pending-manager
// @access  Private/Club Leader
router.get('/club/:clubId/pending-manager', protect, async (req, res) => {
  try {
    // Only leader can see
    const club = await Club.findById(req.params.clubId);
    if (!club) return res.status(404).json({ success: false, message: 'Club not found' });

    const isLeader = isClubReportLeader(club, req.user) || isReportOfficial(req.user, club);
    if (!isLeader) return res.status(403).json({ success: false, message: 'Not authorized' });

    const reports = await ActivityReport.find({ club: req.params.clubId, status: 'PENDING_MANAGER' })
      .select('-fileData')
      .populate('submittedBy', 'name email profileImage')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: reports.length, reports });
  } catch (error) {
    console.error('Get pending manager reports error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @desc    Get reports for a specific club
// @route   GET /api/reports/club/:clubId
// @access  Private
// Allows Club Reps to see all reports, students to see only PUBLISHED
router.get('/club/:clubId', protect, async (req, res) => {
  try {
    const club = await Club.findById(req.params.clubId);
    if (!club) return res.status(404).json({ success: false, message: 'Club not found' });

    // Check if user is leader or admin/coordinator/campus_admin
    const isLeader = isClubReportLeader(club, req.user) || isReportOfficial(req.user, club);

    let query = { club: req.params.clubId };

    // If not a leader/coordinator:
    // - They can see all PUBLISHED reports
    // - They can also see their OWN reports (any status) so they get coordinator feedback on RETURNED reports
    if (!isLeader) {
      query = {
        club: req.params.clubId,
        $or: [
          { status: 'PUBLISHED' },
          { submittedBy: req.user._id }
        ]
      };
    }

    const reports = await ActivityReport.find(query)
      .select('-fileData')
      .populate('submittedBy', 'name email profileImage')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: reports.length,
      reports
    });
  } catch (error) {
    console.error('Get club reports error:', error);
    res.status(500).json({ success: false, message: 'Server error retrieving reports' });
  }
});

// @desc    Get all reports (Main Coordinator / Admin / Campus Admin scoped to managedCampus)
// @route   GET /api/reports/pending
// @access  Private/Coordinator or Campus Admin
router.get('/pending', protect, async (req, res) => {
  try {
    const canViewGlobalReports =
      req.user.isAdmin === true ||
      ['admin', 'system_admin', 'clubs_coordinator'].includes(req.user.role);
    const campusAdminScoped = isCampusAdmin(req.user);

    if (!canViewGlobalReports && !campusAdminScoped) {
      return res.status(403).json({ success: false, message: 'Not authorized to view reports' });
    }

    let reportQuery = {};
    if (!canViewGlobalReports && campusAdminScoped) {
      const campusClubs = await Club.find(buildCampusFilterQuery(req.user.managedCampus)).select('_id');
      reportQuery = { club: { $in: campusClubs.map((c) => c._id) } };
    }

    const reports = await ActivityReport.find(reportQuery)
      .select('-fileData')
      .populate('club', 'name category campus image')
      .populate('submittedBy', 'name email profileImage')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: reports.length,
      reports
    });
  } catch (error) {
    console.error('Get pending reports error:', error);
    res.status(500).json({ success: false, message: 'Server error retrieving pending reports' });
  }
});

// @desc    Review and update report status (Main Coordinator / Admin / Club Manager)
// @route   PATCH /api/reports/:id/review
// @access  Private/Coordinator/ClubLeader
router.patch('/:id/review', protect, async (req, res) => {
  try {
    const report = await ActivityReport.findById(req.params.id).populate('club');
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    const club = report.club;
    const isCoordinator = isReportOfficial(req.user, club);
    const isLeader = isClubReportLeader(club, req.user);

    if (!isCoordinator && !isLeader) {
      return res.status(403).json({ success: false, message: 'Not authorized to review this report' });
    }

    const { status, feedback } = req.body;

    if (!['PENDING_REVIEW', 'RETURNED', 'PUBLISHED', 'APPROVED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    report.status = status;
    if (feedback) report.feedback = feedback;
    await report.save();

    res.json({
      success: true,
      message: 'Report reviewed successfully',
      report
    });
  } catch (error) {
    console.error('Review report error:', error);
    res.status(500).json({ success: false, message: 'Server error reviewing report' });
  }
});

// @desc    Approve and publish report
// @route   PUT /api/reports/:id/approve
// @access  Private/Coordinator/Admin/ClubLeader
router.put('/:id/approve', protect, async (req, res) => {
  try {
    const report = await ActivityReport.findById(req.params.id).populate('club');
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    const club = report.club;
    const isCoordinator = isReportOfficial(req.user, club);
    const isLeader = isClubReportLeader(club, req.user);

    if (!isCoordinator && !isLeader) {
      return res.status(403).json({ success: false, message: 'Not authorized to approve this report' });
    }

    const feedbackText = req.body.feedback !== undefined ? req.body.feedback : req.body.coordinatorFeedback;
    report.status = 'PUBLISHED';
    if (feedbackText !== undefined) {
      report.feedback = feedbackText;
      report.coordinatorFeedback = feedbackText;
    }
    await report.save();

    res.json({
      success: true,
      message: 'Report approved and published successfully',
      report
    });
  } catch (error) {
    console.error('Approve report error:', error);
    res.status(500).json({ success: false, message: 'Server error approving report' });
  }
});

// @desc    Send back (return) report for revision
// @route   PUT /api/reports/:id/return
// @access  Private/Coordinator/Admin/ClubLeader
router.put('/:id/return', protect, async (req, res) => {
  try {
    const report = await ActivityReport.findById(req.params.id).populate('club');
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    const club = report.club;
    const isCoordinator = isReportOfficial(req.user, club);
    const isLeader = isClubReportLeader(club, req.user);

    if (!isCoordinator && !isLeader) {
      return res.status(403).json({ success: false, message: 'Not authorized to return this report' });
    }

    const feedbackText = req.body.feedback !== undefined ? req.body.feedback : req.body.coordinatorFeedback;
    report.status = 'RETURNED';
    if (feedbackText !== undefined) {
      report.feedback = feedbackText;
      report.coordinatorFeedback = feedbackText;
    }
    await report.save();

    res.json({
      success: true,
      message: 'Report returned successfully',
      report
    });
  } catch (error) {
    console.error('Return report error:', error);
    res.status(500).json({ success: false, message: 'Server error returning report' });
  }
});

// @desc    Coordinator Inbox (All reports)
// @route   GET /api/reports/inbox
// @access  Private/Coordinator
router.get('/inbox', protect, async (req, res) => {
  try {
    const canViewGlobalReports =
      req.user.isAdmin === true ||
      ['admin', 'system_admin', 'clubs_coordinator'].includes(req.user.role);
    const campusAdminScoped = isCampusAdmin(req.user);

    if (!canViewGlobalReports && !campusAdminScoped) {
      return res.status(403).json({ success: false, message: 'Not authorized for inbox' });
    }

    let reportQuery = {};
    if (!canViewGlobalReports && campusAdminScoped) {
      const campusClubs = await Club.find(buildCampusFilterQuery(req.user.managedCampus)).select('_id');
      reportQuery = { club: { $in: campusClubs.map((c) => c._id) } };
    }

    const reports = await ActivityReport.find(reportQuery)
      .select('-fileData')
      .populate('club', 'name campus')
      .populate('submittedBy', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: reports.length, reports });
  } catch (error) {
    console.error('Reports inbox error:', error);
    res.status(500).json({ success: false, message: 'Server error retrieving reports inbox' });
  }
});

// @desc    Edit a draft or returned report
// @route   PATCH /api/reports/:id
// @access  Private/Club Leader
router.patch('/:id', protect, upload.single('file'), async (req, res) => {
  try {
    const report = await ActivityReport.findById(req.params.id).populate('club');
    if (!report) return res.status(404).json({ success: false, message: 'Report not found' });

    const club = report.club;
    const isLeader = isClubReportLeader(club, req.user) || isReportOfficial(req.user, club);

    if (!isLeader) {
      return res.status(403).json({ success: false, message: 'Only club leaders can edit this report' });
    }

    if (report.status !== 'DRAFT' && report.status !== 'RETURNED') {
      return res.status(400).json({ success: false, message: 'Only DRAFT or RETURNED reports can be edited' });
    }

    const data = req.file ? req.body : req.body;
    const { title, description, date, objectives, results, outcomes, challenges, lessonsLearned, followUpActions, participantFeedback, eventId } = data;

    if (eventId && eventId !== report.eventId?.toString()) {
      const eventExists = club.events && club.events.some(e => e._id.toString() === eventId.toString());
      if (!eventExists) {
        return res.status(400).json({ success: false, message: 'Event not found in this club.' });
      }
      report.eventId = eventId;
    }

    if (report.status === 'RETURNED') {
      report.status = 'DRAFT';
    }

    // Safe parsing for form-data strings
    const safeParse = (val) => {
      try { return typeof val === 'string' ? JSON.parse(val) : val; }
      catch (e) { return val; }
    };

    if (title) report.title = title;
    if (description) report.description = description;
    if (date) report.date = new Date(date);
    if (objectives !== undefined) report.objectives = safeParse(objectives);
    if (results !== undefined) report.results = results;
    if (outcomes !== undefined) report.outcomes = safeParse(outcomes);
    if (challenges !== undefined) report.challenges = challenges;
    if (lessonsLearned !== undefined) report.lessonsLearned = lessonsLearned;
    if (followUpActions !== undefined) report.followUpActions = safeParse(followUpActions);
    if (participantFeedback !== undefined) report.participantFeedback = safeParse(participantFeedback);

    if (req.file) {
      report.fileUrl = `/uploads/reports/${req.file.filename}`;
      report.fileName = req.file.originalname;
      report.fileMimeType = req.file.mimetype;
      try {
        const fileBuffer = fs.readFileSync(req.file.path);
        report.fileData = fileBuffer.toString('base64');
      } catch (err) {
        console.error('Error reading uploaded file:', err);
      }
    }

    // Do NOT update status here. Status is stripped and locked.
    await report.save();

    res.json({ success: true, message: 'Report updated successfully', report });
  } catch (error) {
    console.error('Update report error:', error);
    res.status(500).json({ success: false, message: 'Server error updating report' });
  }
});

// @desc    Submit a draft report
// @route   PATCH /api/reports/:id/submit
// @access  Private/Club Leader
router.patch('/:id/submit', protect, async (req, res) => {
  try {
    const report = await ActivityReport.findById(req.params.id).populate('club');
    if (!report) return res.status(404).json({ success: false, message: 'Report not found' });

    const club = report.club;
    const isLeader = isClubReportLeader(club, req.user) || isReportOfficial(req.user, club);

    if (!isLeader) {
      return res.status(403).json({ success: false, message: 'Only club leaders can submit this report' });
    }

    if (report.status !== 'DRAFT') {
      return res.status(400).json({ success: false, message: 'Only DRAFT reports can be submitted' });
    }

    report.status = 'PENDING_REVIEW';
    await report.save();

    res.json({ success: true, message: 'Report submitted successfully', report });
  } catch (error) {
    console.error('Submit report error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting report' });
  }
});

// @desc    Delete an activity report
// @route   DELETE /api/reports/:id
// @access  Private/Club Leader or Coordinator/Admin
router.delete('/:id', protect, async (req, res) => {
  try {
    const report = await ActivityReport.findById(req.params.id).populate('club');
    if (!report) {
      return res.status(200).json({ success: true, message: 'Report already deleted' });
    }

    const club = report.club;
    const isCoordinator = isReportOfficial(req.user, club);
    const isLeader = isClubReportLeader(club, req.user);

    if (!isCoordinator && !isLeader) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this report' });
    }

    // Delete the physical file from disk if it exists
    if (report.fileUrl) {
      const filename = report.fileUrl.split('/').pop();
      const filePath = path.join(__dirname, '../uploads/reports', filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
          console.log(`🗑️ Deleted file from disk: ${filename}`);
        } catch (err) {
          console.error(`Failed to delete physical file ${filename}:`, err);
        }
      }
    }

    await ActivityReport.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Report deleted successfully'
    });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting report' });
  }
});

module.exports = router;
