const mongoose = require('mongoose');
const tenantOwnedPlugin = require('../utils/tenantOwnedPlugin');

const activityReportSchema = new mongoose.Schema({
  club: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Club',
    required: true
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  title: {
    type: String,
    required: [true, 'Please provide a title for the activity report'],
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Please provide a description of the activity'],
    trim: true,
    maxlength: [2000, 'Description cannot be more than 2000 characters']
  },
  date: {
    type: Date,
    required: [true, 'Please provide the date of the activity']
  },
  photos: [{
    type: String
  }],
  documentUrl: {
    type: String
  },
  fileUrl: {
    type: String
  },
  fileData: {
    type: String,
    select: false
  },
  fileName: {
    type: String
  },
  fileMimeType: {
    type: String
  },
  status: {
    type: String,
    enum: ['DRAFT', 'PENDING_MANAGER', 'PENDING_REVIEW', 'RETURNED', 'PUBLISHED', 'APPROVED'],
    default: 'PENDING_REVIEW'
  },
  feedback: {
    type: String,
    trim: true
  },
  coordinatorFeedback: {
    type: String,
    trim: true
  },
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reportType: {
    type: String,
    enum: ['ACTIVITY', 'ANNUAL_REPORT', 'DOCUMENT', 'ADMIN_REQUEST'],
    default: 'ACTIVITY'
  },
  objectives: [{
    type: String
  }],
  results: {
    type: String
  },
  outcomes: [{
    description: String,
    indicator: String,
    target: String,
    achieved: String
  }],
  challenges: {
    type: String
  },
  lessonsLearned: {
    type: String
  },
  followUpActions: [{
    type: String
  }],
  participantFeedback: {
    method: String,
    responseCount: Number,
    satisfactionSummary: String,
    notableFeedback: String,
    improvementSuggestions: String
  }
}, {
  timestamps: true
});

// Index for better query performance
activityReportSchema.index({ club: 1, status: 1 });
activityReportSchema.index({ status: 1 });
activityReportSchema.index({ submittedBy: 1 });

activityReportSchema.plugin(tenantOwnedPlugin);
activityReportSchema.index({ institutionId: 1, club: 1, status: 1 });

module.exports = mongoose.model('ActivityReport', activityReportSchema);
