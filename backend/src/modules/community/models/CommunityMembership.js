const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const membershipHistorySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    reason: { type: String, default: '' },
    actorEmail: { type: String, default: 'system' },
    actorRole: { type: String, default: 'system' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const communityMembershipSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    fullName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    memberRole: {
      type: String,
      enum: ['student', 'instructor', 'admin'],
      required: true,
      index: true,
    },
    studentUserId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    instructorUserId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    adminUserId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    enrollmentId: { type: String, default: '' },
    sourceStatus: {
      type: String,
      enum: ['ELIGIBLE', 'INELIGIBLE'],
      default: 'ELIGIBLE',
    },
    manualOverride: {
      type: String,
      enum: ['NONE', 'GRANTED', 'REVOKED'],
      default: 'NONE',
    },
    isActive: { type: Boolean, default: true, index: true },
    lastReadAt: { type: Date, default: Date.now },
    joinedAt: { type: Date, default: Date.now },
    revokedAt: { type: Date, default: null },
    history: { type: [membershipHistorySchema], default: [] },
  },
  { timestamps: true }
);

communityMembershipSchema.index({ community: 1, email: 1 }, { unique: true });
communityMembershipSchema.index({ email: 1, isActive: 1 });
communityMembershipSchema.index({ studentUserId: 1, isActive: 1 });
communityMembershipSchema.index({ instructorUserId: 1, isActive: 1 });

const conn = getAdminConn();
module.exports = conn.models.CommunityMembership || conn.model('CommunityMembership', communityMembershipSchema);
