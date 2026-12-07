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

const groupMessageSchema = new mongoose.Schema(
  {
    community: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CohortCommunity',
      required: true,
      index: true,
    },
    senderEmail: { type: String, required: true, lowercase: true, trim: true },
    senderName: { type: String, required: true, trim: true },
    senderRole: { type: String, enum: ['student', 'instructor', 'admin'], required: true },
    senderAvatar: { type: String, default: '' },
    senderUserId: { type: String, default: '' },
    body: { type: String, default: '', maxlength: 4000 },
    replyTo: {
      messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupMessage', default: null },
      senderName: { type: String, default: '' },
      senderRole: { type: String, default: '' },
      snippet: { type: String, default: '' },
    },
    attachments: { type: [attachmentSchema], default: [] },
    mentions: { type: [String], default: [] },
    isModerated: { type: Boolean, default: false },
    moderatedReason: { type: String, default: '' },
    moderatedBy: { type: String, default: '' },
    moderatedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

groupMessageSchema.index({ community: 1, createdAt: -1 });

const conn = getAdminConn();
module.exports = conn.models.GroupMessage || conn.model('GroupMessage', groupMessageSchema);
