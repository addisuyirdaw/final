const mongoose = require('mongoose');

const institutionAdminAssignmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      required: true,
      enum: ['platform_admin', 'institution_admin', 'campus_admin', 'club_admin'],
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
      index: true,
    },
    organizationUnitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrganizationUnit',
      default: null,
    },
    clubId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Club',
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

institutionAdminAssignmentSchema.pre('validate', async function validateAssignmentScope() {
  if (this.role === 'platform_admin') {
    if (this.institutionId || this.organizationUnitId || this.clubId) {
      this.invalidate('institutionId', 'Platform administrator assignments must be global');
    }
    return;
  }

  if (!this.institutionId) {
    this.invalidate('institutionId', 'Institution-scoped assignments require an institution');
  }
  if (this.role === 'campus_admin' && !this.organizationUnitId) {
    this.invalidate('organizationUnitId', 'Campus administrator assignments require an organization unit');
  }
  if (this.role === 'club_admin' && !this.clubId) {
    this.invalidate('clubId', 'Club administrator assignments require a club');
  }
  if (this.role === 'institution_admin' && (this.organizationUnitId || this.clubId)) {
    this.invalidate('organizationUnitId', 'Institution administrator assignments cannot be narrowed to a child scope');
  }

  if (!this.institutionId) return;
  const User = mongoose.model('User');
  const assignedUser = await User.findById(this.userId).select('institutionId');
  if (!assignedUser) {
    this.invalidate('userId', 'Administrator assignment must reference an existing user');
  } else if (
    assignedUser.institutionId &&
    !assignedUser.institutionId.equals(this.institutionId)
  ) {
    this.invalidate('userId', 'Administrator assignment cannot reference a user from another institution');
  } else if (!assignedUser.institutionId) {
    const Institution = mongoose.model('Institution');
    const institution = await Institution.findById(this.institutionId).select('code');
    if (!institution || institution.code !== 'DBU') {
      this.invalidate('userId', 'Unclassified users can only be assigned within the legacy DBU institution');
    }
  }
  if (this.role === 'campus_admin' && this.organizationUnitId) {
    const OrganizationUnit = mongoose.model('OrganizationUnit');
    const unit = await OrganizationUnit.findOne({
      _id: this.organizationUnitId,
      institutionId: this.institutionId,
      type: 'campus',
      isActive: true,
    });
    if (!unit) this.invalidate('organizationUnitId', 'Campus assignment must reference an active campus in the same institution');
  }
  if (this.role === 'club_admin' && this.clubId) {
    const Club = mongoose.model('Club');
    const club = await Club.findOne({ _id: this.clubId, institutionId: this.institutionId });
    if (!club) this.invalidate('clubId', 'Club assignment must reference a club in the same institution');
  }
});

institutionAdminAssignmentSchema.index({
  userId: 1,
  role: 1,
  institutionId: 1,
  organizationUnitId: 1,
  clubId: 1,
  isActive: 1,
});

module.exports = mongoose.model('InstitutionAdminAssignment', institutionAdminAssignmentSchema);
