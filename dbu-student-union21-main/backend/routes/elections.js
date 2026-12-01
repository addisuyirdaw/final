const express = require('express');
const mongoose = require('mongoose');
const Election = require('../models/Election');
const User = require('../models/User');
const { protect, adminOnly, optionalAuth } = require('../middleware/auth');

const isUnionElectionAuthority = (user) => {
  if (!user) return false;
  // Union President (dbu10101020) carries isAdmin: true alongside role: 'president';
  // ordinary club presidents (role: 'president', isAdmin: false) must NEVER control union elections.
  return Boolean(
    user.role === 'council_president' ||
    user.role === 'electoral_admin' ||
    user.role === 'asmerach_committee' ||
    user.role === 'system_admin' ||
    (user.isAdmin === true && ['president', 'admin', 'system_admin', 'council_president'].includes(user.role))
  );
};
const { validateElection } = require('../middleware/validation');

const router = express.Router();

/* ===========================
   @desc    Get all elections
   @route   GET /api/elections
   @access  Public
=========================== */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const { status, type, search } = req.query;

    let query = {};

    // Show only public elections for non-admins
    if (!req.user || !req.user.isAdmin) query.isPublic = true;

    if (status) query.status = status;
    if (type) query.electionType = type;

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const elections = await Election.find(query)
      .select('-voters -candidates.voters')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Election.countDocuments(query);
    const now = new Date();

    // Update status and add canVote field
    for (let election of elections) {
      let needsUpdate = false;

      if (election.startDate > now && election.status !== 'upcoming') {
        election.status = 'upcoming';
        needsUpdate = true;
      } else if (election.startDate <= now && election.endDate > now && election.status !== 'active') {
        election.status = 'active';
        needsUpdate = true;
      } else if (election.endDate <= now && election.status !== 'completed') {
        election.status = 'completed';
        needsUpdate = true;
      }

      if (needsUpdate) await election.save();

      election.canVote = election.status === 'active'; // 👈 frontend flag
    }

    res.json({
      success: true,
      count: elections.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      elections,
      data: elections
    });
  } catch (error) {
    console.error('Get elections error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching elections' });
  }
});

/* ===========================
   @desc    Public dashboard statistics (for student dashboard)
   @route   GET /api/elections/public-stats
   @access  Private (any logged in user)
   NOTE: This route MUST be before /:id to avoid matching 'public-stats' as an ID
=========================== */
router.get('/public-stats', protect, async (req, res) => {
  try {
    const now = new Date();

    // Count active elections (startDate <= now && endDate > now)
    const activeElections = await Election.countDocuments({
      startDate: { $lte: now },
      endDate: { $gt: now },
      isPublic: true
    });

    // Count upcoming elections
    const upcomingElections = await Election.countDocuments({
      startDate: { $gt: now },
      isPublic: true
    });

    res.json({
      success: true,
      active: activeElections,
      upcoming: upcomingElections
    });
  } catch (error) {
    console.error('Get public election stats error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching election statistics' });
  }
});

/* ===========================
   @desc    Election statistics
   @route   GET /api/elections/stats/overview
   @access  Private/Admin
=========================== */
router.get('/stats/overview', protect, adminOnly, async (req, res) => {
  try {
    const totalElections = await Election.countDocuments();
    const activeElections = await Election.countDocuments({ status: 'active' });
    const upcomingElections = await Election.countDocuments({ status: 'upcoming' });
    const completedElections = await Election.countDocuments({ status: 'completed' });

    const electionsByType = await Election.aggregate([
      { $group: { _id: '$electionType', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const voteStats = await Election.aggregate([
      { $group: { _id: null, totalVotes: { $sum: '$totalVotes' }, avgTurnout: { $avg: '$turnoutPercentage' } } }
    ]);

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const recentElections = await Election.countDocuments({ createdAt: { $gte: ninetyDaysAgo } });

    res.json({
      success: true,
      stats: {
        totalElections,
        activeElections,
        upcomingElections,
        completedElections,
        recentElections,
        totalVotes: voteStats[0]?.totalVotes || 0,
        avgTurnout: Math.round(voteStats[0]?.avgTurnout || 0),
        electionsByType
      }
    });
  } catch (error) {
    console.error('Get election stats error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching election statistics' });
  }
});

/* ===========================
   @desc    Get single election
   @route   GET /api/elections/:id
   @access  Public
=========================== */
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    const election = await Election.findById(req.params.id)
      .select('-voters -candidates.voters')
      .populate('createdBy', 'name email role');

    if (!election) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    if ((!req.user || !req.user.isAdmin) && !election.isPublic) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    const now = new Date();
    let needsUpdate = false;

    if (election.startDate > now && election.status !== 'upcoming') {
      election.status = 'upcoming';
      needsUpdate = true;
    } else if (election.startDate <= now && election.endDate > now && election.status !== 'active') {
      election.status = 'active';
      needsUpdate = true;
    } else if (election.endDate <= now && election.status !== 'completed') {
      election.status = 'completed';
      needsUpdate = true;
    }

    if (needsUpdate) await election.save();

    const electionObj = election.toObject();
    electionObj.canVote = election.status === 'active';
    if (req.user) {
      const voterExists = await Election.exists({
        _id: election._id,
        'voters.user': req.user._id || req.user.id,
      });
      electionObj.hasVoted = Boolean(voterExists);
    }

    res.json({ success: true, election: electionObj });
  } catch (error) {
    console.error('Get election error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching election' });
  }
});

/* ===========================
   @desc    Create new election
   @route   POST /api/elections
   @access  Private/Admin
=========================== */
router.post('/', protect, adminOnly, validateElection, async (req, res) => {
  if (!isUnionElectionAuthority(req.user)) {
    return res.status(403).json({ success: false, message: 'Only the University President can authorize election cycles.' });
  }
  try {
    const { title, description, startDate, endDate, candidates, electionType, rules, isPublic } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);
    const now = new Date();

    if (start < now) {
      return res.status(400).json({ success: false, message: 'Start date cannot be in the past' });
    }
    if (end <= start) {
      return res.status(400).json({ success: false, message: 'End date must be after start date' });
    }

    const eligibleVoters = await User.countDocuments({ role: 'student', isActive: true });

    const electionData = {
      title,
      description,
      startDate: start,
      endDate: end,
      candidates: candidates || [],
      electionType: electionType || 'general',
      rules: rules || [],
      isPublic: isPublic !== false,
      eligibleVoters,
      createdBy: req.user._id || req.user.id
    };

    const election = await Election.create(electionData);
    await election.populate('createdBy', 'name email role');

    res.status(201).json({
      success: true,
      message: 'Election created successfully',
      election
    });
  } catch (error) {
    console.error('Create election error:', error);
    res.status(500).json({ success: false, message: 'Server error creating election' });
  }
});

/* ===========================
   @desc    Update election
   @route   PUT /api/elections/:id
   @access  Private/Admin
=========================== */
router.put('/:id', protect, adminOnly, async (req, res) => {
  if (!isUnionElectionAuthority(req.user)) {
    return res.status(403).json({ success: false, message: 'Only the University President can authorize election cycles.' });
  }
  try {
    const { title, description, startDate, endDate, candidates, rules, isPublic } = req.body;

    const election = await Election.findById(req.params.id);
    if (!election) return res.status(404).json({ success: false, message: 'Election not found' });

    if (['active', 'completed'].includes(election.status)) {
      return res.status(400).json({ success: false, message: 'Cannot update active or completed elections' });
    }

    if (startDate || endDate) {
      const start = new Date(startDate || election.startDate);
      const end = new Date(endDate || election.endDate);
      const now = new Date();

      if (start < now)
        return res.status(400).json({ success: false, message: 'Start date cannot be in the past' });
      if (end <= start)
        return res.status(400).json({ success: false, message: 'End date must be after start date' });

      election.startDate = start;
      election.endDate = end;
    }

    if (title) election.title = title;
    if (description) election.description = description;
    if (candidates) election.candidates = candidates;
    if (rules) election.rules = rules;
    if (typeof isPublic === 'boolean') election.isPublic = isPublic;

    await election.save();

    res.json({ success: true, message: 'Election updated successfully', election });
  } catch (error) {
    console.error('Update election error:', error);
    res.status(500).json({ success: false, message: 'Server error updating election' });
  }
});

/* ===========================
   @desc    Delete election
   @route   DELETE /api/elections/:id
   @access  Private/Admin
=========================== */
router.delete('/:id', protect, adminOnly, async (req, res) => {
  if (!isUnionElectionAuthority(req.user)) {
    return res.status(403).json({ success: false, message: 'Only the University President can authorize election cycles.' });
  }
  try {
    const election = await Election.findById(req.params.id);
    if (!election) return res.status(404).json({ success: false, message: 'Election not found' });

    if (election.status === 'active')
      return res.status(400).json({ success: false, message: 'Cannot delete active elections' });

    await Election.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Election deleted successfully' });
  } catch (error) {
    console.error('Delete election error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting election' });
  }
});

/* ===========================
   @desc    Vote in election
   @route   POST /api/elections/:id/vote
   @access  Private
=========================== */
router.post('/:id/vote', protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Election not found' });
    }

    const { candidateId } = req.body;
    if (!candidateId || !mongoose.Types.ObjectId.isValid(candidateId)) {
      return res.status(400).json({ success: false, message: 'Valid Candidate ID is required' });
    }

    if (req.user.isAdmin || ['admin', 'system_admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Administrators cannot vote' });
    }

    const election = await Election.findById(req.params.id).select('status startDate endDate candidates');
    if (!election) return res.status(404).json({ success: false, message: 'Election not found' });

    // Strict time-bound check
    const now = new Date();
    if (now < election.startDate || now > election.endDate) {
      return res.status(400).json({ success: false, message: 'This election is currently locked outside of the authorized time range.' });
    }

    if (election.status !== 'active') {
      return res.status(400).json({ success: false, message: 'Election is not active' });
    }

    const candidate = election.candidates.id(candidateId);
    if (!candidate) return res.status(400).json({ success: false, message: 'Invalid candidate' });

    const voterId = req.user._id || req.user.id;
    // Atomic update prevents double-voting race conditions, while storing an unlinked
    // opaque ObjectId preserves ballot secrecy without altering the existing schema.
    const updatedElection = await Election.findOneAndUpdate(
      {
        _id: election._id,
        status: 'active',
        startDate: { $lte: now },
        endDate: { $gte: now },
        'candidates._id': candidate._id,
        'voters.user': { $ne: voterId },
      },
      {
        $push: {
          voters: {
            user: voterId,
            candidate: new mongoose.Types.ObjectId(),
            votedAt: now,
          },
        },
        $inc: {
          'candidates.$.votes': 1,
          totalVotes: 1,
        },
      },
      { new: true }
    ).select('totalVotes');

    if (!updatedElection) {
      return res.status(400).json({ success: false, message: 'You have already voted or election is no longer active' });
    }

    await User.findByIdAndUpdate(voterId, {
      $addToSet: { votedElections: election._id }
    });

    res.json({
      success: true,
      message: 'Vote cast successfully',
      election: { id: election._id, totalVotes: updatedElection.totalVotes, hasVoted: true }
    });
  } catch (error) {
    console.error('Vote error:', error);
    res.status(500).json({ success: false, message: 'Server error casting vote' });
  }
});

/* ===========================
   @desc    Announce results
   @route   POST /api/elections/:id/announce
   @access  Private/Admin
=========================== */
router.post('/:id/announce', protect, adminOnly, async (req, res) => {
  if (!isUnionElectionAuthority(req.user)) {
    return res.status(403).json({ success: false, message: 'Only the University President can authorize election cycles.' });
  }
  try {
    const election = await Election.findById(req.params.id);
    if (!election) return res.status(404).json({ success: false, message: 'Election not found' });

    if (election.status !== 'completed')
      return res.status(400).json({ success: false, message: 'Can only announce completed elections' });

    election.resultsPublished = true;
    election.publishedAt = new Date();
    await election.save();

    res.json({
      success: true,
      message: 'Results announced successfully',
      winner: election.getWinner()
    });
  } catch (error) {
    console.error('Announce results error:', error);
    res.status(500).json({ success: false, message: 'Server error announcing results' });
  }
});

module.exports = router;

