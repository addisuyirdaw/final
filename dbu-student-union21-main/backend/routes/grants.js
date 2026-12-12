/** @format */
const express = require('express');
const router = express.Router();
const MicroGrant = require('../models/MicroGrant');
const University = require('../models/University');
const Club = require('../models/Club');
const { protect, optionalAuth, isAssignedClubManager } = require('../middleware/auth');

const hasGlobalGrantReviewRole = (user) =>
  Boolean(user && [
    'admin',
    'superadmin',
    'audit_finance',
    'clubs_coordinator',
    'academic_affairs',
    'council_president',
    'council_secretary',
    'system_admin',
  ].includes(user.role));

const isAssignedClubReviewer = async (grant, user) => {
  if (user?.role !== 'club_admin' || !grant?.clubId) return false;
  const clubId = grant.clubId._id || grant.clubId;
  const club = await Club.findById(clubId);
  return isAssignedClubManager(club, user);
};

// @desc    Fetch micro-grants list (with filtering by status, university, club)
// @route   GET /api/grants
// @access  Public / Authenticated
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { status, universityId, clubId, category, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status && status !== 'ALL') {
      query.status = status.toUpperCase();
    }
    if (universityId) {
      query.universityId = universityId;
    }
    if (clubId) {
      query.clubId = clubId;
    }
    if (category) {
      query.category = category;
    }

    // --- SENSITIVE DATA PROTECTION ---
    const isReviewer = hasGlobalGrantReviewRole(req.user);

    if (!isReviewer) {
      const publicStatuses = ['APPROVED', 'DISBURSED'];
      if (req.user) {
        const visibleApplications = [
          { status: { $in: publicStatuses } },
          { applicantId: req.user._id },
        ];
        if (req.user.role === 'club_admin' && req.user.clubId) {
          visibleApplications.push({ clubId: req.user.clubId });
        }
        query.$or = visibleApplications;
      } else {
        // Unauthenticated: only see public grants
        query.status = { $in: publicStatuses };
      }
    }
    // ---------------------------------

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [grants, totalCount] = await Promise.all([
      MicroGrant.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('applicantId', 'name username email profileImage department')
        .populate('universityId', 'name code logoColor')
        .populate('clubId', 'name category image')
        .lean(),
      MicroGrant.countDocuments(query),
    ]);

    // Aggregate statistics
    const allGrants = await MicroGrant.find(query).lean();
    let totalFundingRequested = 0;
    let totalFundingDisbursed = 0;
    const statusCounts = {
      PENDING: 0,
      UNDER_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
      DISBURSED: 0,
    };

    allGrants.forEach((g) => {
      totalFundingRequested += g.amountRequested || 0;
      if (g.status === 'DISBURSED') {
        totalFundingDisbursed += g.amountApproved || g.amountRequested || 0;
      }
      if (statusCounts[g.status] !== undefined) {
        statusCounts[g.status] += 1;
      }
    });

    res.json({
      success: true,
      stats: {
        totalApplications: allGrants.length,
        totalFundingRequested,
        totalFundingDisbursed,
        statusCounts,
      },
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum),
        totalItems: totalCount,
      },
      grants,
    });
  } catch (error) {
    console.error('Fetch grants error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving micro-grants',
      error: error.message,
    });
  }
});

// @desc    Get current user's submitted micro-grant applications
// @route   GET /api/grants/my-grants
// @access  Private
router.get('/my-grants', protect, async (req, res) => {
  try {
    const grants = await MicroGrant.find({ applicantId: req.user._id })
      .sort({ createdAt: -1 })
      .populate('universityId', 'name code')
      .populate('clubId', 'name category')
      .lean();

    res.json({
      success: true,
      count: grants.length,
      grants,
    });
  } catch (error) {
    console.error('Fetch my grants error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving your applications',
      error: error.message,
    });
  }
});

// @desc    Submit a new micro-grant application
// @route   POST /api/grants/apply
// @access  Private (Authenticated student / club member)
router.post('/apply', protect, async (req, res) => {
  try {
    const {
      title,
      clubId,
      universityId,
      amountRequested,
      purpose,
      category = 'TECHNOLOGY_INNOVATION',
      timelineMonths = 3,
    } = req.body;

    if (!title || !amountRequested || !purpose) {
      return res.status(400).json({
        success: false,
        message: 'Title, requested amount, and project purpose are required',
      });
    }

    if (req.user.role !== 'club_rep' || !req.user.clubId) {
      return res.status(403).json({
        success: false,
        message: 'Only an assigned Club Representative can submit an application for their club',
      });
    }

    const assignedClubId = String(req.user.clubId);
    if (clubId && String(clubId) !== assignedClubId) {
      return res.status(403).json({
        success: false,
        message: "Applications can only be submitted for the representative's assigned club",
      });
    }

    const club = await Club.findById(assignedClubId).select('_id members');
    if (!club || !club.members.some((member) =>
      member.user && String(member.user) === String(req.user._id) && member.status === 'approved'
    )) {
      return res.status(403).json({
        success: false,
        message: 'An approved membership in the assigned club is required',
      });
    }

    const cleanAmount = Number(amountRequested);
    if (!Number.isFinite(cleanAmount) || cleanAmount < 50) {
      return res.status(400).json({
        success: false,
        message: 'Requested amount must be at least 50 ETB',
      });
    }

    const parsedTimelineMonths = Number(timelineMonths);
    if (!Number.isInteger(parsedTimelineMonths) || parsedTimelineMonths < 1 || parsedTimelineMonths > 12) {
      return res.status(400).json({
        success: false,
        message: 'timelineMonths must be a whole number between 1 and 12',
      });
    }

    const institutionCode = req.institution?.code;
    const mappedUniversity = institutionCode
      ? await University.findOne({ code: institutionCode })
      : null;
    if (!mappedUniversity) {
      return res.status(400).json({
        success: false,
        message: 'Financial institution mapping is not configured for this institution',
      });
    }
    if (universityId && String(universityId) !== String(mappedUniversity._id)) {
      return res.status(403).json({
        success: false,
        message: 'Applications cannot be submitted for another institution',
      });
    }

    const microGrant = await MicroGrant.create({
      title: title.trim(),
      applicantId: req.user._id,
      clubId: assignedClubId,
      universityId: mappedUniversity._id,
      amountRequested: cleanAmount,
      amountApproved: 0,
      purpose: purpose.trim(),
      category,
      timelineMonths: parsedTimelineMonths,
      status: 'PENDING',
      statusHistory: [{
        fromStatus: null,
        toStatus: 'PENDING',
        changedBy: req.user._id,
        changedAt: new Date(),
      }],
    });

    const populatedGrant = await MicroGrant.findById(microGrant._id)
      .populate('applicantId', 'name username department')
      .populate('universityId', 'name code')
      .populate('clubId', 'name category');

    res.status(201).json({
      success: true,
      message: 'Micro-grant proposal submitted successfully for review!',
      grant: populatedGrant,
    });
  } catch (error) {
    console.error('Apply for micro-grant error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error submitting micro-grant application',
      error: error.message,
    });
  }
});

// @desc    Approve, reject, or disburse grant funds (Admin / Reviewer)
// @route   PATCH /api/grants/:id/status
// @access  Private (Admin, Auditor, Student Union Executive)
router.patch('/:id/status', protect, async (req, res) => {
  try {
    const { status, amountApproved, reviewNotes } = req.body;
    const cleanStatus = status?.toUpperCase();

    if (!['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'DISBURSED'].includes(cleanStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status "${status}". Allowed: PENDING, UNDER_REVIEW, APPROVED, REJECTED, DISBURSED`,
      });
    }

    const hasAmountApproved = amountApproved !== undefined;
    const parsedAmountApproved = hasAmountApproved ? Number(amountApproved) : null;
    if (hasAmountApproved && (!Number.isFinite(parsedAmountApproved) || parsedAmountApproved < 0 || parsedAmountApproved > 1000000)) {
      return res.status(400).json({
        success: false,
        message: 'amountApproved must be a valid amount between 0 and 1,000,000 ETB',
      });
    }

    const grant = await MicroGrant.findById(req.params.id)
      .populate('universityId', 'name code')
      .populate('clubId', 'name category');

    if (!grant) {
      return res.status(404).json({
        success: false,
        message: 'Micro-grant proposal not found',
      });
    }

    if (!hasGlobalGrantReviewRole(req.user) && !(await isAssignedClubReviewer(grant, req.user))) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: only authorized financial reviewers or the assigned club administrator can evaluate this application',
      });
    }

    if (['APPROVED', 'DISBURSED'].includes(cleanStatus)) {
      if (cleanStatus === 'APPROVED' &&
          (!hasAmountApproved || parsedAmountApproved <= 0 || parsedAmountApproved > grant.amountRequested)) {
        return res.status(400).json({
          success: false,
          message: 'Approval requires an explicit positive amount no greater than the requested amount',
        });
      }
      return res.status(503).json({
        success: false,
        message: 'Grant approval and disbursement are disabled until institution approval routing and financial limits are configured',
      });
    }

    if (hasAmountApproved) {
      return res.status(400).json({
        success: false,
        message: 'Approved amounts can only be recorded through the configured approval workflow',
      });
    }

    const allowedTransitions = {
      PENDING: ['UNDER_REVIEW'],
      UNDER_REVIEW: ['REJECTED'],
    };
    if (!allowedTransitions[grant.status]?.includes(cleanStatus)) {
      return res.status(409).json({
        success: false,
        message: `Cannot change a ${grant.status} application to ${cleanStatus}`,
      });
    }

    if (reviewNotes !== undefined && typeof reviewNotes !== 'string') {
      return res.status(400).json({ success: false, message: 'reviewNotes must be text' });
    }
    const cleanReviewNotes = typeof reviewNotes === 'string' ? reviewNotes.trim() : grant.reviewNotes;
    const previousStatus = grant.status;
    const changedAt = new Date();
    grant.status = cleanStatus;
    if (reviewNotes !== undefined) grant.reviewNotes = cleanReviewNotes;
    grant.reviewedBy = req.user._id;
    grant.reviewedAt = changedAt;
    grant.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: cleanStatus,
      changedBy: req.user._id,
      changedAt,
      reviewNotes: cleanReviewNotes,
    });

    await grant.save();

    const updatedGrant = await MicroGrant.findById(grant._id)
      .populate('applicantId', 'name username email')
      .populate('universityId', 'name code')
      .populate('clubId', 'name category')
      .populate('reviewedBy', 'name username role');

    res.json({
      success: true,
      message: `Micro-grant status updated to ${cleanStatus}`,
      grant: updatedGrant,
    });
  } catch (error) {
    console.error('Update grant status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating micro-grant status',
      error: error.message,
    });
  }
});

// @desc    Get single micro-grant details
// @route   GET /api/grants/:id
// @access  Public (APPROVED/DISBURSED only, no PII) / Owner or Reviewer
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'Micro-grant application not found',
      });
    }

    const grant = await MicroGrant.findById(req.params.id)
      .populate('applicantId', 'name username email department profileImage')
      .populate('universityId', 'name code location')
      .populate('clubId', 'name category image')
      .populate('reviewedBy', 'name username role')
      .lean();

    if (!grant) {
      return res.status(404).json({
        success: false,
        message: 'Micro-grant application not found',
      });
    }

    const isReviewer = hasGlobalGrantReviewRole(req.user) || (await isAssignedClubReviewer(grant, req.user));
    const requesterId = String(req.user?._id || req.user?.id || '');
    const applicantId = String(grant.applicantId?._id || grant.applicantId || '');
    const isOwner = Boolean(requesterId && applicantId && requesterId === applicantId);

    if (!isReviewer && !isOwner) {
      if (!['APPROVED', 'DISBURSED'].includes(grant.status)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only reviewers or the applicant can view non-public grant applications.',
        });
      }
      if (grant.applicantId && typeof grant.applicantId === 'object') {
        delete grant.applicantId.email;
      }
    }

    res.json({
      success: true,
      grant,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching grant details' });
  }
});

module.exports = router;
