const express = require('express');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const { protect, adminOnly, optionalAuth, isElevatedAdmin } = require('../middleware/auth');
const { validatePost } = require('../middleware/validation');

const router = express.Router();

const serializePublicPost = (post) => {
  const postData = post.toObject();
  if (postData.type === 'Directive') {
    postData.author = null;
    postData.comments = postData.comments.map(({ _id, content, createdAt }) => ({
      _id,
      content,
      createdAt
    }));
    postData.likes = postData.likes.map(({ likedAt }) => ({ likedAt }));
    postData.attendees = [];
  }
  return postData;
};

// @desc    Get all posts
// @route   GET /api/posts
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const canViewInternalAttribution = isElevatedAdmin(req.user);
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const { type, category, status, search, important, includeClubPosts, featuredOnly } = req.query;

    // Build query
    let query = {};
    const andConditions = [];

    // Only show published posts to non-admin users
    const isAdminCaller = Boolean(req.user && (req.user.isAdmin || ['admin', 'system_admin', 'council_president', 'council_secretary', 'clubs_coordinator', 'academic_affairs'].includes(req.user.role)));
    if (!isAdminCaller) {
      query.status = 'published';
    } else if (status) {
      query.status = status;
    }

    if (featuredOnly === 'true') {
      query.isFeaturedOnHome = true;
      query.moderationStatus = 'approved';
      query.status = 'published';
    } else if (!(isAdminCaller && includeClubPosts === 'true')) {
      // Keep university-level posts + explicitly approved featured club posts
      andConditions.push({
        $or: [
          { club_id: null },
          { club_id: { $exists: false } },
          { isFeaturedOnHome: true, moderationStatus: 'approved', status: 'published' }
        ]
      });
    }

    if (type) query.type = type;
    if (category) query.category = category;
    if (important === 'true') query.important = true;

    if (search) {
      andConditions.push({
        $or: [
          { title: { $regex: search, $options: 'i' } },
          { content: { $regex: search, $options: 'i' } }
        ]
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    let posts = await Post.find(query)
      .populate('author', canViewInternalAttribution ? 'name email role' : 'name -_id')
      .populate('club_id', 'name category campus logo')
      .populate('comments.user', 'name email')
      .populate('likes.user', 'name email')
      .sort({ isPinned: -1, date: -1, publishedAt: -1 })
      .skip(skip)
      .limit(limit);

    if (!canViewInternalAttribution) {
      posts = posts.map(serializePublicPost);
    }

    const total = await Post.countDocuments(query);

    return res.json({
      success: true,
      count: posts.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      posts,
      data: posts // Add data field for compatibility
    });
  } catch (error) {
    console.error('Get posts error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching posts'
    });
  }
});

// @desc    Get post statistics
// @route   GET /api/posts/stats/overview
// @access  Private/Admin
router.get('/stats/overview', protect, adminOnly, async (req, res) => {
  try {
    const totalPosts = await Post.countDocuments();
    const publishedPosts = await Post.countDocuments({ status: 'published' });
    const draftPosts = await Post.countDocuments({ status: 'draft' });
    const pinnedPosts = await Post.countDocuments({ isPinned: true });

    // Posts by type
    const postsByType = await Post.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Posts by category
    const postsByCategory = await Post.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Total views and engagement
    const engagementStats = await Post.aggregate([
      {
        $group: {
          _id: null,
          totalViews: { $sum: '$views' },
          totalLikes: { $sum: { $size: '$likes' } },
          totalComments: { $sum: { $size: '$comments' } }
        }
      }
    ]);

    // Recent posts (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentPosts = await Post.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    const popularPosts = await Post.find({ status: 'published' })
      .select('title views')
      .sort({ views: -1 })
      .limit(5);

    return res.json({
      success: true,
      stats: {
        totalPosts,
        publishedPosts,
        draftPosts,
        pinnedPosts,
        recentPosts,
        totalViews: engagementStats[0]?.totalViews || 0,
        totalLikes: engagementStats[0]?.totalLikes || 0,
        totalComments: engagementStats[0]?.totalComments || 0,
        postsByType,
        postsByCategory,
        popularPosts
      }
    });
  } catch (error) {
    console.error('Get post stats error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching post statistics'
    });
  }
});

// @desc    Get club posts moderation queue
// @route   GET /api/posts/moderation/queue
// @access  Private/Admin
router.get('/moderation/queue', protect, adminOnly, async (req, res) => {
  try {
    const { status } = req.query;
    const query = { club_id: { $ne: null } };

    if (status && status !== 'all') {
      if (['none', 'pending', 'approved', 'rejected'].includes(status)) {
        query.moderationStatus = status;
      }
    }

    const posts = await Post.find(query)
      .populate('author', 'name email username role')
      .populate('club_id', 'name category campus')
      .populate('moderatedBy', 'name email')
      .sort({ updatedAt: -1 })
      .limit(100);

    return res.json({
      success: true,
      count: posts.length,
      posts
    });
  } catch (error) {
    console.error('Moderation queue error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching moderation queue'
    });
  }
});

// @desc    Moderate a club post (approve feature, reject feature, unfeature, unpublish, restore publish)
// @route   PATCH /api/posts/:id/moderate
// @access  Private/Admin
router.patch('/:id/moderate', protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const { action, note = '' } = req.body;
    const validActions = ['approve_feature', 'reject_feature', 'unfeature', 'unpublish', 'restore_publish'];
    if (!validActions.includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid moderation action'
      });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const now = new Date();
    post.moderatedBy = req.user._id;
    post.moderatedAt = now;
    post.moderationNote = String(note || '').trim();

    if (action === 'approve_feature') {
      post.status = 'published';
      if (!post.publishedAt) post.publishedAt = now;
      post.moderationStatus = 'approved';
      post.isFeaturedOnHome = true;
      post.featuredAt = now;
    } else if (action === 'reject_feature') {
      post.moderationStatus = 'rejected';
      post.isFeaturedOnHome = false;
    } else if (action === 'unfeature') {
      post.moderationStatus = 'none';
      post.isFeaturedOnHome = false;
    } else if (action === 'unpublish') {
      post.status = 'draft';
      post.isFeaturedOnHome = false;
      post.moderationStatus = 'rejected';
    } else if (action === 'restore_publish') {
      post.status = 'published';
      if (!post.publishedAt) post.publishedAt = now;
      post.moderationStatus = 'none';
    }

    await post.save();
    await post.populate('author', 'name email username role');
    await post.populate('club_id', 'name category campus');
    await post.populate('moderatedBy', 'name email');

    return res.json({
      success: true,
      message: 'Moderation decision applied',
      post
    });
  } catch (error) {
    console.error('Moderate post error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error applying moderation'
    });
  }
});

// @desc    Get single post
// @route   GET /api/posts/:id
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const canViewInternalAttribution = isElevatedAdmin(req.user);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    const post = await Post.findById(req.params.id)
      .populate('author', canViewInternalAttribution ? 'name email role' : 'name -_id')
      .populate('comments.user', 'name email')
      .populate('likes.user', 'name email')
      .populate('attendees', 'name email studentId');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check if post is published for non-admin users
    if ((!req.user || !req.user.isAdmin) && post.status !== 'published') {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Increment views
    await post.incrementViews();

    return res.json({
      success: true,
      post: canViewInternalAttribution ? post : serializePublicPost(post)
    });
  } catch (error) {
    console.error('Get post error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching post'
    });
  }
});

// @desc    Create new post
// @route   POST /api/posts
// @access  Private/Admin
router.post('/', protect, adminOnly, validatePost, async (req, res) => {
  try {
    const {
      title,
      content,
      type,
      category,
      date,
      image,
      location,
      time,
      eventDate,
      important,
      expiryDate,
      targetAudience,
      tags,
      isPinned,
      scheduledFor
    } = req.body;

    console.log('Received post data:', req.body);
    console.log('User creating post:', req.user);
    const isAcademicAffairs = req.user.role === 'academic_affairs';
    const postData = {
      title,
      content,
      type,
      category: isAcademicAffairs ? 'Academic' : (category || 'General'),
      date: date ? new Date(date) : new Date(),
      author: req.user._id || req.user.id,
      image,
      tags: tags || []
    };

    // Event specific fields
    if (type === 'Event') {
      postData.location = location;
      postData.time = time;
      if (eventDate) postData.eventDate = new Date(eventDate);
    }

    // Announcement specific fields
    if (type === 'Announcement' || type === 'Directive') {
      postData.important = important || false;
      if (expiryDate) postData.expiryDate = new Date(expiryDate);
      postData.targetAudience = targetAudience || 'all';
    }

    // Admin only fields
    if (typeof isPinned === 'boolean') postData.isPinned = isPinned;
    if (scheduledFor) postData.scheduledFor = new Date(scheduledFor);

    console.log('Creating post with data:', postData);
    const post = await Post.create(postData);
    await post.populate('author', 'name email role');

    console.log('Post created successfully:', post);
    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      post
    });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Update post
// @route   PUT /api/posts/:id
// @access  Private/Admin
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const {
      title,
      content,
      category,
      image,
      location,
      time,
      eventDate,
      important,
      expiryDate,
      targetAudience,
      tags,
      status,
      isPinned
    } = req.body;

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Update basic fields
    if (title) post.title = title;
    if (content) post.content = content;

    // Category restriction for academic_affairs
    if (req.user.role === 'academic_affairs') {
      post.category = 'Academic';
    } else if (category) {
      post.category = category;
    }

    if (image) post.image = image;
    if (tags) post.tags = tags;
    if (status) post.status = status;
    if (typeof isPinned === 'boolean') post.isPinned = isPinned;

    // Event specific fields
    if (post.type === 'Event') {
      if (location) post.location = location;
      if (time) post.time = time;
      if (eventDate) post.eventDate = new Date(eventDate);
    }

    // Announcement specific fields
    if (post.type === 'Announcement' || post.type === 'Directive') {
      if (typeof important === 'boolean') post.important = important;
      if (expiryDate) post.expiryDate = new Date(expiryDate);
      if (targetAudience) post.targetAudience = targetAudience;
    }

    await post.save();
    await post.populate('author', 'name email role');

    return res.json({
      success: true,
      message: 'Post updated successfully',
      post
    });
  } catch (error) {
    console.error('Update post error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating post'
    });
  }
});

// @desc    Delete post
// @route   DELETE /api/posts/:id
// @access  Private/Admin
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Clean up corresponding carousel slide if this post has an image
    if (post.image) {
      try {
        const Carousel = require('../models/Carousel');
        const slide = await Carousel.findOne({ imageUrl: post.image });
        if (slide) {
          const path = require('path');
          const fs = require('fs');
          // Remove physical file
          const filePath = path.join(__dirname, '..', slide.imageUrl);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
          await slide.deleteOne();
          console.log(`🗑️ Deleted corresponding carousel slide for post image: ${post.image}`);
        }
      } catch (carouselErr) {
        console.error('Failed to clean up carousel slide:', carouselErr.message);
      }
    }

    await Post.findByIdAndDelete(req.params.id);

    return res.json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    console.error('Delete post error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting post'
    });
  }
});

// @desc    Like/Unlike post
// @route   POST /api/posts/:id/like
// @access  Private
router.post('/:id/like', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    const hasLiked = post.hasUserLiked(req.user.id);

    if (hasLiked) {
      // Unlike
      post.likes = post.likes.filter(like => like.user.toString() !== req.user.id);
    } else {
      // Like
      post.likes.push({ user: req.user.id });
    }

    await post.save();

    return res.json({
      success: true,
      message: hasLiked ? 'Post unliked' : 'Post liked',
      liked: !hasLiked,
      likeCount: post.likes.length
    });
  } catch (error) {
    console.error('Like post error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error liking post'
    });
  }
});

// @desc    Add comment to post
// @route   POST /api/posts/:id/comments
// @access  Private
router.post('/:id/comments', protect, async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Comment content is required'
      });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    const comment = {
      user: req.user.id,
      content: content.trim()
    };

    post.comments.push(comment);
    await post.save();
    await post.populate('comments.user', 'name email');

    const newComment = post.comments[post.comments.length - 1];

    return res.json({
      success: true,
      message: 'Comment added successfully',
      comment: newComment
    });
  } catch (error) {
    console.error('Add comment error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error adding comment'
    });
  }
});

// @desc    Register for event
// @route   POST /api/posts/:id/register
// @access  Private
router.post('/:id/register', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.type !== 'Event') {
      return res.status(400).json({
        success: false,
        message: 'This is not an event post'
      });
    }

    // Check if user is already registered
    const isRegistered = post.attendees.includes(req.user.id);
    if (isRegistered) {
      return res.status(400).json({
        success: false,
        message: 'You are already registered for this event'
      });
    }

    // Check if event is full
    if (post.maxAttendees && post.attendees.length >= post.maxAttendees) {
      return res.status(400).json({
        success: false,
        message: 'Event is full'
      });
    }

    post.attendees.push(req.user.id);
    await post.save();

    return res.json({
      success: true,
      message: 'Successfully registered for event',
      attendeeCount: post.attendees.length
    });
  } catch (error) {
    console.error('Register for event error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error registering for event'
    });
  }
});

module.exports = router;