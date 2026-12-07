const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const communityResourceSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    category: {
      type: String,
      enum: ['LECTURE_MATERIAL', 'REFERENCE_DOC', 'LAB_GUIDE', 'EXTERNAL_LINK', 'STUDENT_CONTRIBUTION'],
      default: 'REFERENCE_DOC',
    },
    resourceType: { type: String, enum: ['FILE', 'LINK'], required: true },
    url: { type: String, default: '' },
    file: {
      attachmentId: { type: String, default: '' },
      filename: { type: String, default: '' },
      originalName: { type: String, default: '' },
      mimetype: { type: String, default: '' },
      size: { type: Number, default: 0 },
      filePath: { type: String, default: '' },
      isImage: { type: Boolean, default: false },
    },
    contributorEmail: { type: String, required: true, lowercase: true, trim: true },
    contributorName: { type: String, required: true, trim: true },
    contributorRole: { type: String, enum: ['student', 'instructor', 'admin'], required: true },
    approvalStatus: {
      type: String,
      enum: ['APPROVED', 'PENDING', 'REJECTED'],
      default: 'APPROVED',
      index: true,
    },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '' },
    isModerated: { type: Boolean, default: false },
    moderatedReason: { type: String, default: '' },
    moderatedBy: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

communityResourceSchema.index({ community: 1, approvalStatus: 1, createdAt: -1 });

const conn = getAdminConn();
module.exports = conn.models.CommunityResource || conn.model('CommunityResource', communityResourceSchema);
