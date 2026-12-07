const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { ADMIN_ROLES } = require('../constants/roles');
const mediaUpload = require('../middleware/mediaUpload');
const controller = require('../controllers/websiteContentController');

const router = express.Router();

// 1. Public Read-Only Endpoint (No Auth Needed)
router.get('/public', controller.getPublicContent);

// 2. Protected Admin Management Endpoints
router.use(protect);
router.use(authorize(...ADMIN_ROLES));

router.get('/', controller.getContent);
router.put('/draft', controller.updateDraft);
router.post('/publish', controller.publishContent);
router.post('/revert', controller.revertDraft);
router.post('/toggle-section', controller.toggleSectionVisibility);
router.get('/courses', controller.getAvailableCourses);
router.post('/upload', mediaUpload.single('file'), controller.uploadMedia);

module.exports = router;

