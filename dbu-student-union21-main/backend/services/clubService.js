const Club = require('../models/Club');
const User = require('../models/User');
const { sendMemberApprovalEmail } = require('../utils/emailService');

class ClubService {
  /**
   * Joins a club for the authenticated user.
   * @param {string} clubId - The ID of the club to join.
   * @param {Object} authUser - The authenticated user object (e.g., req.user).
   * @param {Object} joinDetails - Details provided in the join request.
   * @param {string} joinDetails.fullName
   * @param {string} joinDetails.department
   * @param {string} joinDetails.year
   * @param {string} joinDetails.background
   * @returns {Object} Result indicating success, autoApproved status, message, and statusCode.
   */
  async joinClub(clubId, authUser, joinDetails) {
    if (!authUser) {
      return {
        success: false,
        statusCode: 401,
        message: 'Please sign in with your student account to apply for club membership.'
      };
    }

    if (authUser.role !== 'student' || authUser.isAdmin === true) {
      return {
        success: false,
        statusCode: 403,
        message: 'Only student accounts can apply for club membership.'
      };
    }

    const { 
      contact, 
      phone, 
      email, 
      background, 
      applicationData 
    } = (joinDetails || {});

    if (
      applicationData !== undefined &&
      applicationData !== null &&
      (typeof applicationData !== 'object' || Array.isArray(applicationData))
    ) {
      return {
        success: false,
        statusCode: 400,
        message: 'Application answers must be submitted as an object.'
      };
    }

    const club = await Club.findById(clubId);
    if (!club) {
      return {
        success: false,
        statusCode: 404,
        message: 'Club not found'
      };
    }

    if (club.status !== 'active') {
      return {
        success: false,
        statusCode: 400,
        message: 'Cannot join inactive club'
      };
    }

    const isRotaract = Boolean(
      (club.name && /rotaract/i.test(club.name)) ||
      (club.description && /rotaract/i.test(club.description))
    );

    const resolvedFullName = String(authUser.name || '').trim();
    const resolvedDepartment = String(authUser.department || '').trim();
    const resolvedYear = String(authUser.year || '').trim();
    const resolvedStudentId = String(authUser.username || '').trim();
    let resolvedPhone = String(authUser.phoneNumber || authUser.phone || phone || applicationData?.phone || '').trim();
    let resolvedEmail = String(authUser.email || email || applicationData?.email || '').trim().toLowerCase();
    const resolvedContact = String(contact || resolvedPhone || resolvedEmail || '').trim();

    if (!resolvedEmail && resolvedContact.includes('@')) {
      resolvedEmail = resolvedContact.toLowerCase();
    }
    if (!resolvedPhone && resolvedContact && !resolvedContact.includes('@')) {
      resolvedPhone = resolvedContact;
    }

    if (!resolvedFullName || !resolvedStudentId || !resolvedDepartment || !resolvedYear) {
      return {
        success: false,
        statusCode: 400,
        message: 'Complete your student profile with your name, student ID, department, and academic year before applying.'
      };
    }

    const resolvedBackground = (background || applicationData?.motivation || 'Applied to join the club').trim();

    if (isRotaract) {
      if (!applicationData || typeof applicationData !== 'object' || Array.isArray(applicationData)) {
        return {
          success: false,
          statusCode: 400,
          message: 'Rotaract application answers are required.'
        };
      }

      // Validate key recruitment questionnaire requirements
      const requiredFields = [
        { key: 'gender', label: 'Gender' },
        { key: 'age', label: 'Age' },
        { key: 'phone', label: 'Phone number' },
        { key: 'telegram', label: 'Telegram username' },
        { key: 'institution', label: 'University/Institution' },
        { key: 'knowledge', label: 'What you know about Rotaract club' },
        { key: 'motivation', label: 'Why you want to join the Rotaract club' },
        { key: 'expectations', label: 'What you hope to gain' },
        { key: 'contribution', label: 'How you can contribute' },
        { key: 'willingToParticipate', label: 'Willingness to participate in meetings' },
        { key: 'timeCommitment', label: 'Dedicated weekly time commitment' }
      ];

      for (const field of requiredFields) {
        if (!applicationData[field.key] || !String(applicationData[field.key]).trim()) {
          return {
            success: false,
            statusCode: 400,
            message: `Rotaract recruitment requirement missing: ${field.label}`
          };
        }
      }

      const age = Number(applicationData.age);
      if (!Number.isFinite(age) || age < 15) {
        return {
          success: false,
          statusCode: 400,
          message: 'Rotaract recruitment requirement missing: provide a valid Age.'
        };
      }

      if (
        !Array.isArray(applicationData.interestedAreas) ||
        applicationData.interestedAreas.length === 0 ||
        applicationData.interestedAreas.some((area) => !String(area || '').trim())
      ) {
        return {
          success: false,
          statusCode: 400,
          message: 'Rotaract recruitment requirement missing: select at least one Area of Interest.'
        };
      }

      if (
        applicationData.volunteerExperience === 'Yes' &&
        !String(applicationData.volunteerDetails || '').trim()
      ) {
        return {
          success: false,
          statusCode: 400,
          message: 'Rotaract recruitment requirement missing: describe your Volunteer Experience.'
        };
      }
    }

    const targetUser = authUser;
    const authenticatedUserId = String(authUser._id || authUser.id || '');
    if (!authenticatedUserId) {
      return {
        success: false,
        statusCode: 401,
        message: 'Your student account could not be verified. Please sign in again.'
      };
    }

    const savedApplicationData = applicationData
      ? {
          ...applicationData,
          fullName: resolvedFullName,
          studentId: resolvedStudentId,
          department: resolvedDepartment,
          year: resolvedYear
        }
      : null;
    if (savedApplicationData) {
      delete savedApplicationData.user;
    }

    const memberOwnerId = (member) =>
      member.user ? String(member.user._id || member.user) : '';
    const existingMember = club.members.find(
      (member) => memberOwnerId(member) === authenticatedUserId
    );

    if (!existingMember) {
      const normalizeIdentity = (value) => String(value || '').trim().toLowerCase();
      // Contact values can reveal a collision, but never establish ownership.
      const contactValues = new Set(
        [
          authUser.email,
          authUser.phoneNumber,
          authUser.phone,
          contact,
          phone,
          email,
          applicationData?.phone,
          applicationData?.email,
          resolvedContact,
          resolvedPhone,
          resolvedEmail
        ]
          .map(normalizeIdentity)
          .filter(Boolean)
      );
      const authenticatedStudentId = normalizeIdentity(authUser.username);
      const conflictingMember = club.members.find((member) => {
        const memberStudentIds = [
          member.studentId,
          member.applicationData?.studentId
        ].map(normalizeIdentity);
        const memberContactValues = [
          member.phone,
          member.email,
          member.contact,
          member.applicationData?.phone,
          member.applicationData?.email
        ]
          .map(normalizeIdentity)
          .filter(Boolean);

        return (
          (authenticatedStudentId && memberStudentIds.includes(authenticatedStudentId)) ||
          memberContactValues.some((value) => contactValues.has(value))
        );
      });

      if (conflictingMember) {
        return {
          success: false,
          statusCode: 409,
          message: 'An existing membership record matches information on this application but cannot be safely linked to your account. Please contact the club administrator to resolve it.'
        };
      }
    }

    if (existingMember) {
      if (existingMember.status === 'pending') {
        return {
          success: false,
          statusCode: 400,
          message: 'An application with these student details is already pending approval for this club.'
        };
      }
      if (existingMember.status === 'approved') {
        return {
          success: false,
          statusCode: 400,
          message: 'This student is already an approved member of this club.'
        };
      }
    }

    const isAutoApprove = Boolean(targetUser && !isRotaract && club.requireApproval === false);
    const memberStatus = isAutoApprove ? 'approved' : 'pending';

    if (existingMember && (existingMember.status === 'rejected' || existingMember.status === 'withdrawn')) {
      existingMember.user = targetUser ? targetUser._id : existingMember.user || null;
      existingMember.studentId = resolvedStudentId || (targetUser ? targetUser.username : existingMember.studentId || '');
      existingMember.fullName = resolvedFullName;
      existingMember.department = resolvedDepartment;
      existingMember.year = resolvedYear;
      existingMember.contact = resolvedContact;
      existingMember.phone = resolvedPhone;
      existingMember.email = resolvedEmail;
      existingMember.background = resolvedBackground;
      existingMember.applicationData = savedApplicationData;
      existingMember.role = 'member';
      existingMember.status = memberStatus;
      existingMember.joinedAt = new Date();
      existingMember.approvedAt = isAutoApprove ? new Date() : undefined;
      existingMember.rejectedAt = undefined;
      existingMember.withdrawnAt = undefined;
      existingMember.rejectionReason = undefined;
    } else {
      club.members.push({
        user: targetUser ? targetUser._id : null,
        studentId: resolvedStudentId || (targetUser ? targetUser.username : ''),
        fullName: resolvedFullName,
        department: resolvedDepartment,
        year: resolvedYear,
        contact: resolvedContact,
        phone: resolvedPhone,
        email: resolvedEmail,
        background: resolvedBackground,
        applicationData: savedApplicationData,
        role: 'member',
        status: memberStatus,
        joinedAt: new Date(),
        ...(isAutoApprove ? { approvedAt: new Date() } : {})
      });
    }

    await club.save();

    if (isAutoApprove && targetUser) {
      // Automatically add club to user's joinedClubs
      await User.findByIdAndUpdate(targetUser._id, {
        $addToSet: { joinedClubs: club._id }
      });

      // Send confirmation email asynchronously
      try {
        const recipientEmail = (targetUser && targetUser.email) ? targetUser.email : resolvedEmail;
        if (recipientEmail) {
          await sendMemberApprovalEmail(recipientEmail, resolvedFullName, club.name);
        }
      } catch (emailErr) {
        console.warn('Auto-approval email dispatch failed:', emailErr.message);
      }

      return {
        success: true,
        statusCode: 200,
        autoApproved: true,
        message: `Welcome to ${club.name}! Auto-approval is enabled, you have joined immediately.`
      };
    }

    return {
      success: true,
      statusCode: 200,
      autoApproved: false,
      message: isRotaract
        ? 'Rotaract recruitment application submitted successfully. Club leadership will verify your responses before approval.'
        : `Your membership application to ${club.name} has been submitted successfully! Club leaders will review your application.`
    };
  }
}

module.exports = new ClubService();
