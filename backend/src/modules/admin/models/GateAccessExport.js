const mongoose = require('mongoose');

const GateAccessExportSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    exportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    exportedByName: {
      type: String,
      required: true,
    },
    exportedByEmail: {
      type: String,
      required: true,
    },
    division: {
      type: String,
      enum: ['UNIVERSITY', 'PRE_UNIVERSITY', 'ALL'],
      default: 'ALL',
      index: true,
    },
    selectedCourses: [
      {
        courseId: { type: mongoose.Schema.Types.ObjectId },
        title: { type: String },
        code: { type: String },
      },
    ],
    selectedCohorts: [
      {
        cohortId: { type: mongoose.Schema.Types.ObjectId },
        name: { type: String },
      },
    ],
    studentCount: {
      type: Number,
      default: 0,
    },
    completeCount: {
      type: Number,
      default: 0,
    },
    incompleteCount: {
      type: Number,
      default: 0,
    },
    includedTrainingDates: [
      {
        type: Date,
      },
    ],
    filtersApplied: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['PREPARED', 'REVIEWED', 'SENT_TO_SECURITY'],
      default: 'PREPARED',
      index: true,
    },
    statusHistory: [
      {
        status: {
          type: String,
          enum: ['PREPARED', 'REVIEWED', 'SENT_TO_SECURITY'],
        },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedByName: { type: String },
        updatedAt: { type: Date, default: Date.now },
        notes: { type: String },
      },
    ],
    securitySentAt: {
      type: Date,
    },
    securitySentBy: {
      type: String,
    },
    securityOfficerName: {
      type: String,
    },
    securityDispatchMethod: {
      type: String,
      enum: ['OFFICIAL_COURIER', 'SECURE_IN_PERSON', 'INTERNAL_NETWORK', 'HAND_DELIVERY', 'OTHER'],
      default: 'HAND_DELIVERY',
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

GateAccessExportSchema.index({ createdAt: -1 });
GateAccessExportSchema.index({ status: 1, createdAt: -1 });

const { getAdminConn } = require('../../../config/database');
const conn = getAdminConn();
module.exports = conn.models.GateAccessExport || conn.model('GateAccessExport', GateAccessExportSchema);
