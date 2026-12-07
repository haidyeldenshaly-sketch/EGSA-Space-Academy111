const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');
const gateAccessService = require('../services/gateAccessService');
const gateAccessExcelService = require('../services/gateAccessExcelService');
const Course = require('../../student/models/Course');
const Cohort = require('../../student/models/Cohort');
const TrainingSession = require('../../student/models/TrainingSession');

/**
 * GET /admin-api/gate-access
 * Retrieve eligible students for Gate Access Management with statistics & filters
 */
const getCadets = asyncHandler(async (req, res) => {
  const division = req.query.division || (req.user.division !== 'all' ? req.user.division : null);
  const courseId = req.query.courseId;
  const courseIds = req.query.courseIds ? (Array.isArray(req.query.courseIds) ? req.query.courseIds : req.query.courseIds.split(',')) : null;
  const cohortId = req.query.cohortId;
  const trainingDate = req.query.trainingDate;
  const completeness = req.query.completeness;
  const search = req.query.search;
  const limit = parseInt(req.query.limit, 10) || 50;
  const skip = parseInt(req.query.skip, 10) || 0;

  const result = await gateAccessService.getEligibleGateAccessCadets(
    {
      division,
      courseId,
      courseIds,
      cohortId,
      trainingDate,
      completeness,
      search,
      limit,
      skip,
    },
    req.user
  );

  return sendSuccess(res, 200, result);
});

/**
 * GET /admin-api/gate-access/reveal-id/:studentId
 * Reveal unmasked National ID for authorized Admin
 */
const revealNationalId = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const unmaskedData = await gateAccessService.getStudentUnmaskedId(studentId, req.user);
  return sendSuccess(res, 200, unmaskedData);
});

/**
 * POST /admin-api/gate-access/export
 * Compile and download official Gate Access Excel Workbook
 */
const exportToExcel = asyncHandler(async (req, res) => {
  const {
    division,
    courseId,
    courseIds,
    cohortId,
    trainingDate,
    completeness,
    search,
    studentIds,
    notes,
  } = req.body || {};

  const effectiveDivision = division || (req.user.division !== 'all' ? req.user.division : null);

  // Retrieve all matching records (without pagination cut)
  const result = await gateAccessService.getEligibleGateAccessCadets(
    {
      division: effectiveDivision,
      courseId,
      courseIds,
      cohortId,
      trainingDate,
      completeness,
      search,
      studentIds,
      limit: 10000,
      skip: 0,
    },
    req.user
  );

  const cadetsToExport = result.allMatchingCadets || result.cadets;

  // Format date stamp for authoritative filename: EGSA_Gate_Access_List_YYYY-MM-DD.xlsx
  const dateStr = new Date().toISOString().split('T')[0];
  const fileName = `EGSA_Gate_Access_List_${dateStr}.xlsx`;

  // Generate multi-sheet styled XLSX workbook buffer
  const buffer = await gateAccessExcelService.generateGateAccessWorkbook(cadetsToExport, {
    adminName: req.user.fullName,
    adminEmail: req.user.email,
  });

  // Collect distinct courses & cohorts for the export record
  const selectedCourses = [];
  const selectedCohorts = [];
  const trainingDates = [];

  const courseMap = new Map();
  const cohortMap = new Map();

  for (const c of cadetsToExport) {
    if (c.courseId && !courseMap.has(String(c.courseId))) {
      courseMap.set(String(c.courseId), true);
      selectedCourses.push({
        courseId: c.courseId,
        title: c.courseName,
        code: c.courseCode,
      });
    }
    if (c.cohortId && !cohortMap.has(String(c.cohortId))) {
      cohortMap.set(String(c.cohortId), true);
      selectedCohorts.push({
        cohortId: c.cohortId,
        name: c.cohortName,
      });
    }
    if (c.sessions && Array.isArray(c.sessions)) {
      for (const s of c.sessions) {
        if (s.date && !trainingDates.some((d) => d.toISOString().split('T')[0] === s.dateString)) {
          trainingDates.push(new Date(s.date));
        }
      }
    }
  }

  // Record batch in GateAccessExport collection
  const exportBatch = await gateAccessService.recordGateAccessExport(
    {
      fileName,
      division: effectiveDivision || 'ALL',
      selectedCourses,
      selectedCohorts,
      studentCount: cadetsToExport.length,
      completeCount: cadetsToExport.filter((c) => c.isComplete).length,
      incompleteCount: cadetsToExport.filter((c) => !c.isComplete).length,
      includedTrainingDates: trainingDates,
      filtersApplied: {
        division: effectiveDivision,
        courseId,
        courseIds,
        cohortId,
        trainingDate,
        completeness,
        studentCount: cadetsToExport.length,
      },
      notes,
    },
    req.user
  );

  // Set streaming HTTP headers
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.setHeader('X-Export-Batch-Id', exportBatch.batchId);
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Export-Batch-Id');

  return res.status(200).send(buffer);
});

/**
 * GET /admin-api/gate-access/exports
 * Retrieve export history records
 */
const getExports = asyncHandler(async (req, res) => {
  const division = req.query.division || (req.user.division !== 'all' ? req.user.division : null);
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;

  const result = await gateAccessService.listExportHistory(division, page, limit);
  return sendSuccess(res, 200, result);
});

/**
 * PATCH /admin-api/gate-access/exports/:id/status
 * Transition administrative document status: PREPARED -> REVIEWED -> SENT_TO_SECURITY
 */
const updateExportStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, notes, securityOfficerName, dispatchMethod } = req.body;

  if (!status || !['PREPARED', 'REVIEWED', 'SENT_TO_SECURITY'].includes(status)) {
    throw ApiError.badRequest('Invalid status. Allowed values: PREPARED, REVIEWED, SENT_TO_SECURITY');
  }

  const updatedDoc = await gateAccessService.updateExportStatus(
    id,
    status,
    { notes, securityOfficerName, dispatchMethod },
    req.user
  );

  return sendSuccess(res, 200, updatedDoc);
});

/**
 * GET /admin-api/gate-access/filter-options
 * Retrieve active courses, cohorts, and training dates for dropdown filters
 */
const getFilterOptions = asyncHandler(async (req, res) => {
  const division = req.query.division || (req.user.division !== 'all' ? req.user.division : null);
  const courseQuery = { active: true };
  if (division && division !== 'ALL') {
    courseQuery.division = division;
  }

  const [courses, cohorts, sessions] = await Promise.all([
    Course.find(courseQuery).select('title code slug category division price').sort({ title: 1 }).lean(),
    Cohort.find({ status: { $ne: 'Cancelled' } }).select('name course startDate endDate').sort({ startDate: 1 }).lean(),
    TrainingSession.find({ status: { $ne: 'Cancelled' } }).select('date startTime endTime location cohort course').sort({ date: 1 }).lean(),
  ]);

  // Extract unique session dates
  const uniqueDatesMap = new Map();
  for (const s of sessions) {
    if (s.date) {
      const dStr = new Date(s.date).toISOString().split('T')[0];
      if (!uniqueDatesMap.has(dStr)) {
        uniqueDatesMap.set(dStr, {
          dateString: dStr,
          date: s.date,
          dayOfWeek: new Date(s.date).toLocaleDateString('en-US', { weekday: 'long' }),
        });
      }
    }
  }

  return sendSuccess(res, 200, {
    courses,
    cohorts,
    trainingDates: Array.from(uniqueDatesMap.values()),
  });
});

module.exports = {
  getCadets,
  revealNationalId,
  exportToExcel,
  getExports,
  updateExportStatus,
  getFilterOptions,
};
