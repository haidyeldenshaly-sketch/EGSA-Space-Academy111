const express = require('express');
const {
  getCadets,
  revealNationalId,
  exportToExcel,
  getExports,
  updateExportStatus,
  getFilterOptions,
} = require('../controllers/gateAccessController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { ROLES } = require('../constants/roles');

const router = express.Router();
const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.PRE_UNIVERSITY_ADMIN, ROLES.UNIVERSITY_ADMIN];

// Strictly enforce Admin authorization for all Gate Access endpoints
router.use(protect, authorize(...ADMIN_ROLES));

// 1. List eligible gate access students with statistics & filters
router.get('/', getCadets);

// 2. Filter options (courses, cohorts, dates)
router.get('/filter-options', getFilterOptions);

// 3. Export to Excel (.xlsx) workbook (Multi-sheet with security headers)
router.post('/export', exportToExcel);

// 4. Export history list
router.get('/exports', getExports);

// 5. Update export document handling status (PREPARED -> REVIEWED -> SENT_TO_SECURITY)
router.patch('/exports/:id/status', updateExportStatus);

// 6. Security-controlled unmasked National ID reveal (strictly audit-logged)
router.get('/reveal-id/:studentId', revealNationalId);

module.exports = router;
