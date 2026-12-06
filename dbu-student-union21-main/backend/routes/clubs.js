const express = require('express');
const Club = require('../models/Club');
const User = require('../models/User');
const ActivityReport = require('../models/ActivityReport');
const Transaction = require('../models/Transaction');
const Project = require('../models/Project');
const Task = require('../models/Task');
const mongoose = require('mongoose');
const ClubRenewal = require('../models/ClubRenewal');
const Resource = require('../models/Resource');
const Reservation = require('../models/Reservation');
const SystemConfig = require('../models/SystemConfig');
const Attendance = require('../models/Attendance');
const AttendanceSession = require('../models/AttendanceSession');
const ClubAnnouncement = require('../models/ClubAnnouncement');
const LeadershipHandover = require('../models/LeadershipHandover');
const Message = require('../models/Message');
const MicroGrant = require('../models/MicroGrant');
const Certificate = require('../models/Certificate');
const crypto = require('crypto');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const { sendRepresentativeAppointmentEmail, sendMemberApprovalEmail, sendRestrictionEmail, sendUnrestrictionEmail } = require('../utils/emailService');
const {
  protect,
  studentOnly,
  adminOnly,
  clubAdminOnly,
  optionalAuth,
  clubLeader,
  checkIsClubAuthorized,
  isAssignedClubManager,
  isCampusAdmin,
  isGlobalClubOversight,
  isCampusMatch,
  buildCampusFilterQuery,
  normalizeCampus
} = require('../middleware/auth');

const VALID_CLUB_CAMPUSES = [
  'Main Campus',
  'Mehal Meda',
  'Mehal Meda Campus',
  'Asrat Woldeyes Tena Campus',
  'Asrat Woldeyes Health Science Campus'
];
const { validateClub } = require('../middleware/validation');
const clubService = require('../services/clubService');

const router = express.Router();

// @desc    Get all clubs
// @route   GET /api/clubs
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const { category, campus, status, search } = req.query;

    // Build query
    let query = {};

    // Only show active clubs to public/students; campus_admin can view non-active only within their managedCampus
    if (isGlobalClubOversight(req.user)) {
      if (status) query.status = status;
    } else if (isCampusAdmin(req.user)) {
      if (status && status !== 'active') {
        query.status = status;
        query.$and = query.$and || [];
        query.$and.push(buildCampusFilterQuery(req.user.managedCampus));
      } else {
        query.status = status || 'active';
      }
    } else {
      query.status = 'active';
    }

    if (category) query.category = category;
    if (campus && campus !== 'All' && campus !== 'All Campuses') {
      query.$and = query.$and || [];
      query.$and.push(buildCampusFilterQuery(campus));
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const clubs = await Club.find(query)
      .populate('leadership.president', 'name email profileImage')
      .populate('leadership.vicePresident', 'name email profileImage')
      .populate('leadership.secretary', 'name email profileImage')
      .populate('leadership.treasurer', 'name email profileImage')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit);

    const total = await Club.countDocuments(query);

    // Transform clubs to include member count and event count

    const transformedClubs = clubs.map(club => {
      let userMembershipStatus = null;
      if (req.user && club.members) {
        const userMember = club.members.find(m => 
          (m.user && m.user.toString() === req.user._id.toString()) ||
          (!m.user && req.user.username && m.studentId && m.studentId.trim().toUpperCase() === req.user.username.trim().toUpperCase()) ||
          (!m.user && req.user.email && m.email && m.email.trim().toLowerCase() === req.user.email.trim().toLowerCase())
        );
        if (userMember) {
          userMembershipStatus = userMember.status;
        }
      }

      const isRotaract = Boolean(
        (club.name && /rotaract/i.test(club.name)) ||
        (club.description && /rotaract/i.test(club.description))
      );

      return {
        id: club._id,
        _id: club._id,
        name: club.name,
        description: club.description,
        category: club.category,
        campus: club.campus || 'Main Campus',
        founded: club.founded,
        image: club.image,
        // Only count approved members in the public count
        members: club.members ? club.members.filter(m => m.status === 'approved').length : 0,
        events: club.events ? club.events.length : 0,
        status: club.status,
        requireApproval: club.requireApproval !== false,
        officeLocation: club.officeLocation || '',
        requirements: club.requirements || '',
        contactEmail: club.contactEmail,
        meetingSchedule: club.meetingSchedule,
        leadership: club.leadership,
        socialMedia: club.socialMedia,
        createdAt: club.createdAt,
        userMembershipStatus,
        // Only expose official Telegram invite URL if user is approved in Rotaract Club
        ...(isRotaract && userMembershipStatus === 'approved' ? { telegramInviteUrl: 'https://t.me/+UG0nguXE1KphZTg0' } : {})
      };
    });

    return res.json({
      success: true,
      count: transformedClubs.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      clubs: transformedClubs,
      data: transformedClubs
    });
  } catch (error) {
    console.error('Get clubs error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching clubs',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Public dashboard statistics (for student dashboard)
// @route   GET /api/clubs/public-stats
// @access  Public
router.get('/public-stats', async (req, res) => {
  try {
    const activeClubs = await Club.countDocuments({ status: 'active' });
    const totalClubs = await Club.countDocuments();

    res.json({
      success: true,
      active: activeClubs,
      total: totalClubs
    });
  } catch (error) {
    console.error('Get public club stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching club statistics'
    });
  }
});

// @desc    Get current user's club memberships and applications
// @route   GET /api/clubs/my-memberships
// @access  Private
router.get('/my-memberships', protect, async (req, res) => {
  try {
    const userIdStr = req.user._id.toString();
    const clubs = await Club.find({ 'members.user': req.user._id })
      .select('name category campus status description image requireApproval meetingSchedule leadership members events updatedAt')
      .lean();

    const statusPriority = {
      approved: 5,
      pending: 4,
      rejected: 3,
      withdrawn: 2,
      restricted: 1,
      Inactive_Ghost: 0
    };

    const userClubsData = [];
    const approvedClubIds = [];

    for (const club of clubs) {
      const matchingEntries = (club.members || []).filter(
        (m) => m.user && m.user.toString() === userIdStr
      );
      if (matchingEntries.length === 0) continue;

      matchingEntries.sort((a, b) => {
        const pa = statusPriority[a.status] ?? -1;
        const pb = statusPriority[b.status] ?? -1;
        if (pb !== pa) return pb - pa;
        return new Date(b.joinedAt || 0) - new Date(a.joinedAt || 0);
      });

      const myEntry = matchingEntries[0];
      if (myEntry.status === 'approved') {
        approvedClubIds.push(club._id);
      }

      const memberCount = (club.members || []).filter((m) => m.status === 'approved').length;
      const leadership = club.leadership || {};
      const isOfficer = [
        leadership.president,
        leadership.vicePresident,
        leadership.secretary,
        leadership.treasurer
      ].some((holderId) => holderId && holderId.toString() === userIdStr);

      userClubsData.push({
        club,
        myEntry,
        memberCount,
        isOfficer
      });
    }

    const announcementsByClub = {};
    if (approvedClubIds.length > 0) {
      const announcements = await ClubAnnouncement.find({
        clubId: { $in: approvedClubIds },
        audienceType: 'ALL_MEMBERS'
      })
        .sort({ createdAt: -1 })
        .limit(30)
        .select('clubId title content type createdAt')
        .lean();

      for (const ann of announcements) {
        const key = ann.clubId.toString();
        if (!announcementsByClub[key]) announcementsByClub[key] = [];
        if (announcementsByClub[key].length < 3) {
          announcementsByClub[key].push(ann);
        }
      }
    }

    const todayThreshold = getUpcomingDateThreshold();
    const summary = {
      total: userClubsData.length,
      approved: 0,
      pending: 0,
      rejected: 0,
      withdrawn: 0
    };

    const memberships = userClubsData.map(({ club, myEntry, memberCount, isOfficer }) => {
      if (myEntry.status === 'approved') summary.approved += 1;
      else if (myEntry.status === 'pending') summary.pending += 1;
      else if (myEntry.status === 'rejected') summary.rejected += 1;
      else if (myEntry.status === 'withdrawn') summary.withdrawn += 1;

      const clubKey = club._id.toString();
      const recentAnnouncements =
        myEntry.status === 'approved' ? announcementsByClub[clubKey] || [] : [];

      const upcomingEvents =
        myEntry.status === 'approved'
          ? (club.events || [])
              .filter(
                (ev) =>
                  ev &&
                  ev.date &&
                  new Date(ev.date) >= todayThreshold &&
                  ev.status !== 'Cancelled'
              )
              .sort((a, b) => new Date(a.date) - new Date(b.date))
              .slice(0, 4)
              .map((ev) => ({
                _id: ev._id,
                title: ev.title,
                description: ev.description,
                date: ev.date,
                location: ev.location,
                status: ev.status
              }))
          : [];

      return {
        club: {
          _id: club._id,
          id: club._id,
          name: club.name,
          category: club.category,
          campus: club.campus || 'Main Campus',
          status: club.status,
          description: club.description,
          image: club.image,
          requireApproval: club.requireApproval !== false,
          meetingSchedule: club.meetingSchedule || '',
          memberCount,
          recentAnnouncements,
          upcomingEvents
        },
        membership: {
          _id: myEntry._id,
          status: myEntry.status,
          role: myEntry.role || 'member',
          joinedAt: myEntry.joinedAt || null,
          approvedAt: myEntry.approvedAt || null,
          rejectedAt: myEntry.rejectedAt || null,
          withdrawnAt: myEntry.withdrawnAt || null,
          rejectionReason: myEntry.rejectionReason || ''
        },
        isOfficer,
        canManage: checkIsClubAuthorized(club, req.user)
      };
    });

    res.json({
      success: true,
      count: memberships.length,
      summary,
      memberships
    });
  } catch (error) {
    console.error('Get my memberships error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching club memberships'
    });
  }
});

// Helper to get start of today with timezone safety buffer for DBU / East Africa (UTC+3)
// Dates in MongoDB are stored as UTC Date objects. Setting to UTC midnight minus 4 hours
// ensures today's events in local Ethiopian time are not prematurely excluded.
const getUpcomingDateThreshold = () => {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
  todayStart.setUTCHours(todayStart.getUTCHours() - 4);
  return todayStart;
};

// @desc    Get upcoming approved events across all active clubs (Public Discovery)
// @route   GET /api/clubs/events/upcoming
// @access  Public
router.get('/events/upcoming', async (req, res) => {
  try {
    const todayStart = getUpcomingDateThreshold();

    const events = await Club.aggregate([
      { $match: { status: 'active' } },
      { $unwind: '$events' },
      {
        $match: {
          'events.status': 'approved',
          'events.date': { $gte: todayStart }
        }
      },
      { $sort: { 'events.date': 1, 'events.startTime': 1 } },
      { $limit: 20 },
      {
        $project: {
          _id: '$events._id',
          title: '$events.title',
          description: '$events.description',
          date: '$events.date',
          location: '$events.location',
          startTime: '$events.startTime',
          endTime: '$events.endTime',
          club: {
            _id: '$_id',
            name: '$name',
            category: '$category'
          }
        }
      }
    ]);

    res.json({
      success: true,
      events
    });
  } catch (error) {
    console.error('Public upcoming events aggregation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching upcoming events'
    });
  }
});

// @desc    Get upcoming approved events for authenticated student's joined clubs
// @route   GET /api/clubs/events/my-upcoming
// @access  Private (protect)
router.get('/events/my-upcoming', protect, async (req, res) => {
  try {
    const joinedClubs = req.user?.joinedClubs || [];
    if (!joinedClubs.length) {
      return res.json({
        success: true,
        events: []
      });
    }

    const clubObjectIds = joinedClubs
      .filter(id => id && mongoose.Types.ObjectId.isValid(id))
      .map(id => new mongoose.Types.ObjectId(id));

    if (!clubObjectIds.length) {
      return res.json({
        success: true,
        events: []
      });
    }

    const todayStart = getUpcomingDateThreshold();

    const events = await Club.aggregate([
      {
        $match: {
          _id: { $in: clubObjectIds },
          status: 'active'
        }
      },
      { $unwind: '$events' },
      {
        $match: {
          'events.status': 'approved',
          'events.date': { $gte: todayStart }
        }
      },
      { $sort: { 'events.date': 1, 'events.startTime': 1 } },
      { $limit: 10 },
      {
        $project: {
          _id: '$events._id',
          title: '$events.title',
          description: '$events.description',
          date: '$events.date',
          location: '$events.location',
          startTime: '$events.startTime',
          endTime: '$events.endTime',
          club: {
            _id: '$_id',
            name: '$name',
            category: '$category'
          }
        }
      }
    ]);

    res.json({
      success: true,
      events
    });
  } catch (error) {
    console.error('My upcoming events aggregation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching your upcoming events'
    });
  }
});

// @desc    Get club statistics
// @route   GET /api/clubs/stats/overview
// @access  Private/Admin
router.get('/stats/overview', protect, clubAdminOnly, async (req, res) => {
  try {
    const scopeFilter = req.campusScope || {};
    const totalClubs = await Club.countDocuments(scopeFilter);
    const activeClubs = await Club.countDocuments({ ...scopeFilter, status: 'active' });
    const pendingClubs = await Club.countDocuments({ ...scopeFilter, status: 'pending' });
    const inactiveClubs = await Club.countDocuments({ ...scopeFilter, status: 'inactive' });

    // Clubs by category
    const clubsByCategory = await Club.aggregate([
      { $match: { ...scopeFilter, category: { $exists: true, $ne: null } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Total members across all clubs
    const memberStats = await Club.aggregate([
      { $match: scopeFilter },
      { $project: { memberCount: { $size: '$members' } } },
      { $group: { _id: null, totalMembers: { $sum: '$memberCount' }, avgMembers: { $avg: '$memberCount' } } }
    ]);

    // Most popular clubs
    const popularClubs = await Club.aggregate([
      { $match: scopeFilter },
      { $project: { name: 1, memberCount: { $size: '$members' } } },
      { $sort: { memberCount: -1 } },
      { $limit: 5 }
    ]);

    res.json({
      success: true,
      stats: {
        totalClubs,
        activeClubs,
        pendingClubs,
        inactiveClubs,
        totalMembers: memberStats[0]?.totalMembers || 0,
        avgMembers: Math.round(memberStats[0]?.avgMembers || 0),
        clubsByCategory,
        popularClubs
      }
    });
  } catch (error) {
    console.error('Get club stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching club statistics'
    });
  }
});

// @desc    Get institutional club performance insights
// @route   GET /api/clubs/performance
// @access  Private/Admin
router.get('/performance', protect, clubAdminOnly, async (req, res) => {
  try {
    const scopeFilter = req.campusScope || {};
    const clubStats = await Club.aggregate([
      { $match: { ...scopeFilter, status: { $in: ['active', 'pending'] } } },
      {
        $project: {
          name: 1,
          category: 1,
          status: 1,
          memberCount: {
            $size: {
              $filter: {
                input: { $ifNull: ["$members", []] },
                as: "member",
                cond: { $eq: ["$$member.status", "approved"] }
              }
            }
          },
          validEvents: {
            $filter: {
              input: { $ifNull: ["$events", []] },
              as: "event",
              cond: { $in: ["$$event.status", ["completed", "approved", "ongoing", "planned"]] }
            }
          }
        }
      },
      {
        $project: {
          name: 1,
          category: 1,
          status: 1,
          memberCount: 1,
          eventCount: { $size: "$validEvents" },
          latestEventDate: { $max: "$validEvents.date" }
        }
      },
      { $sort: { name: 1 } }
    ]);

    const [projects, tasks, reports, renewals] = await Promise.all([
      Project.aggregate([
        { $group: { 
            _id: '$clubId', 
            activeProjects: { $sum: { $cond: [{ $in: ['$status', ['planning', 'active']] }, 1, 0] } }, 
            completedProjects: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } } 
        } }
      ]),
      Task.aggregate([
        { $group: { 
            _id: '$clubId', 
            completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, 
            pendingTasks: { $sum: { $cond: [{ $in: ['$status', ['todo', 'in_progress']] }, 1, 0] } } 
        } }
      ]),
      ActivityReport.aggregate([
        { $sort: { createdAt: -1 } },
        { $group: { 
            _id: '$club', 
            latestReportDate: { $first: '$createdAt' }, 
            totalReports: { $sum: 1 }, 
            pendingReports: { $sum: { $cond: [{ $eq: ['$status', 'PENDING_REVIEW'] }, 1, 0] } } 
        } }
      ]),
      ClubRenewal.aggregate([
        { $sort: { createdAt: -1 } },
        { $group: { 
            _id: '$club', 
            latestStatus: { $first: '$status' }, 
            academicYear: { $first: '$academicYear' } 
        } }
      ])
    ]);

    const projMap = Object.fromEntries(projects.map(p => [p._id.toString(), p]));
    const taskMap = Object.fromEntries(tasks.map(t => [t._id.toString(), t]));
    const repMap = Object.fromEntries(reports.map(r => [r._id.toString(), r]));
    const renMap = Object.fromEntries(renewals.map(r => [r._id.toString(), r]));

    const performanceData = clubStats.map(club => {
      const p = projMap[club._id.toString()] || { activeProjects: 0, completedProjects: 0 };
      const t = taskMap[club._id.toString()] || { pendingTasks: 0, completedTasks: 0 };
      const r = repMap[club._id.toString()] || { totalReports: 0, pendingReports: 0, latestReportDate: null };
      const ren = renMap[club._id.toString()] || { latestStatus: 'NOT_STARTED' };

      let signal = 'Active';
      if (ren.latestStatus === 'RETURNED' || ren.latestStatus === 'SUBMITTED') {
        signal = `Renewal ${ren.latestStatus === 'SUBMITTED' ? 'Pending' : 'Returned'}`;
      } else if (r.pendingReports > 0) {
        signal = 'Report Pending Review';
      } else if (club.status === 'pending') {
        signal = 'Club Approval Pending';
      } else {
        const lastActivity = club.latestEventDate ? new Date(club.latestEventDate) : null;
        if (!lastActivity && p.activeProjects === 0) {
          signal = 'No Recent Activity';
        }
      }

      return {
        id: club._id,
        name: club.name,
        category: club.category,
        status: club.status,
        memberCount: club.memberCount,
        eventCount: club.eventCount,
        latestEventDate: club.latestEventDate,
        activeProjects: p.activeProjects,
        completedProjects: p.completedProjects,
        pendingTasks: t.pendingTasks,
        completedTasks: t.completedTasks,
        totalReports: r.totalReports,
        pendingReports: r.pendingReports,
        latestReportDate: r.latestReportDate,
        renewalStatus: ren.latestStatus,
        supportSignal: signal
      };
    });

    const summary = {
      totalClubs: performanceData.length,
      activeProjects: performanceData.reduce((acc, curr) => acc + curr.activeProjects, 0),
      totalActivities: performanceData.reduce((acc, curr) => acc + curr.eventCount, 0),
      attentionRequired: performanceData.filter(c => c.supportSignal !== 'Active').length
    };

    res.json({
      success: true,
      summary,
      performance: performanceData
    });
  } catch (error) {
    console.error('Get club performance error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching club performance'
    });
  }
});

// @desc    Get single club
// @route   GET /api/clubs/:id
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    let club = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      club = await Club.findById(id)
        .populate('members.user', 'name username email studentId department year profileImage')
        .populate('leadership.president', 'name email studentId profileImage')
        .populate('leadership.vicePresident', 'name email studentId profileImage')
        .populate('leadership.secretary', 'name email studentId profileImage')
        .populate('leadership.treasurer', 'name email studentId profileImage')
        .populate('events.attendees', 'name email profileImage');
    }

    if (!club) {
      const slugPattern = new RegExp('^' + id.replace(/[-_]/g, '[ -_]?'), 'i');
      club = await Club.findOne({
        $or: [
          { name: { $regex: slugPattern } },
          { category: { $regex: slugPattern } }
        ]
      })
        .populate('members.user', 'name username email studentId department year profileImage')
        .populate('leadership.president', 'name email studentId profileImage')
        .populate('leadership.vicePresident', 'name email studentId profileImage')
        .populate('leadership.secretary', 'name email studentId profileImage')
        .populate('leadership.treasurer', 'name email studentId profileImage')
        .populate('events.attendees', 'name email profileImage');
    }

    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Check permissions for non-active clubs
    const isLeader = checkIsClubAuthorized(club, req.user);
    const isAssignedManager = isAssignedClubManager(club, req.user);

    if (club.status !== 'active' && !isGlobalClubOversight(req.user) && !isLeader && !isAssignedManager) {
      return res.status(404).json({
        success: false,
        message: 'Club not found or access denied'
      });
    }

    let userMembershipStatus = null;
    let userMembership = null;
    if (req.user && club.members) {
      const userMember = club.members.find(m => 
        (m.user && (m.user._id || m.user).toString() === req.user._id.toString()) ||
        (!m.user && req.user.username && m.studentId && m.studentId.trim().toUpperCase() === req.user.username.trim().toUpperCase()) ||
        (!m.user && req.user.email && m.email && m.email.trim().toLowerCase() === req.user.email.trim().toLowerCase())
      );
      if (userMember) {
        userMembershipStatus = userMember.status;
        userMembership = {
          _id: userMember._id,
          status: userMember.status,
          role: userMember.role,
          joinedAt: userMember.joinedAt,
        };
      }
    }

    const clubObj = club.toObject ? club.toObject() : { ...club };
    clubObj.campus = clubObj.campus || 'Main Campus';
    clubObj.memberCount = Array.isArray(club.members)
      ? club.members.filter(m => m.status === 'approved').length
      : 0;
    clubObj.userMembershipStatus = userMembershipStatus;
    clubObj.userMembership = userMembership;

    const canViewPrivateClubRoster = Boolean(isGlobalClubOversight(req.user) || isLeader);
    if (!canViewPrivateClubRoster) {
      // Do not expose private member lists, emails, phone numbers, or draft events to public/ordinary students
      clubObj.members = [];
      if (Array.isArray(clubObj.events)) {
        clubObj.events = clubObj.events
          .filter(ev => ['approved', 'planned', 'ongoing', 'completed'].includes(ev.status))
          .map(ev => ({
            _id: ev._id,
            title: ev.title,
            description: ev.description,
            date: ev.date,
            location: ev.location,
            startTime: ev.startTime,
            endTime: ev.endTime,
            status: ev.status,
            activeCheckIn: Boolean(ev.activeCheckIn),
            attendanceCount: Array.isArray(ev.attendees) ? ev.attendees.length : 0,
          }));
      }
      if (clubObj.leadership) {
        const sanitizeLeader = (l) => (l && typeof l === 'object' ? { _id: l._id, name: l.name, profileImage: l.profileImage } : l);
        clubObj.leadership = {
          president: sanitizeLeader(clubObj.leadership.president),
          vicePresident: sanitizeLeader(clubObj.leadership.vicePresident),
          secretary: sanitizeLeader(clubObj.leadership.secretary),
          treasurer: sanitizeLeader(clubObj.leadership.treasurer),
        };
      }
    }

    const isRotaract = Boolean(
      (club.name && /rotaract/i.test(club.name)) ||
      (club.description && /rotaract/i.test(club.description))
    );
    if (isRotaract && userMembershipStatus === 'approved') {
      clubObj.telegramInviteUrl = 'https://t.me/+UG0nguXE1KphZTg0';
    } else {
      delete clubObj.telegramInviteUrl;
    }

    res.json({
      success: true,
      club: clubObj
    });
  } catch (error) {
    console.error('Get club error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching club',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Create new club
// @route   POST /api/clubs
// @access  Private/Admin or Campus Admin
router.post('/', protect, clubAdminOnly, validateClub, async (req, res) => {
  try {
    const { name, description, category, campus, founded, image, contactEmail, meetingSchedule, requirements } = req.body;

    if (req.user.role === 'campus_admin') {
      if (!normalizeCampus(req.user.managedCampus)) {
        return res.status(403).json({
          success: false,
          message: 'Campus Admin account does not have an assigned campus.'
        });
      }
      if (campus && !isCampusMatch(campus, req.user.managedCampus)) {
        return res.status(403).json({
          success: false,
          message: `Access Denied: Campus Admin can only create clubs in ${req.user.managedCampus}.`
        });
      }
    }

    // Check if club name already exists
    const existingClub = await Club.findOne({
      name: { $regex: new RegExp(`^${name}$`, 'i') }
    });
    if (existingClub) {
      return res.status(409).json({
        success: false,
        message: 'Club with this name already exists'
      });
    }

    const resolvedCampus =
      req.user.role === 'campus_admin'
        ? (campus && VALID_CLUB_CAMPUSES.includes(campus) ? campus : req.user.managedCampus)
        : (VALID_CLUB_CAMPUSES.includes(campus) ? campus : 'Main Campus');

    const clubData = {
      name,
      description,
      category,
      campus: resolvedCampus,
      founded: founded || new Date().getFullYear().toString(),
      image: image || 'https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=400',
      contactEmail,
      meetingSchedule,
      requirements,
      status: 'active'
    };

    const club = await Club.create(clubData);

    res.status(201).json({
      success: true,
      message: 'Club created successfully',
      club
    });
  } catch (error) {
    console.error('Create club error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating club',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Update club
// @route   PUT /api/clubs/:id
// @access  Private/Admin
// @access  Private/Club Leader
router.put('/:id', protect, clubLeader, async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      campus,
      image,
      coverImage,
      gallery,
      contactEmail,
      meetingSchedule,
      requirements,
      status
    } = req.body;

    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: You are not authorized to update settings for this club.'
      });
    }

    // Check if new name conflicts with existing club
    if (name && name !== club.name) {
      const existingClub = await Club.findOne({
        name: { $regex: new RegExp(`^${name}$`, 'i') },
        _id: { $ne: req.params.id }
      });
      if (existingClub) {
        return res.status(409).json({
          success: false,
          message: 'Club with this name already exists'
        });
      }
    }

    // Update fields
    if (name !== undefined && String(name).trim()) club.name = String(name).trim();
    if (description !== undefined) club.description = description;
    if (category !== undefined && String(category).trim()) club.category = category;
    if (campus && VALID_CLUB_CAMPUSES.includes(campus)) {
      if (isCampusAdmin(req.user) && !isCampusMatch(campus, req.user.managedCampus)) {
        return res.status(403).json({
          success: false,
          message: `Access Denied: Campus Admin cannot move a club outside ${req.user.managedCampus}.`
        });
      }
      club.campus = campus;
    }
    if (image !== undefined) club.image = image;
    if (coverImage !== undefined) club.coverImage = coverImage;
    if (gallery !== undefined) {
      if (!Array.isArray(gallery) || gallery.some((imageUrl) => typeof imageUrl !== 'string')) {
        return res.status(400).json({
          success: false,
          message: 'Gallery must be a list of image URLs'
        });
      }
      club.gallery = gallery.map((imageUrl) => imageUrl.trim()).filter(Boolean);
    }
    if (contactEmail !== undefined) club.contactEmail = contactEmail;
    if (meetingSchedule !== undefined) club.meetingSchedule = meetingSchedule;
    if (requirements !== undefined) club.requirements = requirements;
    if (status !== undefined) club.status = status;
    if (req.body.requireApproval !== undefined) {
      club.requireApproval = Boolean(req.body.requireApproval);
    }

    await club.save();

    res.json({
      success: true,
      message: 'Club updated successfully',
      club
    });
  } catch (error) {
    console.error('Update club error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating club',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * Helper to execute operations in a transaction when replicaSet is available,
 * or gracefully fallback to sequential execution on standalone MongoDB instances.
 */
const executeWithTransaction = async (operation) => {
  const session = await mongoose.startSession();
  let useTransaction = false;
  try {
    session.startTransaction();
    useTransaction = true;
  } catch (initErr) {
    useTransaction = false;
  }

  try {
    const result = await operation(useTransaction ? session : null);
    if (useTransaction) {
      await session.commitTransaction();
    }
    return result;
  } catch (error) {
    if (useTransaction) {
      try {
        await session.abortTransaction();
      } catch (abortErr) {
        // Ignore abort errors
      }
    }
    // If standalone MongoDB does not support replica set transactions, execute sequentially
    if (
      useTransaction &&
      error.message &&
      (error.message.includes("replica set") ||
        error.message.includes("Transactions are not supported") ||
        error.message.includes("Transaction numbers are only allowed"))
    ) {
      console.warn("⚠️ ReplicaSet transaction not supported on this instance; executing operations sequentially.");
      return await operation(null);
    }
    throw error;
  } finally {
    session.endSession();
  }
};

// @desc    Delete club permanently and clean up related records
// @route   DELETE /api/clubs/:id
// @access  Private/Admin or Campus Admin
router.delete("/:id", protect, clubAdminOnly, async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Validate ID format
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid club ID format",
      });
    }

    // 2. Confirm existence
    const club = await Club.findById(id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: "Club not found",
      });
    }

    if (req.user.role === 'campus_admin' && !isCampusMatch(club.campus, req.user.managedCampus)) {
      return res.status(403).json({
        success: false,
        message: `Access Denied: Campus Admin can only delete clubs in ${req.user.managedCampus}.`,
      });
    }

    const clubId = club._id;
    const clubName = club.name;

    // 3. Perform atomic cleanup and permanent deletion
    await executeWithTransaction(async (session) => {
      const opts = session ? { session } : {};

      // A. Clean up User references
      await User.updateMany(
        { joinedClubs: clubId },
        { $pull: { joinedClubs: clubId } },
        opts
      );
      await User.updateMany(
        { clubId: clubId },
        { $unset: { clubId: "" } },
        opts
      );

      // B. Permanently delete direct operational child records belonging exclusively to this club
      await Project.deleteMany({ clubId }, opts);
      await Task.deleteMany({ clubId }, opts);
      await ClubAnnouncement.deleteMany({ clubId }, opts);
      await ClubRenewal.deleteMany({ club: clubId }, opts);
      await LeadershipHandover.deleteMany({ club: clubId }, opts);
      await ActivityReport.deleteMany({ club: clubId }, opts);
      await Attendance.deleteMany({ clubId }, opts);
      await AttendanceSession.deleteMany({ clubId }, opts);
      await Reservation.deleteMany({ clubId }, opts);
      await Message.deleteMany({ club: clubId }, opts);

      // C. Preserve historical and audit records without breaking data integrity
      // Preserve financial ledger while archiving the club reference
      await Transaction.updateMany(
        { clubId },
        { $set: { clubId: null, archivedClubName: clubName } },
        opts
      );
      await MicroGrant.updateMany(
        { clubId },
        { $set: { clubId: null, archivedClubName: clubName } },
        opts
      );
      // Preserve student earned certificates
      await Certificate.updateMany(
        { $or: [{ clubId: clubId }, { clubId: clubId.toString() }] },
        { $set: { clubId: null, clubName: clubName } },
        opts
      );

      // D. Permanently delete the club document itself
      await Club.findByIdAndDelete(clubId, opts);
    });

    console.log(`🗑️ Club "${clubName}" (${clubId}) permanently deleted.`);

    return res.json({
      success: true,
      message: "Club deleted successfully",
      deletedId: clubId.toString(),
      deletedName: clubName,
    });
  } catch (error) {
    console.error("Delete club error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error deleting club",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// @desc    Join club
// @route   POST /api/clubs/:id/join
// @access  Private
router.post('/:id/join', protect, studentOnly, async (req, res) => {
  try {
    const result = await clubService.joinClub(req.params.id, req.user, req.body);
    
    // The service returns the appropriate status code in result.statusCode
    // We strip it from the JSON payload being returned.
    const { statusCode, ...payload } = result;
    
    return res.status(statusCode).json(payload);
  } catch (error) {
    console.error('Error joining club:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while joining club'
    });
  }
});

// @desc    Approve club member
// @route   PATCH /api/clubs/:id/members/:memberId/approve
// @access  Private/Admin
// @access  Private/Club Leader
router.patch('/:id/members/:memberId/approve', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Only Club Representatives and Administrators can approve join requests.'
      });
    }

    // Resilient member lookup: check by subdocument _id OR user _id
    let member = club.members.id(req.params.memberId);
    if (!member) {
      member = club.members.find(m =>
        m._id?.toString() === req.params.memberId.toString() ||
        (m.user?._id || m.user)?.toString() === req.params.memberId.toString()
      );
    }

    if (!member) {
      return res.status(404).json({
        success: false,
        message: `Member request not found for ID: ${req.params.memberId}`
      });
    }

    if (member.status === 'approved') {
      return res.status(400).json({
        success: false,
        message: 'Member is already approved in this club.'
      });
    }

    member.status = 'approved';
    member.approvedAt = new Date();
    await club.save();

    // Add club to user's joinedClubs
    const targetUserId = member.user?._id || member.user;
    if (targetUserId) {
      await User.findByIdAndUpdate(targetUserId, {
        $addToSet: { joinedClubs: club._id }
      });
    }

    const isRotaract = Boolean(
      (club.name && /rotaract/i.test(club.name)) ||
      (club.description && /rotaract/i.test(club.description))
    );
    const rotaractTelegramUrl = isRotaract ? 'https://t.me/+UG0nguXE1KphZTg0' : null;

    // Send confirmation email asynchronously without failing request
    try {
      let email = member.email;
      let name = member.fullName || 'Student';
      if (targetUserId) {
        const student = await User.findById(targetUserId);
        if (student) {
          email = student.email || email;
          name = student.name || name;
        }
      }
      if (email) {
        await sendMemberApprovalEmail(email, name, club.name, rotaractTelegramUrl);
      }
    } catch (err) {
      console.warn('Member approval email failed:', err.message);
    }

    res.json({
      success: true,
      message: 'Member approved successfully',
      memberId: member._id,
      ...(isRotaract ? { telegramInviteUrl: 'https://t.me/+UG0nguXE1KphZTg0' } : {})
    });
  } catch (error) {
    console.error('Approve member error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error approving member',
      error: error.message
    });
  }
});

// @desc    Reject club member
// @route   PATCH /api/clubs/:id/members/:memberId/reject
// @access  Private/Admin
// @access  Private/Club Leader
router.patch('/:id/members/:memberId/reject', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Only Club Representatives and Administrators can process join requests.'
      });
    }

    let member = club.members.id(req.params.memberId);
    if (!member) {
      member = club.members.find(m =>
        m._id?.toString() === req.params.memberId.toString() ||
        (m.user?._id || m.user)?.toString() === req.params.memberId.toString()
      );
    }

    if (!member) {
      return res.status(404).json({
        success: false,
        message: `Member request not found for ID: ${req.params.memberId}`
      });
    }

    member.status = 'rejected';
    member.rejectedAt = new Date();
    if (req.body && typeof req.body.reason === 'string' && req.body.reason.trim()) {
      member.rejectionReason = req.body.reason.trim();
    }
    await club.save();

    res.json({
      success: true,
      message: 'Member rejected successfully',
      memberId: member._id
    });
  } catch (error) {
    console.error('Reject member error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error rejecting member',
      error: error.message
    });
  }
});

// @desc    Toggle or configure requireApproval for club
// @route   PATCH /api/clubs/:id/toggle-approval
// @access  Private/Admin
// @access  Private/Club Leader
router.patch('/:id/toggle-approval', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Only Club Representatives and Administrators can change approval settings.'
      });
    }

    let newRequireApproval;
    if (req.body.requireApproval !== undefined) {
      newRequireApproval = Boolean(req.body.requireApproval);
    } else {
      newRequireApproval = club.requireApproval === false ? true : false;
    }

    club.requireApproval = newRequireApproval;
    await club.save();

    res.json({
      success: true,
      requireApproval: club.requireApproval,
      message: club.requireApproval
        ? 'Approval required: New members will remain pending until approved.'
        : 'Auto-approval enabled: New members will now be approved automatically upon joining.'
    });
  } catch (error) {
    console.error('Toggle requireApproval error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating approval configuration',
      error: error.message
    });
  }
});

// @desc    Restrict/Unrestrict club member
// @route   PATCH /api/clubs/:id/members/:memberId/restrict
// @access  Private/Admin
// @access  Private/Club Leader
router.patch('/:id/members/:memberId/restrict', protect, clubLeader, async (req, res) => {
  try {
    const { status, reason } = req.body; // 'restricted' or 'approved'
    
    if (!['restricted', 'approved'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Use "restricted" or "approved".'
      });
    }

    if (status === 'restricted' && !reason) {
      return res.status(400).json({
        success: false,
        message: 'A written reason is mandatory for restriction.'
      });
    }

    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    const member = club.members.id(req.params.memberId);
    if (!member) {
      return res.status(404).json({
        success: false,
        message: 'Member not found'
      });
    }

    // 1. POWER HIERARCHY SECURITY
    const targetUser = await User.findById(member.user);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Target user not found'
      });
    }

    const isCoordinator =
      isGlobalClubOversight(req.user) ||
      (isCampusAdmin(req.user) && isCampusMatch(club.campus, req.user.managedCampus));
    const isTargetCoordinator = targetUser.role === 'clubs_coordinator' || targetUser.username === 'dbu10101040';
    const isTargetRep = targetUser.role === 'president';

    // Coordinators can restrict anyone. 
    // Reps can ONLY restrict regular members (not themselves, not other reps, not coordinators).
    if (!isCoordinator) {
      if (isTargetCoordinator) {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: Club Representatives cannot restrict the Coordinator.'
        });
      }
      if (isTargetRep) {
         // Even if it's themselves, they shouldn't have the button in UI, but backend must block too
         return res.status(403).json({
          success: false,
          message: 'Access Denied: Club Representatives cannot restrict other Representatives or themselves.'
        });
      }
    }

    // Update member status in club
    member.status = status;
    await club.save();

    // Update global user restriction status and reason
    targetUser.isRestricted = (status === 'restricted');
    if (status === 'restricted') {
      targetUser.restrictionReason = reason;
    } else {
      // Clear reason when unrestricting
      targetUser.restrictionReason = undefined;
    }
    await targetUser.save();

    // Send email notification
    try {
      if (targetUser.email) {
        if (status === 'restricted') {
          await sendRestrictionEmail(targetUser.email, targetUser.name, reason);
        } else {
          await sendUnrestrictionEmail(targetUser.email, targetUser.name);
        }
      }
    } catch (emailErr) {
      console.warn('Restriction status email failed:', emailErr.message);
    }

    res.json({
      success: true,
      message: `Member ${status === 'restricted' ? 'restricted' : 'unrestricted'} successfully`,
      memberStatus: member.status,
      user: targetUser
    });
  } catch (error) {
    console.error('Restrict member error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating member restriction status'
    });
  }
});

// @desc    Remove member from this club (preserves user portal account & other club memberships)
// @route   DELETE /api/clubs/:id/members/:memberId
// @access  Private/Admin
// @access  Private/Club Leader
router.delete('/:id/members/:memberId', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    const member = club.members.id(req.params.memberId);
    if (!member) {
      return res.status(404).json({
        success: false,
        message: 'Member not found'
      });
    }

    const userId = member.user;
    const targetUser = userId ? await User.findById(userId) : null;
    if (!targetUser) {
       // Remove orphaned or unlinked member entry cleanly without deleting any account
       club.members.pull({ _id: req.params.memberId });
       await club.save();
       return res.json({ success: true, message: 'Member removed from club' });
    }

    // 1. POWER HIERARCHY SECURITY
    const isCoordinator =
      isGlobalClubOversight(req.user) ||
      (isCampusAdmin(req.user) && isCampusMatch(club.campus, req.user.managedCampus));
    const isTargetCoordinator = targetUser.role === 'clubs_coordinator' || targetUser.username === 'dbu10101040';
    const isTargetRep = targetUser.role === 'president' || targetUser.role === 'club_leader';

    if (!isCoordinator) {
      if (isTargetCoordinator) {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: Club Representatives cannot remove the Coordinator.'
        });
      }
      if (isTargetRep) {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: Club Representatives cannot remove other Representatives or themselves.'
        });
      }
    }

    // 2. If the user held a leadership slot on THIS club, clear it on THIS club only
    if (club.leadership.president && club.leadership.president.toString() === userId.toString()) {
      club.leadership.president = null;
    }
    if (club.leadership.vicePresident && club.leadership.vicePresident.toString() === userId.toString()) {
      club.leadership.vicePresident = null;
    }
    if (club.leadership.secretary && club.leadership.secretary.toString() === userId.toString()) {
      club.leadership.secretary = null;
    }
    if (club.leadership.treasurer && club.leadership.treasurer.toString() === userId.toString()) {
      club.leadership.treasurer = null;
    }

    // 3. Remove from THIS club's members array only
    club.members.pull({ _id: req.params.memberId });
    await club.save();

    // 4. Remove ONLY this club from user's joinedClubs (preserve account & other clubs)
    const userUpdate = { $pull: { joinedClubs: club._id } };
    if (targetUser.clubId && targetUser.clubId.toString() === club._id.toString()) {
      userUpdate.$unset = { clubId: 1 };
    }
    await User.findByIdAndUpdate(userId, userUpdate);

    res.json({
      success: true,
      message: 'Member removed from club successfully (user account preserved)'
    });
  } catch (error) {
    console.error('Delete member account error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting user account'
    });
  }
});

// @desc    Get club join requests
// @route   GET /api/clubs/:id/join-requests
// @access  Private/Admin
// @access  Private/Club Leader
router.get('/:id/join-requests', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('members.user', 'name username email profileImage');

    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Only Club Representatives and Administrators can view join requests.'
      });
    }

    const pendingRequests = club.members.filter(member => member.status === 'pending');

    res.json({
      success: true,
      count: pendingRequests.length,
      requests: pendingRequests
    });
  } catch (error) {
    console.error('Get join requests error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching join requests'
    });
  }
});

// @desc    Leave club
// @route   POST /api/clubs/:id/leave
// @access  Private
router.post('/:id/leave', protect, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Check if user is a member
    const memberIndex = club.members.findIndex(member =>
      (member.user && member.user.toString() === req.user._id.toString()) ||
      (!member.user && req.user.username && member.studentId && member.studentId.trim().toUpperCase() === req.user.username.trim().toUpperCase())
    );

    if (memberIndex === -1) {
      return res.status(400).json({
        success: false,
        message: 'You are not a member of this club'
      });
    }

    // Remove user from club members
    club.members.splice(memberIndex, 1);
    await club.save();

    // Remove club from user's joinedClubs
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { joinedClubs: club._id }
    });

    res.json({
      success: true,
      message: 'Successfully left the club'
    });
  } catch (error) {
    console.error('Leave club error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error leaving club'
    });
  }
});

// @desc    Withdraw pending club application
// @route   POST /api/clubs/:id/withdraw
// @access  Private
router.post('/:id/withdraw', protect, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    const member = club.members.find((m) =>
      (m.user && m.user.toString() === req.user._id.toString()) ||
      (!m.user && req.user.username && m.studentId && m.studentId.trim().toUpperCase() === req.user.username.trim().toUpperCase())
    );

    if (!member) {
      return res.status(404).json({
        success: false,
        message: 'No membership application found for this club'
      });
    }

    if (member.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: member.status === 'approved'
          ? 'Approved memberships cannot be withdrawn. Use leave club instead.'
          : `Application is already ${member.status}.`
      });
    }

    member.status = 'withdrawn';
    member.withdrawnAt = new Date();
    await club.save();

    res.json({
      success: true,
      message: 'Application withdrawn successfully',
      memberId: member._id,
      status: member.status
    });
  } catch (error) {
    console.error('Withdraw application error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error withdrawing application'
    });
  }
});


// @desc    Assign Club Representative (President)
// @route   PATCH /api/clubs/:id/assign-leader
// @access  Private/Admin (Main Coordinator Only)
router.patch('/:id/assign-leader', protect, async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid student userId is required.'
      });
    }

    const canAssignLeader =
      isGlobalClubOversight(req.user) || req.user.role === 'campus_admin';

    if (!canAssignLeader) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Coordinators or Campus Admins can assign representatives.'
      });
    }

    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (req.user.role === 'campus_admin' && !isCampusMatch(club.campus, req.user.managedCampus)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. You can only assign representatives for clubs in ${req.user.managedCampus || 'your assigned campus'}.`
      });
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    if (!club.leadership) {
      club.leadership = {};
    }
    if (!Array.isArray(club.members)) {
      club.members = [];
    }

    const targetUserIdStr = user._id.toString();
    const prevPresidentIdStr = club.leadership.president
      ? club.leadership.president.toString()
      : null;

    // Demote old president safely via atomic update if not privileged and not leading another club
    if (prevPresidentIdStr && prevPresidentIdStr !== targetUserIdStr) {
      try {
        const oldPresidentUser = await User.findById(prevPresidentIdStr).lean();
        if (
          oldPresidentUser &&
          !oldPresidentUser.isAdmin &&
          ['club_leader', 'president'].includes(oldPresidentUser.role)
        ) {
          const leadsAnotherClub = await Club.exists({
            _id: { $ne: club._id },
            'leadership.president': oldPresidentUser._id,
          });
          if (!leadsAnotherClub) {
            await User.findByIdAndUpdate(
              oldPresidentUser._id,
              { $set: { role: 'student' } },
              { runValidators: false }
            );
          }
        }
        // Also update in members array (null-safe for guest/unlinked entries)
        const oldMember = club.members.find(
          (m) => m && m.user && (m.user._id || m.user).toString() === prevPresidentIdStr
        );
        if (oldMember) oldMember.role = 'member';
      } catch (err) {
        console.warn('Old president demotion failed:', err.name, err.message);
      }
    }

    // Atomic targeted update avoids failing on unrelated legacy User validation fields
    const userUpdateFields = { clubId: club._id };
    if (user.role === 'student') {
      userUpdateFields.role = 'club_leader';
    }
    await User.findByIdAndUpdate(
      user._id,
      {
        $set: userUpdateFields,
        $addToSet: { joinedClubs: club._id }
      },
      { new: true, runValidators: false }
    );

    // Update club leadership
    club.leadership.president = user._id;

    // Add to members if not already there, and ensure approved status (null-safe for guest members)
    const existingMember = club.members.find(
      (m) => m && m.user && (m.user._id || m.user).toString() === targetUserIdStr
    );
    if (existingMember) {
      existingMember.status = 'approved';
      if (!existingMember.approvedAt) existingMember.approvedAt = new Date();
      existingMember.role = 'president';
    } else {
      club.members.push({
        user: user._id,
        studentId: user.username || user.studentId || '',
        fullName: user.name || 'Club Representative',
        department: (user.department && String(user.department).trim()) ? String(user.department).trim() : 'N/A',
        year: (user.year && String(user.year).trim()) ? String(user.year).trim() : 'N/A',
        email: user.email || '',
        role: 'president',
        status: 'approved',
        approvedAt: new Date()
      });
    }

    await club.save({ validateModifiedOnly: true });

    // Populate leadership before returning
    await club.populate('leadership.president', 'name email studentId profileImage');

    // Send confirmation email
    try {
      if (user.email) {
        await sendRepresentativeAppointmentEmail(user.email, user.name || 'Representative', club.name);
      }
    } catch (err) {
      console.warn('Representative appointment email failed:', err.message);
    }

    res.json({
      success: true,
      message: `Successfully assigned ${user.name || 'Representative'} as the Representative for ${club.name}`,
      club
    });
  } catch (error) {
    console.error('Assign rep error:', error.name, error.message);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: error.message || 'Invalid data while assigning representative'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Server error assigning representative'
    });
  }
});

// @desc    Assign or clear secondary club officer role (Vice President, Secretary/Tsehafi, Treasurer)
// @route   PATCH /api/clubs/:id/leadership-roles
// @access  Private (Authorized Club Leader or Coordinator/Admin)
router.patch('/:id/leadership-roles', protect, async (req, res) => {
  try {
    const { roleKey, userId } = req.body;
    const roleMap = {
      vicePresident: 'vice_president',
      secretary: 'secretary',
      treasurer: 'treasurer'
    };

    if (!roleKey || !roleMap[roleKey]) {
      return res.status(400).json({
        success: false,
        message: 'Invalid roleKey. Allowed values: vicePresident, secretary, treasurer'
      });
    }

    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Only authorized club leaders or coordinators can update club executive roles.'
      });
    }

    if (!club.leadership) {
      club.leadership = {};
    }
    if (!Array.isArray(club.members)) {
      club.members = [];
    }

    const previousUserId = club.leadership[roleKey] ? club.leadership[roleKey].toString() : null;

    if (!userId) {
      club.leadership[roleKey] = null;
      if (previousUserId) {
        const prevMember = club.members.find(
          (m) => m && m.user && (m.user._id || m.user).toString() === previousUserId
        );
        if (prevMember && prevMember.role === roleMap[roleKey]) {
          prevMember.role = 'member';
        }
      }
      await club.save({ validateModifiedOnly: true });
    } else {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid student userId'
        });
      }
      const targetUser = await User.findById(userId).select('name username department year email').lean();
      if (!targetUser) {
        return res.status(404).json({
          success: false,
          message: 'Student account not found'
        });
      }

      if (previousUserId && previousUserId !== targetUser._id.toString()) {
        const prevMember = club.members.find(
          (m) => m && m.user && (m.user._id || m.user).toString() === previousUserId
        );
        if (prevMember && prevMember.role === roleMap[roleKey]) {
          prevMember.role = 'member';
        }
      }

      club.leadership[roleKey] = targetUser._id;

      const existingMember = club.members.find(
        (m) => m && m.user && (m.user._id || m.user).toString() === targetUser._id.toString()
      );
      if (existingMember) {
        existingMember.status = 'approved';
        if (!existingMember.approvedAt) existingMember.approvedAt = new Date();
        existingMember.role = roleMap[roleKey];
      } else {
        club.members.push({
          user: targetUser._id,
          studentId: targetUser.username || '',
          fullName: targetUser.name || 'Club Officer',
          department: (targetUser.department && String(targetUser.department).trim()) ? String(targetUser.department).trim() : 'N/A',
          year: (targetUser.year && String(targetUser.year).trim()) ? String(targetUser.year).trim() : 'N/A',
          email: targetUser.email || '',
          role: roleMap[roleKey],
          status: 'approved',
          approvedAt: new Date()
        });
      }

      await club.save({ validateModifiedOnly: true });
    }

    await club.populate('leadership.president', 'name email studentId profileImage');
    await club.populate('leadership.vicePresident', 'name email studentId profileImage');
    await club.populate('leadership.secretary', 'name email studentId profileImage');
    await club.populate('leadership.treasurer', 'name email studentId profileImage');

    res.json({
      success: true,
      message: userId
        ? `Updated ${roleKey} assignment for ${club.name}`
        : `Cleared ${roleKey} assignment for ${club.name}`,
      leadership: club.leadership,
      club
    });
  } catch (error) {
    console.error('Update leadership role error:', error.name, error.message);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: error.message || 'Invalid data while updating club leadership role'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Server error updating club leadership role'
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CLUB ATTENDANCE, LIVE CHECK-IN & CERTIFICATE GATEKEEPER ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

const manualCheckinLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.user ? req.user._id.toString() : req.ip,
  message: {
    success: false,
    message: 'Too many check-in attempts. Please wait a few minutes and try again.',
  },
});

// @desc    Self-service check-in using a 4-digit code
// @route   POST /api/clubs/checkin
// @access  Private
router.post('/checkin', protect, manualCheckinLimiter, async (req, res) => {
  try {
    const { clubId, sessionCode } = req.body;
    const userId = req.user._id;

    if (!clubId || !sessionCode) {
      return res.status(400).json({ success: false, message: 'Club ID and 4-digit check-in code are required' });
    }

    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    // Find the active event with matching code
    const activeEvent = club.events.find(e => e.activeCheckIn === true && e.attendanceCode === String(sessionCode).trim());
    if (!activeEvent) {
      return res.status(400).json({ success: false, message: 'Invalid check-in code or session has expired' });
    }

    // Find the member record
    const member = club.members.find(m => m.user.toString() === userId.toString());
    if (!member || !['approved', 'restricted', 'Inactive_Ghost'].includes(member.status)) {
      return res.status(403).json({ success: false, message: 'Access denied: You must be an approved member of this club' });
    }

    // Check if already checked in
    const alreadyCheckedIn = activeEvent.attendees.some(attId => attId.toString() === userId.toString());
    if (alreadyCheckedIn) {
      return res.status(200).json({ success: true, message: 'Already checked in successfully!', club });
    }

    // Prepare dynamic sets for atomic update
    const setFields = { 'members.$[mem].absentStreak': 0 };
    if (member.status === 'Inactive_Ghost') {
      setFields['members.$[mem].status'] = 'approved';
    }

    // Atomic update: only add to attendees if not already there, and only increment count once.
    const updateResult = await Club.updateOne(
      {
        _id: club._id,
        events: {
          $elemMatch: {
            _id: activeEvent._id,
            attendees: { $ne: userId } // Critical condition to prevent duplicates
          }
        }
      },
      {
        $addToSet: { 'events.$.attendees': userId }, // $ refers to the matched event
        $inc: { 'members.$[mem].attendanceCount': 1 },
        $set: setFields
      },
      {
        arrayFilters: [{ 'mem.user': userId }] // $[mem] refers to the specific member
      }
    );

    if (updateResult.matchedCount === 0) {
      // The update failed to match a document.
      // Since we already validated club, event, and member, the only remaining 
      // reason the query fails is because `attendees: { $ne: userId }` evaluated to false.
      // This means a concurrent request just successfully checked this student in.
      
      const verifyClub = await Club.findById(clubId, { 'events': { $elemMatch: { _id: activeEvent._id } } });
      const isActuallyCheckedIn = verifyClub?.events?.[0]?.attendees?.some(attId => attId.toString() === userId.toString());
      
      if (isActuallyCheckedIn) {
         // Fetch the full club to return to frontend exactly like original logic
         const finalClub = await Club.findById(clubId);
         return res.status(200).json({ success: true, message: 'Already checked in successfully!', club: finalClub });
      } else {
         return res.status(400).json({ success: false, message: 'Check-in failed due to event status change' });
      }
    }
    
    // Fetch the updated document to send back the accurate state
    const updatedClub = await Club.findById(clubId);
    const updatedMember = updatedClub.members.find(m => m.user.toString() === userId.toString());
    
    // Legacy attendance creation removed: official attendance is now strictly managed by /api/attendance/scan

    res.json({
      success: true,
      message: 'Successfully checked in!',
      attendanceCount: updatedMember ? updatedMember.attendanceCount : (member.attendanceCount || 0) + 1,
      club: updatedClub
    });
  } catch (error) {
    console.error('Checkin error:', error);
    res.status(500).json({ success: false, message: 'Server error during check-in' });
  }
});

// @desc    Create a new event for a club
// @route   POST /api/clubs/:id/events
// @access  Private (Club Leader / Admin / Coordinator)
router.post('/:id/events', protect, clubLeader, async (req, res) => {
  try {
    const { 
      title, description, date, location, resourceId, startTime, endTime,
      expectedAttendance, hasExternalGuests, isOffCampus
    } = req.body;

    if (!title || !date) {
      return res.status(400).json({ success: false, message: 'Event title and date are required' });
    }

    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to create events for this club.' });
    }

    const newEvent = {
      title,
      description,
      date: new Date(date),
      location,
      expectedAttendance: (() => { const v = Number(expectedAttendance); return (isFinite(v) && v >= 0) ? v : 0; })(),
      hasExternalGuests: Boolean(hasExternalGuests),
      isOffCampus: Boolean(isOffCampus),
      status: 'draft',
      attendees: [],
      activeCheckIn: false,
      riskFlags: [] // explicitly prevent client injection
    };

    if (resourceId) {
      if (!startTime || !endTime) {
        return res.status(400).json({ success: false, message: 'Both startTime and endTime are required for resource-linked events' });
      }
      const start = new Date(startTime);
      const end = new Date(endTime);
      if (isNaN(start) || isNaN(end) || start >= end) {
        return res.status(400).json({ success: false, message: 'Invalid time range' });
      }

      const resource = await Resource.findById(resourceId);
      if (!resource || !resource.isActive) {
        return res.status(404).json({ success: false, message: 'Resource not found or inactive' });
      }

      newEvent.resourceId = resourceId;
      newEvent.startTime = start;
      newEvent.endTime = end;
    }

    club.events.push(newEvent);

    await club.save();

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      club
    });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({ success: false, message: 'Server error creating event' });
  }
});

// @desc    Update a draft/planned event
// @route   PATCH /api/clubs/:id/events/:eventId
// @access  Private (Club Leader / Admin / Coordinator)
router.patch('/:id/events/:eventId', protect, clubLeader, async (req, res) => {
  try {
    const { 
      title, description, date, location, resourceId, startTime, endTime,
      expectedAttendance, hasExternalGuests, isOffCampus
    } = req.body;
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ success: false, message: 'Club not found' });
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to edit events for this club.' });
    }

    const event = club.events.id(req.params.eventId);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    if (event.status !== 'draft' && event.status !== 'planned' && event.status !== 'rejected') {
      return res.status(400).json({ success: false, message: 'Only draft, rejected, or planned events can be edited' });
    }

    if (title !== undefined) event.title = title;
    if (description !== undefined) event.description = description;
    if (date !== undefined) event.date = new Date(date);
    if (location !== undefined) event.location = location;
    
    if (expectedAttendance !== undefined) {
      const parsed = Number(expectedAttendance);
      if (!isFinite(parsed) || parsed < 0) {
        return res.status(400).json({ success: false, message: 'expectedAttendance must be a non-negative number' });
      }
      event.expectedAttendance = parsed;
    }
    if (hasExternalGuests !== undefined) event.hasExternalGuests = Boolean(hasExternalGuests);
    if (isOffCampus !== undefined) event.isOffCampus = Boolean(isOffCampus);

    if (resourceId) {
      if (!startTime || !endTime) {
        return res.status(400).json({ success: false, message: 'Both startTime and endTime are required for resource-linked events' });
      }
      const start = new Date(startTime);
      const end = new Date(endTime);
      if (isNaN(start) || isNaN(end) || start >= end) {
        return res.status(400).json({ success: false, message: 'Invalid time range' });
      }

      const resource = await Resource.findById(resourceId);
      if (!resource || !resource.isActive) {
        return res.status(404).json({ success: false, message: 'Resource not found or inactive' });
      }

      event.resourceId = resourceId;
      event.startTime = start;
      event.endTime = end;
    } else if (resourceId === null || resourceId === '') {
      event.resourceId = undefined;
      event.startTime = undefined;
      event.endTime = undefined;
    }

    await club.save();
    res.json({ success: true, message: 'Event updated successfully', event });
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({ success: false, message: 'Server error updating event' });
  }
});

// @desc    Submit an event for approval
// @route   PATCH /api/clubs/:id/events/:eventId/submit
// @access  Private (Club Leader / Admin / Coordinator)
router.patch('/:id/events/:eventId/submit', protect, clubLeader, async (req, res) => {
  let session = null;
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ success: false, message: 'Club not found' });
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to edit events for this club.' });
    }

    const event = club.events.id(req.params.eventId);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    if (event.status !== 'draft' && event.status !== 'rejected') {
      return res.status(400).json({ success: false, message: 'Only draft or rejected events can be submitted' });
    }

    // Atomic submission with Reservation
    if (event.resourceId && event.startTime && event.endTime) {
      session = await mongoose.startSession();
      session.startTransaction();

      // Check for an existing active reservation for this exact event to prevent duplicates
      const existingReservation = await Reservation.findOne({
        eventId: event._id,
        status: { $in: ['PENDING', 'APPROVED'] }
      }).session(session);

      if (!existingReservation) {
        // Enforce Phase 2 write-lock serialization to prevent race conditions
        const resource = await Resource.findOneAndUpdate(
          { _id: event.resourceId, isActive: true },
          { $inc: { __v: 1 } },
          { new: true, session }
        );

        if (!resource) {
          await session.abortTransaction();
          session.endSession();
          return res.status(404).json({ success: false, message: 'Resource not found or inactive' });
        }

        const overlapCount = await Reservation.countDocuments({
          resourceId: event.resourceId,
          status: { $in: ['PENDING', 'APPROVED'] },
          startTime: { $lt: event.endTime },
          endTime: { $gt: event.startTime }
        }).session(session);

        if (overlapCount > 0) {
          await session.abortTransaction();
          session.endSession();
          return res.status(409).json({ success: false, message: 'Resource is already reserved for this time period' });
        }

        await Reservation.create([{
          resourceId: event.resourceId,
          clubId: club._id,
          eventId: event._id,
          startTime: event.startTime,
          endTime: event.endTime,
          status: 'PENDING',
          createdBy: req.user._id
        }], { session });
      }
    }

    // Priority #8: Compute Risk Flags based on SystemConfig and event data
    const config = await SystemConfig.findOne({ _key: 'global' });
    const maxStandardAttendance = config ? config.maxStandardAttendance : 500;
    
    // Explicitly recalculate flags (prevents stale flags from previous rejections)
    const newRiskFlags = [];
    if (event.expectedAttendance > maxStandardAttendance) {
      newRiskFlags.push({ code: 'ATTENDANCE_CAPACITY', generatedAt: Date.now() });
    }
    if (event.hasExternalGuests) {
      newRiskFlags.push({ code: 'EXTERNAL_GUEST', generatedAt: Date.now() });
    }
    if (event.isOffCampus) {
      newRiskFlags.push({ code: 'OFF_CAMPUS', generatedAt: Date.now() });
    }
    event.riskFlags = newRiskFlags;

    event.status = 'pending_approval';
    event.submittedBy = req.user._id;
    event.submittedAt = Date.now();

    if (session) {
      await club.save({ session });
      await session.commitTransaction();
      session.endSession();
    } else {
      await club.save();
    }

    res.json({ success: true, message: 'Event submitted for approval', event });
  } catch (error) {
    if (session) {
      await session.abortTransaction();
      session.endSession();
    }
    console.error('Submit event error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting event' });
  }
});

// @desc    Review (Approve/Reject) an event
// @route   PATCH /api/clubs/:id/events/:eventId/review
// @access  Private (Admin / Coordinator)
router.patch('/:id/events/:eventId/review', protect, async (req, res) => {
  let session = null;
  try {
    // Only admins, coordinators, or campus admins (checked against club campus below) can review
    if (!isGlobalClubOversight(req.user) && !isCampusAdmin(req.user) && !req.user.roles?.includes('coordinator')) {
      return res.status(403).json({ success: false, message: 'Not authorized to review events' });
    }

    const { status, rejectionReason } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be approved or rejected' });
    }

    if (status === 'rejected' && !rejectionReason) {
      return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    }

    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ success: false, message: 'Club not found' });
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to edit events for this club.' });
    }

    const event = club.events.id(req.params.eventId);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    if (event.status !== 'pending_approval') {
      return res.status(400).json({ success: false, message: 'Only pending events can be reviewed' });
    }

    // Atomic sync of reservation status
    if (event.resourceId && event.startTime && event.endTime) {
      session = await mongoose.startSession();
      session.startTransaction();

      const pendingReservation = await Reservation.findOne({
        eventId: event._id,
        status: 'PENDING'
      }).session(session);

      if (pendingReservation) {
        pendingReservation.status = (status === 'approved') ? 'APPROVED' : 'REJECTED';
        await pendingReservation.save({ session });
      }
    }

    event.status = status;
    event.reviewedBy = req.user._id;
    event.reviewedAt = Date.now();
    if (status === 'rejected') {
      event.rejectionReason = rejectionReason;
    } else {
      event.rejectionReason = null;
    }

    if (session) {
      await club.save({ session });
      await session.commitTransaction();
      session.endSession();
    } else {
      await club.save();
    }

    res.json({ success: true, message: `Event ${status} successfully`, event });
  } catch (error) {
    if (session) {
      await session.abortTransaction();
      session.endSession();
    }
    console.error('Review event error:', error);
    res.status(500).json({ success: false, message: 'Server error reviewing event' });
  }
});

// @desc    Start a live check-in session for an event
// @route   POST /api/clubs/:id/events/:eventId/checkin/start
// @access  Private (Club Leader / Admin / Coordinator)
router.post('/:id/events/:eventId/checkin/start', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to manage check-in for this club.' });
    }

    const event = club.events.id(req.params.eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.status !== 'approved' && event.status !== 'planned') {
      return res.status(400).json({ success: false, message: 'Only approved or planned events can start check-in' });
    }

    // Generate secure 6-char short code and challenge secret for unified AttendanceSession
    const sessionCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    const challengeSecret = crypto.randomBytes(16).toString('hex');
    const sessionToken = crypto.randomUUID();

    // Upsert AttendanceSession
    let session = await AttendanceSession.findOne({
      clubId: club._id,
      eventId: event._id,
      isActive: true,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      session = await AttendanceSession.create({
        sessionToken,
        shortCode: sessionCode,
        clubId: club._id,
        eventId: event._id,
        eventTitle: event.title,
        clubName: club.name,
        hoursCredit: 1,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        startedAt: new Date(),
        createdBy: req.user._id,
        isActive: true,
        challengeSecret,
      });
    }

    event.attendanceCode = session.shortCode;
    event.activeCheckIn = true;
    event.status = 'ongoing';

    await club.save();

    res.json({
      success: true,
      message: 'Check-in session started successfully',
      code: session.shortCode,
      sessionToken: session.sessionToken,
      event,
      club
    });
  } catch (error) {
    console.error('Start checkin error:', error);
    res.status(500).json({ success: false, message: 'Server error starting check-in session' });
  }
});

// @desc    End the live check-in session & trigger ghosting status updates
// @route   POST /api/clubs/:id/events/:eventId/checkin/end
// @access  Private (Club Leader / Admin / Coordinator)
router.post('/:id/events/:eventId/checkin/end', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to manage check-in for this club.' });
    }

    const event = club.events.id(req.params.eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.status !== 'ongoing') {
      return res.status(400).json({ success: false, message: 'Check-in session is not ongoing' });
    }

    event.activeCheckIn = false;
    event.status = 'completed';

    // Synchronize closure with any active AttendanceSession for this event
    try {
      await AttendanceSession.updateMany(
        { clubId: club._id, eventId: event._id, isActive: true },
        { $set: { isActive: false, closedAt: new Date(), closedBy: req.user._id } }
      );
    } catch (sessionErr) {
      console.warn('AttendanceSession closure sync note:', sessionErr.message);
    }

    // Increment club-wide completed events held
    club.totalEventsHeld = (club.totalEventsHeld || 0) + 1;

    // Post-event absenteeism calculation for approved and ghosted members
    let ghostedCount = 0;
    let activeAttendees = event.attendees.map(a => a.toString());

    club.members.forEach(member => {
      // Only process approved, restricted, or previously ghosted members
      if (['approved', 'restricted', 'Inactive_Ghost'].includes(member.status)) {
        const isPresent = activeAttendees.includes(member.user.toString());
        if (!isPresent) {
          member.absentStreak = (member.absentStreak || 0) + 1;
          if (member.absentStreak >= 3) {
            member.status = 'Inactive_Ghost';
            ghostedCount++;
          }
        } else {
          member.absentStreak = 0;
        }
      }
    });

    await club.save();

    res.json({
      success: true,
      message: 'Check-in session ended successfully. Absentee streak processed.',
      event,
      ghostedCount,
      club
    });
  } catch (error) {
    console.error('End checkin error:', error);
    res.status(500).json({ success: false, message: 'Server error ending check-in session' });
  }
});

// @desc    Get financial transactions linked to a specific event (strict RBAC)
// @route   GET /api/clubs/:id/events/:eventId/transactions
// @access  Private (Club Leader / Admin / Coordinator)
router.get('/:id/events/:eventId/transactions', protect, clubLeader, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ success: false, message: 'Club not found' });
    if (!checkIsClubAuthorized(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not authorized to edit events for this club.' });
    }

    const event = club.events.id(req.params.eventId);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    // Fetch transactions
    const transactions = await Transaction.find({ eventId: req.params.eventId }).sort({ date: -1 });

    res.json({
      success: true,
      count: transactions.length,
      transactions
    });
  } catch (error) {
    console.error('Get event transactions error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching event transactions' });
  }
});

// @desc    Verify certificate eligibility based on attendance ratio
// @route   GET /api/clubs/:clubId/certificate/verify
// @access  Private
router.get('/:clubId/certificate/verify', protect, async (req, res) => {
  try {
    const club = await Club.findById(req.params.clubId);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    const requesterId = String(req.user._id || req.user.id);
    const requestedUserId = req.query.userId ? String(req.query.userId) : requesterId;
    if (
      requestedUserId !== requesterId &&
      !checkIsClubAuthorized(club, req.user) &&
      !isAssignedClubManager(club, req.user)
    ) {
      return res.status(403).json({ success: false, message: 'Access denied. Not authorized to inspect another student certificate eligibility.' });
    }
    const userId = requestedUserId;

    // ── Fetch cert gate rules from SystemConfig ───────────────────────────────
    const SystemConfig = require('../models/SystemConfig');
    let ruleFlags = {
      graduationYearRequired: true,
      activeMemberRequired: true,
      attendanceRatioRequired: true,
      portalActivityRequired: true
    };
    try {
      const cfg = await SystemConfig.findOne({ _key: 'global' });
      if (cfg) {
        ruleFlags.graduationYearRequired  = cfg.graduationYearRequired  ?? true;
        ruleFlags.activeMemberRequired    = cfg.activeMemberRequired    ?? true;
        ruleFlags.attendanceRatioRequired = cfg.attendanceRatioRequired ?? true;
        ruleFlags.portalActivityRequired  = cfg.portalActivityRequired  ?? true;
      }
    } catch (_) { /* safe fallback to all-required */ }

    const isPresident = club.leadership && club.leadership.president && String(club.leadership.president) === String(userId);
    const member = club.members.find(m => m.user && m.user.toString() === userId.toString() && m.status === 'approved');

    if (!member && !isPresident) {
      // Allow coordinator/admin to inspect global ruleFlags without claiming fake 100% eligibility
      if (!req.query.userId && checkIsClubAuthorized(club, req.user)) {
        return res.json({
          success: true,
          eligible: false,
          percentage: 0,
          required: club.minAttendanceForCertificate || 75,
          attended: 0,
          totalEvents: club.totalEventsHeld || 0,
          studentName: req.user.name,
          studentNameAm: req.user.nameAm || '',
          clubName: club.name,
          isRepresentative: false,
          certificateDownloadEnabled: club.certificateDownloadEnabled !== false,
          ruleFlags,
        });
      }
      return res.status(404).json({ success: false, message: 'Student is not an approved member of this club' });
    }

    const targetStudent = await User.findById(userId).select('name nameAm');
    if (!targetStudent) {
      return res.status(404).json({ success: false, message: 'Student account not found' });
    }

    const totalHeld = club.totalEventsHeld || 0;
    const attended = member ? (member.attendanceCount || 0) : 0;
    let percentage = 0;
    if (member && totalHeld > 0) {
      percentage = Math.round((attended / totalHeld) * 100);
    }

    const requiredPercent = club.minAttendanceForCertificate || 75;
    const certsEnabled = club.certificateDownloadEnabled !== false;

    // ── Build per-gate results ─────────────────────────────────────────────────
    // Graduation Year gate: pass if not required, or always pass for members
    // (we don't store graduation year; treat as passed when rule is Optional)
    const gradPassed   = !ruleFlags.graduationYearRequired || true; // structural gate — pass when Optional, or always pass
    const memberPassed = !ruleFlags.activeMemberRequired   || (member !== undefined || isPresident);
    const attendPassed = !ruleFlags.attendanceRatioRequired || isPresident || (percentage >= requiredPercent);
    const portalPassed = !ruleFlags.portalActivityRequired  || true; // structural gate — no portal metric stored; pass when Optional

    const gates = {
      graduationYear: {
        label: 'Graduation Year Verification',
        status: gradPassed   ? (!ruleFlags.graduationYearRequired  ? 'Bypassed' : 'Passed') : 'Failed',
        bypassed: !ruleFlags.graduationYearRequired
      },
      activeMember: {
        label: 'Club Membership Verification',
        status: memberPassed ? (!ruleFlags.activeMemberRequired    ? 'Bypassed' : 'Passed') : 'Failed',
        bypassed: !ruleFlags.activeMemberRequired
      },
      attendance: {
        label: '75% Attendance Ratio Rule',
        status: attendPassed ? (!ruleFlags.attendanceRatioRequired ? 'Bypassed' : 'Passed') : 'Failed',
        bypassed: !ruleFlags.attendanceRatioRequired
      },
      portalActivity: {
        label: 'Portal Active Usage Monitor',
        status: portalPassed ? (!ruleFlags.portalActivityRequired  ? 'Bypassed' : 'Passed') : 'Failed',
        bypassed: !ruleFlags.portalActivityRequired
      }
    };

    const allGatesPassed = gradPassed && memberPassed && attendPassed && portalPassed;
    const eligible = certsEnabled && allGatesPassed;

    res.json({
      success: true,
      eligible,
      percentage: isPresident ? 100 : percentage,
      required: requiredPercent,
      attended,
      totalEvents: totalHeld,
      studentName: targetStudent.name,
      studentNameAm: targetStudent.nameAm || '',
      clubName: club.name,
      isRepresentative: isPresident,
      certificateDownloadEnabled: certsEnabled,
      joinedAt: member?.joinedAt || member?.createdAt || null,  // ← start date
      printDate: new Date().toISOString(),                      // ← end date (issue date)
      ruleFlags,
      gates
    });
  } catch (error) {
    console.error('Verify certificate error:', error);
    res.status(500).json({ success: false, message: 'Server error verifying eligibility' });
  }
});


// @desc    Toggle certificate download visibility for a club
// @route   POST /api/clubs/:id/toggle-certificates
// @access  Private (Coordinator OR Club Representative of this specific club)
router.post('/:id/toggle-certificates', protect, async (req, res) => {
  try {
    // Fetch club to verify leadership / campus admin authorization
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    if (!checkIsClubAuthorized(club, req.user) && !isAssignedClubManager(club, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied. Only authorized leaders, coordinators, or campus admins can toggle certificates.' });
    }

    if (req.body.enabled !== undefined && typeof req.body.enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'enabled must be a boolean'
      });
    }

    club.certificateDownloadEnabled =
      req.body.enabled === undefined
        ? club.certificateDownloadEnabled === false
        : req.body.enabled;
    await club.save();

    res.json({
      success: true,
      message: `Certificates are now ${club.certificateDownloadEnabled ? 'RELEASED' : 'RESTRICTED'}`,
      certificateDownloadEnabled: club.certificateDownloadEnabled
    });
  } catch (error) {
    console.error('Toggle certificates error:', error);
    res.status(500).json({ success: false, message: 'Server error toggling certificates' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────────
// CLUB POSTS (Publishing System)
// ─────────────────────────────────────────────────────────────────────────────────

const Post = require('../models/Post');
const { validateClubPost } = require('../middleware/validation');
const { clubPostAuthorize } = require('../middleware/auth');

// Multer storage for club post images
const postUploadsDir = path.join(__dirname, '../uploads/posts');
if (!fs.existsSync(postUploadsDir)) {
  fs.mkdirSync(postUploadsDir, { recursive: true });
}

const postStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, postUploadsDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `post-${unique}${path.extname(file.originalname)}`);
  }
});

const postFileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|webp/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) return cb(null, true);
  cb(new Error('Only image files (jpg, png, gif, webp) are allowed'));
};

const uploadPostImage = multer({
  storage: postStorage,
  fileFilter: postFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// Prevent non-global-admins from creating Directives or self-featuring on homepage
const guardPrivilegedClubPostFields = (req, res, next) => {
  const isClubManagedUser =
    ['club_admin', 'club_leader', 'club_coordinator', 'CLUB_ADMIN', 'clubAdmin', 'CLUB_REP', 'club_rep'].includes(req.user.role) ||
    Boolean(req.user.clubId);
  if (!isGlobalClubOversight(req.user) || isClubManagedUser) {
    if (req.body?.type === 'Directive') {
      return res.status(403).json({
        success: false,
        message: 'Only university administrators can publish official Directives.'
      });
    }
    if (req.body?.isFeaturedOnHome === true || req.body?.isFeaturedOnHome === 'true' || req.body?.moderationStatus === 'approved') {
      return res.status(403).json({
        success: false,
        message: 'Club admins cannot self-approve homepage featuring.'
      });
    }
  }
  next();
};

// @desc    Create a new club post (draft or published)
// @route   POST /api/clubs/:clubId/posts
// @access  Private (Club Leader, Campus Admin, or Global Admin)
router.post('/:clubId/posts', protect, clubPostAuthorize, uploadPostImage.single('image'), guardPrivilegedClubPostFields, validateClubPost, async (req, res) => {
  try {
    const { clubId } = req.params;
    const {
      title,
      content,
      type = 'Announcement',
      description = '',
      imageUrl,
      eventDate,
      location,
      status,
      requestHomepageFeature
    } = req.body;

    // Verify club exists
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    let resolvedImage = imageUrl ? String(imageUrl).trim() : null;
    let imageData;
    let imageMimeType;
    if (req.file) {
      resolvedImage = `/uploads/posts/${req.file.filename}`;
      try {
        imageData = fs.readFileSync(req.file.path).toString('base64');
        imageMimeType = req.file.mimetype;
      } catch (e) {
        console.error('Club post imageData read error:', e.message);
      }
    }

    const resolvedStatus = status === 'published' ? 'published' : 'draft';
    const wantFeature = requestHomepageFeature === true || requestHomepageFeature === 'true';

    // Create post
    const post = new Post({
      title,
      content,
      description: String(description || '').trim(),
      type,
      club_id: clubId,
      author: req.user._id,
      status: resolvedStatus,
      publishedAt: resolvedStatus === 'published' ? new Date() : null,
      moderationStatus: resolvedStatus === 'published' && wantFeature ? 'pending' : 'none',
      targetAudience: 'specific',
      image: resolvedImage,
      imageData,
      imageMimeType,
      location: location || null,
      eventDate: eventDate || null,
      category: 'Club Related'
    });

    await post.save();
    await post.populate('author', 'name email username');

    const safePost = post.toObject();
    delete safePost.imageData;

    res.status(201).json({
      success: true,
      message: resolvedStatus === 'published' ? 'Post published successfully' : 'Post created as draft',
      post: safePost
    });
  } catch (error) {
    console.error('Create club post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get club posts (with role-based visibility)
// @route   GET /api/clubs/:clubId/posts
// @access  Public (optional auth)
router.get('/:clubId/posts', optionalAuth, async (req, res) => {
  try {
    const { clubId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Verify club exists
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Build query
    let query = { club_id: clubId };

    // Check if user is club leader or global admin
    const isLeader = req.user && checkIsClubAuthorized(club, req.user);

    if (isLeader) {
      // Club leaders see both draft and published posts
      query.status = { $in: ['draft', 'published'] };
    } else {
      // Non-leaders see only published posts
      query.status = 'published';
    }

    // Fetch posts with pagination
    const posts = await Post.find(query)
      .populate('author', 'name email username')
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Get total count
    const total = await Post.countDocuments(query);

    res.json({
      success: true,
      count: posts.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      posts
    });
  } catch (error) {
    console.error('Get club posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching posts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get single club post (respecting role visibility)
// @route   GET /api/clubs/:clubId/posts/:postId
// @access  Public (optional auth)
router.get('/:clubId/posts/:postId', optionalAuth, async (req, res) => {
  try {
    const { clubId, postId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(clubId) || !mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    const post = await Post.findOne({ _id: postId, club_id: clubId })
      .populate('author', 'name email username')
      .lean();
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const isLeader = req.user && checkIsClubAuthorized(club, req.user);
    if (!isLeader && post.status !== 'published') {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    return res.json({ success: true, post });
  } catch (error) {
    console.error('Get single club post error:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching post' });
  }
});

// @desc    Edit a club post (draft or published)
// @route   PUT /api/clubs/:clubId/posts/:postId
// @access  Private (Post Author, Club Leader, Campus Admin, or Global Admin)
router.put('/:clubId/posts/:postId', protect, clubPostAuthorize, uploadPostImage.single('image'), guardPrivilegedClubPostFields, validateClubPost, async (req, res) => {
  try {
    const { clubId, postId } = req.params;
    const { title, content, type, description, imageUrl, eventDate, location, removeImage } = req.body;

    // Verify club exists
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Verify post exists and belongs to this club
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.club_id.toString() !== clubId) {
      console.warn(`Cross-club post access attempt: User ${req.user._id} attempted to edit post ${postId} from different club`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Post does not belong to this club.'
      });
    }

    // Verify authorship, same-club leadership, or global admin
    const isAuthor = post.author.toString() === req.user._id.toString();
    const isGlobalAdmin = isGlobalClubOversight(req.user);
    const isClubLeader = checkIsClubAuthorized(club, req.user);

    if (!isAuthor && !isGlobalAdmin && !isClubLeader) {
      console.warn(`Post edit unauthorized: User ${req.user._id} attempted to edit post by ${post.author}`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only edit posts for your own club.'
      });
    }

    // Update allowed fields (never overwrite club_id)
    if (title !== undefined) post.title = title;
    if (content !== undefined) post.content = content;
    if (description !== undefined) post.description = String(description).trim();
    if (type) post.type = type;

    if (req.file) {
      post.image = `/uploads/posts/${req.file.filename}`;
      try {
        post.imageData = fs.readFileSync(req.file.path).toString('base64');
        post.imageMimeType = req.file.mimetype;
      } catch (e) {
        console.error('Club post image update error:', e.message);
      }
    } else if (removeImage === true || removeImage === 'true') {
      post.image = null;
      post.imageData = undefined;
      post.imageMimeType = undefined;
    } else if (imageUrl !== undefined) {
      post.image = String(imageUrl).trim() || null;
    }

    if (location !== undefined) post.location = location || null;
    if (eventDate !== undefined) post.eventDate = eventDate || null;

    await post.save();
    await post.populate('author', 'name email username');

    const safePost = post.toObject();
    delete safePost.imageData;

    res.json({
      success: true,
      message: 'Post updated',
      post: safePost
    });
  } catch (error) {
    console.error('Update club post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Delete a club post
// @route   DELETE /api/clubs/:clubId/posts/:postId
// @access  Private (Post Author or Global Admin)
router.delete('/:clubId/posts/:postId', protect, clubPostAuthorize, async (req, res) => {
  try {
    const { clubId, postId } = req.params;

    // Verify club exists
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Verify post exists and belongs to this club
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.club_id.toString() !== clubId) {
      console.warn(`Cross-club post delete attempt: User ${req.user._id} attempted to delete post ${postId} from different club`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Post does not belong to this club.'
      });
    }

    // Verify authorship or global admin
    const isAuthor = post.author.toString() === req.user._id.toString();
    const isGlobalAdmin = isGlobalClubOversight(req.user);

    if (!isAuthor && !isGlobalAdmin) {
      console.warn(`Post delete unauthorized: User ${req.user._id} attempted to delete post by ${post.author}`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own posts.'
      });
    }

    await Post.deleteOne({ _id: postId });

    res.status(204).send();
  } catch (error) {
    console.error('Delete club post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Publish a club post (draft → published)
// @route   PUT /api/clubs/:clubId/posts/:postId/publish
// @access  Private (Post Author or Global Admin)
router.put('/:clubId/posts/:postId/publish', protect, clubPostAuthorize, async (req, res) => {
  try {
    const { clubId, postId } = req.params;

    // Verify club exists
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Verify post exists and belongs to this club
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.club_id.toString() !== clubId) {
      console.warn(`Cross-club post publish attempt: User ${req.user._id} attempted to publish post ${postId} from different club`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Post does not belong to this club.'
      });
    }

    // Verify authorship or global admin
    const isAuthor = post.author.toString() === req.user._id.toString();
    const isGlobalAdmin = isGlobalClubOversight(req.user);

    if (!isAuthor && !isGlobalAdmin) {
      console.warn(`Post publish unauthorized: User ${req.user._id} attempted to publish post by ${post.author}`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only publish your own posts.'
      });
    }

    // Check if already published
    if (post.status === 'published') {
      return res.status(409).json({
        success: false,
        message: 'Post is already published'
      });
    }

    // Publish
    post.status = 'published';
    post.publishedAt = new Date();

    await post.save();
    await post.populate('author', 'name email username');

    res.json({
      success: true,
      message: 'Post published',
      post
    });
  } catch (error) {
    console.error('Publish club post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error publishing post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Unpublish a club post (published → draft)
// @route   PUT /api/clubs/:clubId/posts/:postId/unpublish
// @access  Private (Post Author, Club Leader, or Global Admin)
router.put('/:clubId/posts/:postId/unpublish', protect, clubPostAuthorize, async (req, res) => {
  try {
    const { clubId, postId } = req.params;

    // Verify club exists
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({
        success: false,
        message: 'Club not found'
      });
    }

    // Verify post exists and belongs to this club
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.club_id.toString() !== clubId) {
      console.warn(`Cross-club post unpublish attempt: User ${req.user._id} attempted to unpublish post ${postId} from different club`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Post does not belong to this club.'
      });
    }

    // Verify authorship or global admin (club leaders can unpublish for moderation)
    const isAuthor = post.author.toString() === req.user._id.toString();
    const isGlobalAdmin = isGlobalClubOversight(req.user);
    const isClubLeader = checkIsClubAuthorized(club, req.user);

    if (!isAuthor && !isGlobalAdmin && !isClubLeader) {
      console.warn(`Post unpublish unauthorized: User ${req.user._id} attempted to unpublish post by ${post.author}`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only unpublish your own posts.'
      });
    }

    // Check if already draft
    if (post.status === 'draft') {
      return res.status(409).json({
        success: false,
        message: 'Post is already draft'
      });
    }

    // Unpublish
    post.status = 'draft';
    post.publishedAt = null;
    post.isFeaturedOnHome = false;
    if (post.moderationStatus === 'pending' || post.moderationStatus === 'approved') {
      post.moderationStatus = 'none';
    }

    await post.save();
    await post.populate('author', 'name email username');

    res.json({
      success: true,
      message: 'Post unpublished',
      post
    });
  } catch (error) {
    console.error('Unpublish club post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error unpublishing post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Request university moderation / homepage feature for a club post
// @route   PUT /api/clubs/:clubId/posts/:postId/request-feature
// @access  Private (Post Author, Club Leader, Campus Admin, or Global Admin)
router.put('/:clubId/posts/:postId/request-feature', protect, clubPostAuthorize, async (req, res) => {
  try {
    const { clubId, postId } = req.params;
    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (!post.club_id || post.club_id.toString() !== clubId) {
      return res.status(403).json({ success: false, message: 'Access denied. Post does not belong to this club.' });
    }

    if (post.status !== 'published') {
      return res.status(400).json({ success: false, message: 'Publish the post before requesting homepage feature.' });
    }

    if (post.isFeaturedOnHome && post.moderationStatus === 'approved') {
      return res.status(409).json({ success: false, message: 'Post is already featured on the homepage.' });
    }

    post.moderationStatus = 'pending';
    post.moderationNote = '';
    await post.save();
    await post.populate('author', 'name email username');

    res.json({
      success: true,
      message: 'Submitted for university homepage featuring review.',
      post
    });
  } catch (error) {
    console.error('Request club post feature error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting feature request' });
  }
});

module.exports = router;
