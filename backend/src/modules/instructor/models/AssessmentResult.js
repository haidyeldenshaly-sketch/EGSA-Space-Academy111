const { Schema } = require('mongoose');
const { RESULT_STATUS } = require('../config/constants');
// "Evaluation saved" (status=evaluated) is DISTINCT from "result published" (status=published).
const { getInstructorConn } = require('../../../config/database');
const conn = getInstructorConn();

const EvaluationHistorySchema = new Schema({
  action: { type: String, enum: ['Evaluated', 'Updated', 'Published'], required: true },
  previousScore: Number,
  newScore: Number,
  previousFeedback: String,
  newFeedback: String,
  previousStrengths: String,
  newStrengths: String,
  previousImprovements: String,
  newImprovements: String,
  previousNotes: String,
  newNotes: String,
  previousStatus: String,
  newStatus: String,
  editedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  editedByName: { type: String, trim: true },
  editedAt: { type: Date, default: Date.now },
  reason: { type: String, trim: true, maxlength: 500 },
}, { _id: false });

module.exports = conn.models.AssessmentResult || conn.model('AssessmentResult', new Schema({
  submission: { type: Schema.Types.ObjectId, ref: 'AssessmentSubmission', required: true, unique: true },
  assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
  cohort: { type: Schema.Types.ObjectId, ref: 'Cohort', required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: 'StudentReference', required: true, index: true },
  score: { type: Number, min: 0 },
  feedback: { type: String, trim: true, maxlength: 5000 },
  strengths: { type: String, trim: true, maxlength: 3000 },
  improvements: { type: String, trim: true, maxlength: 3000 },
  notes: { type: String, trim: true, maxlength: 3000 },
  status: { type: String, enum: Object.values(RESULT_STATUS), default: RESULT_STATUS.EVALUATED, index: true },
  evaluatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  evaluatedAt: Date,
  lastEditedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  lastEditedAt: Date,
  publishedAt: Date,
  evaluationHistory: [EvaluationHistorySchema],
}, { timestamps: true }));
