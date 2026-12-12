const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const {
  protect,
  adminOnly,
  isSuperAdmin,
  MANAGED_CAMPUSES,
  normalizeCampus
} = require('../middleware/auth');
const bcrypt = require('bcryptjs');

const router = express.Router();

const canManageAccess = (user) =>
  user?.role === 'system_admin' ||
  (user?.role === 'platform_admin' && user.platformAdmin === true);

const accessManagementOnly = (req, res, next) => {
  if (canManageAccess(req.user)) return next();
  return res.status(403).json({
    success: false,
    message: 'Only a System Administrator can assign administrative roles or privileges.'
  });
};

// Emergency account inspection, unlocking, and password recovery are handled exclusively
// via the authenticated admin routes below (GET /:id, POST /:id/unlock, POST /:id/reset-password)
// and offline CLI scripts (utils/createAdmin.js). Unauthenticated recovery/debug routes removed.
// @desc    Create new user (admin)
// @route   POST /api/users
// @access  Private/Admin
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const { name, nameAm, username, email, password, role, managedCampus, department, year, isAdmin, phoneNumber } = req.body;
    const requestedRole = role || 'student';

    if ((requestedRole !== 'student' || isAdmin === true) && !canManageAccess(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only a System Administrator can assign administrative roles or privileges.'
      });
    }

    if (role === 'campus_admin' && !canManageAccess(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only a System Administrator can create Campus Admin accounts.'
      });
    }

    let resolvedManagedCampus = null;
    if (role === 'campus_admin') {
      const normalized = normalizeCampus(managedCampus);
      if (!normalized || !MANAGED_CAMPUSES.includes(normalized)) {
        return res.status(400).json({
          success: false,
          message: `Invalid managedCampus. Must be one of: ${MANAGED_CAMPUSES.join(', ')}`
        });
      }
      resolvedManagedCampus = normalized;
    }

    // Check if user exists
    const userExists = await User.findOne({
      $or: [{ username }, { email }]
    });

    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this username or email'
      });
    }

    // Create user with provided fields
    const user = await User.create({
      name,
      username,
      email,
      password, // Will be hashed by pre-save hook
      role: requestedRole,
      managedCampus: resolvedManagedCampus,
      department,
      year,
      nameAm,
      isAdmin: role === 'campus_admin' ? false : (isAdmin || false),
      phoneNumber,
      isActive: true, // Default to active when created by admin
      studentId: username // Usually same as username for students
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        managedCampus: user.managedCampus || null,
        department: user.department,
        year: user.year,
        isAdmin: user.isAdmin
      }
    });
  } catch (error) {
    console.error('Create user error:', error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: messages
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Server error creating user'
    });
  }
});

// @desc    Public dashboard statistics (for student dashboard)
// @route   GET /api/users/public-stats
// @access  Public
router.get('/public-stats', async (req, res) => {
  try {
    const activeStudents = await User.countDocuments({ role: 'student', isActive: true });
    const totalStudents = await User.countDocuments({ role: 'student' });
    res.json({
      success: true,
      active: activeStudents,
      total: totalStudents
    });
  } catch (error) {
    console.error('Get public user stats error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching user statistics' });
  }
});

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const { search, role, department, year } = req.query;

    // Build query
    let query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } } // Added username search
      ];
    }

    if (role) query.role = role;
    if (department) query.department = department;
    if (year) query.year = year;

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(query);

    return res.json({
      success: true,
      count: users.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      users
    });
  } catch (error) {
    console.error('Get users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching users'
    });
  }
});

// @desc    Get user statistics
// @route   GET /api/users/stats/overview
// @access  Private/Admin
router.get('/stats/overview', protect, adminOnly, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const adminUsers = await User.countDocuments({ isAdmin: true });
    const studentUsers = await User.countDocuments({ role: 'student' });
    const moderatorUsers = await User.countDocuments({ role: 'moderator' });

    // Users by department
    const usersByDepartment = await User.aggregate([
      { $match: { department: { $exists: true, $ne: null } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Users by year
    const usersByYear = await User.aggregate([
      { $match: { year: { $exists: true, $ne: null } } },
      { $group: { _id: '$year', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    // Recent registrations (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentRegistrations = await User.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Users by status
    const lockedUsers = await User.countDocuments({ isLocked: true });
    const inactiveUsers = await User.countDocuments({ isActive: false });

    return res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        adminUsers,
        studentUsers,
        moderatorUsers,
        lockedUsers,
        inactiveUsers,
        recentRegistrations,
        usersByDepartment,
        usersByYear
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching user statistics'
    });
  }
});

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private/Admin
router.get('/:id', protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = await User.findById(req.params.id)
      .select('-password')
      .lean(); // Use lean for better performance

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    return res.json({
      success: true,
      user
    });
  } catch (error) {
    console.error('Get user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching user'
    });
  }
});

// @desc    Update current user password
// @route   PUT /api/users/update-password
// @access  Private
router.put('/update-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current and new password'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters'
      });
    }

    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash new password using bcrypt.hash(newPassword, 10)
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Update password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating password'
    });
  }
});

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private/Admin
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const { name, nameAm, email, role, managedCampus, department, year, isActive, isAdmin, phoneNumber, address } = req.body;

    const user = await User.findById(req.params.id).lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const roleChanged = role !== undefined && role !== user.role;
    const adminPrivilegeChanged = typeof isAdmin === 'boolean' && isAdmin !== user.isAdmin;
    if ((roleChanged || adminPrivilegeChanged) && !canManageAccess(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only a System Administrator can assign administrative roles or privileges.'
      });
    }

    // Check if email is being changed and if it already exists
    if (email && email !== user.email) {
      const existingUser = await User.findOne({ email, _id: { $ne: req.params.id } });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    const updateFields = {};
    if (name) updateFields.name = name;
    if (email) updateFields.email = email;
    if (role) updateFields.role = role;
    if (department) updateFields.department = department;
    if (year) updateFields.year = year;
    if (phoneNumber) updateFields.phoneNumber = phoneNumber;
    if (address) updateFields.address = address;
    if (typeof isActive === 'boolean') updateFields.isActive = isActive;
    if (typeof isAdmin === 'boolean') updateFields.isAdmin = isAdmin;
    if (nameAm !== undefined) updateFields.nameAm = nameAm;

    const targetRole = role || user.role;
    if (role === 'campus_admin' || managedCampus !== undefined || user.role === 'campus_admin') {
      if (!canManageAccess(req.user)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only Super Admin can manage Campus Admin assignments.'
        });
      }
      if (targetRole === 'campus_admin') {
        const normalized = normalizeCampus(managedCampus !== undefined ? managedCampus : user.managedCampus);
        if (!normalized || !MANAGED_CAMPUSES.includes(normalized)) {
          return res.status(400).json({
            success: false,
            message: `Invalid managedCampus. Must be one of: ${MANAGED_CAMPUSES.join(', ')}`
          });
        }
        updateFields.managedCampus = normalized;
        updateFields.isAdmin = false;
      } else if (role) {
        updateFields.managedCampus = null;
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true, runValidators: true }
    ).select('-password');

    return res.json({
      success: true,
      message: 'User updated successfully',
      user: {
        id: updatedUser._id,
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        managedCampus: updatedUser.managedCampus || null,
        department: updatedUser.department,
        year: updatedUser.year,
        phoneNumber: updatedUser.phoneNumber,
        address: updatedUser.address,
        isActive: updatedUser.isActive,
        isAdmin: updatedUser.isAdmin,
        username: updatedUser.username,
        studentId: updatedUser.studentId
      }
    });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating user'
    });
  }
});

// @desc    Assign or revoke Campus Admin role and managedCampus (System Administrator only)
// @route   PATCH /api/users/:id/campus-admin
// @access  Private/Super Admin
router.patch('/:id/campus-admin', protect, accessManagementOnly, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format'
      });
    }

    const { assign = true, managedCampus, fallbackRole = 'student' } = req.body;
    const updateFields = {};

    if (assign === false) {
      const safeFallback =
        ['student', 'club_leader', 'clubs_coordinator'].includes(fallbackRole)
          ? fallbackRole
          : 'student';
      updateFields.role = safeFallback;
      updateFields.managedCampus = null;
      updateFields.isAdmin = false;
    } else {
      const normalized = normalizeCampus(managedCampus);
      if (!normalized || !MANAGED_CAMPUSES.includes(normalized)) {
        return res.status(400).json({
          success: false,
          message: `managedCampus must be one of: ${MANAGED_CAMPUSES.join(', ')}`
        });
      }
      updateFields.role = 'campus_admin';
      updateFields.managedCampus = normalized;
      updateFields.isAdmin = false;
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true, runValidators: false }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    return res.json({
      success: true,
      message:
        assign === false
          ? `Revoked Campus Admin privileges for ${updatedUser.name}`
          : `Assigned ${updatedUser.name} as Campus Admin for ${updatedUser.managedCampus}`,
      user: updatedUser
    });
  } catch (error) {
    console.error('Assign campus-admin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating Campus Admin role'
    });
  }
});

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private/Admin
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deleting themselves
    if (user._id.toString() === (req.user._id || req.user.id).toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete your own account'
      });
    }

    if (
      user.role === 'campus_admin' &&
      (req.user.role === 'campus_admin' || !isSuperAdmin(req.user))
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Super Admin can delete Campus Admin accounts.'
      });
    }

    await User.findByIdAndDelete(req.params.id);

    return res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting user'
    });
  }
});


// @desc    Reset user password (admin)
// @route   POST /api/users/:id/reset-password
// @access  Private/Admin
router.post('/:id/reset-password', protect, adminOnly, async (req, res) => {
  try {
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters'
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Reset password with bcrypt hash
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error resetting password'
    });
  }
});

// @desc    Unlock user account
// @route   POST /api/users/:id/unlock
// @access  Private/Admin
router.post('/:id/unlock', protect, adminOnly, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Unlock account
    user.loginAttempts = 0;
    user.isLocked = false;
    user.lockUntil = undefined;
    await user.save();

    return res.json({
      success: true,
      message: 'User account unlocked successfully'
    });
  } catch (error) {
    console.error('Unlock user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error unlocking user account'
    });
  }
});

module.exports = router;