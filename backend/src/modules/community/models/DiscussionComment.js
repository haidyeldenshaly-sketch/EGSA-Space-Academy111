const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const reactionSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true },
    type: { type: String, enum: ['helpful', 'like', 'insightful'], default: 'helpful' },
  },
  { _id: false }
);

const discussionCommentSchema = new mongoose.Schema(
  {
    discussion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GroupDiscussion',
      required: true,
      index: true,
    },
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    parentCommentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscussionComment',
      default: null,
    },
    authorEmail: { type: String, required: true, lowercase: true, trim: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, enum: ['student', 'instructor', 'admin'], required: true },
    authorAvatar: { type: String, default: '' },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    reactions: { type: [reactionSchema], default: [] },
    mentions: { type: [String], default: [] },
    isAccepted: { type: Boolean, default: false },
    isModerated: { type: Boolean, default: false },
    moderatedReason: { type: String, default: '' },
    moderatedBy: { type: String, default: '' },
    moderatedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

discussionCommentSchema.index({ discussion: 1, createdAt: 1 });

const conn = getAdminConn();
module.exports = conn.models.DiscussionComment || conn.model('DiscussionComment', discussionCommentSchema);
