const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const attachmentSchema = new mongoose.Schema(
  {
    attachmentId: { type: String, required: true },
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    filePath: { type: String, required: true },
    url: { type: String, required: true },
    isImage: { type: Boolean, default: false },
  },
  { _id: false }
);

const reactionSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true },
    type: { type: String, enum: ['helpful', 'like', 'insightful'], default: 'helpful' },
  },
  { _id: false }
);

const groupDiscussionSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 8000 },
    topic: {
      type: String,
      enum: ['QUESTION', 'IDEA', 'ASSIGNMENT', 'PROJECT', 'EXPLANATION'],
      default: 'QUESTION',
      index: true,
    },
    authorEmail: { type: String, required: true, lowercase: true, trim: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, enum: ['student', 'instructor', 'admin'], required: true },
    authorAvatar: { type: String, default: '' },
    attachments: { type: [attachmentSchema], default: [] },
    isPinned: { type: Boolean, default: false, index: true },
    isLocked: { type: Boolean, default: false },
    acceptedCommentId: { type: mongoose.Schema.Types.ObjectId, ref: 'DiscussionComment', default: null },
    reactions: { type: [reactionSchema], default: [] },
    mentions: { type: [String], default: [] },
    commentCount: { type: Number, default: 0 },
    lastActivityAt: { type: Date, default: Date.now },
    isModerated: { type: Boolean, default: false },
    moderatedReason: { type: String, default: '' },
    moderatedBy: { type: String, default: '' },
    moderatedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

groupDiscussionSchema.index({ community: 1, isPinned: -1, lastActivityAt: -1 });

const conn = getAdminConn();
module.exports = conn.models.GroupDiscussion || conn.model('GroupDiscussion', groupDiscussionSchema);
