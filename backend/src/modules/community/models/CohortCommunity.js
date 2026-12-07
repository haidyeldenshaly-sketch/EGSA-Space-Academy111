const mongoose = require('mongoose');
const { getAdminConn } = require('../../../config/database');

const assignedInstructorSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    adminUserId: { type: mongoose.Schema.Types.ObjectId, default: null },
    instructorUserId: { type: mongoose.Schema.Types.ObjectId, default: null },
    title: { type: String, default: 'Instructor' },
    avatarUrl: { type: String, default: '' },
  },
  { _id: false }
);

const cohortCommunitySchema = new mongoose.Schema(
  {
    cohortKey: { type: String, required: true, unique: true, index: true },
    adminCohortId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    studentCohortId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    instructorCohortId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    instructorCourseId: { type: mongoose.Schema.Types.ObjectId, default: null },
    courseTitle: { type: String, required: true, trim: true },
    courseCode: { type: String, default: '', trim: true },
    cohortName: { type: String, required: true, trim: true },
    division: {
      type: String,
      enum: ['PRE_UNIVERSITY', 'UNIVERSITY'],
      default: 'UNIVERSITY',
      index: true,
    },
    description: {
      type: String,
      default: 'Private academic cohort workspace for collective discussions, announcements, and shared training materials.',
      trim: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'LOCKED', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    assignedInstructors: { type: [assignedInstructorSchema], default: [] },
    stats: {
      memberCount: { type: Number, default: 0 },
      studentCount: { type: Number, default: 0 },
      instructorCount: { type: Number, default: 0 },
      messageCount: { type: Number, default: 0 },
      discussionCount: { type: Number, default: 0 },
      announcementCount: { type: Number, default: 0 },
      resourceCount: { type: Number, default: 0 },
      lastActivityAt: { type: Date, default: Date.now },
    },
  },
  { timestamps: true }
);

cohortCommunitySchema.index({ division: 1, status: 1 });
cohortCommunitySchema.index({ courseTitle: 'text', cohortName: 'text' });

const conn = getAdminConn();
module.exports = conn.models.CohortCommunity || conn.model('CohortCommunity', cohortCommunitySchema);
