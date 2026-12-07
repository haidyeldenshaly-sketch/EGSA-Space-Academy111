const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const communityAnnouncementSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 6000 },
    category: {
      type: String,
      enum: ['SCHEDULE', 'DEADLINE', 'EXAM', 'INSTRUCTION', 'REMINDER'],
      default: 'INSTRUCTION',
    },
    priority: {
      type: String,
      enum: ['NORMAL', 'IMPORTANT', 'URGENT'],
      default: 'IMPORTANT',
    },
    isPinned: { type: Boolean, default: true },
    authorEmail: { type: String, required: true, lowercase: true, trim: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, enum: ['instructor', 'admin'], required: true },
    authorAvatar: { type: String, default: '' },
    isModerated: { type: Boolean, default: false },
    moderatedReason: { type: String, default: '' },
    moderatedBy: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

communityAnnouncementSchema.index({ community: 1, isPinned: -1, createdAt: -1 });

const conn = getAdminConn();
module.exports = conn.models.CommunityAnnouncement || conn.model('CommunityAnnouncement', communityAnnouncementSchema);
