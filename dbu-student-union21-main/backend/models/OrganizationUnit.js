const mongoose = require('mongoose');
const tenantOwnedPlugin = require('../utils/tenantOwnedPlugin');

const organizationUnitSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      required: true,
      index: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrganizationUnit',
      default: null,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['campus', 'college', 'faculty', 'school', 'department', 'program', 'tvet_trade'],
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

organizationUnitSchema.index({ institutionId: 1, code: 1 }, { unique: true });
organizationUnitSchema.index({ institutionId: 1, parentId: 1, type: 1 });
organizationUnitSchema.plugin(tenantOwnedPlugin);

module.exports = mongoose.model('OrganizationUnit', organizationUnitSchema);
