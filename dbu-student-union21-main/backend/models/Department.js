const mongoose = require('mongoose');
const tenantOwnedPlugin = require('../utils/tenantOwnedPlugin');

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

departmentSchema.plugin(tenantOwnedPlugin);
departmentSchema.index({ institutionId: 1, name: 1 });

module.exports = mongoose.model('Department', departmentSchema);
