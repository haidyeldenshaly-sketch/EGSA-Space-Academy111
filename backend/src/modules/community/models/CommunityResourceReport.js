const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const communityReportSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: ['MESSAGE', 'DISCUSSION', 'COMMENT', 'ANNOUNCEMENT', 'RESOURCE'],
      required: true,
    },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    targetAuthorEmail: { type: String, default: '' },
    targetAuthorName: { type: String, default: '' },
    targetPreview: { type: String, default: '', maxlength: 500 },
    reporterEmail: { type: String, required: true, lowercase: true, trim: true },
    reporterName: { type: String, required: true, trim: true },
    reporterRole: { type: String, enum: ['student', 'instructor', 'admin'], required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    details: { type: String, default: '', trim: true, maxlength: 1500 },
    status: {
      type: String,
      enum: ['PENDING', 'RESOLVED_REMOVED', 'DISMISSED'],
      default: 'PENDING',
      index: true,
    },
    reviewedByEmail: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: '' },
  },
  { timestamps: true }
);

communityReportSchema.index({ status: 1, createdAt: -1 });

const conn = getAdminConn();
module.exports = conn.models.CommunityReport || conn.model('CommunityReport', communityReportSchema);
