const express = require('express');
const ctrl = require('../controllers/communityController');
const {
  authenticateCommunityUser,
  requireCommunityAdmin,
  requireInstructorOrAdmin,
  communityWriteLimiter,
} = require('../middleware/communityAuth');
const { communityUpload } = require('../middleware/communityUpload');

const router = express.Router();

// Every community route requires verified JWT authentication
router.use(authenticateCommunityUser);

// Admin Oversight Routes (must come before /:communityId wildcard)
router.get('/admin/all', requireCommunityAdmin, ctrl.listAllCommunitiesAdmin);
router.get('/admin/reports', requireCommunityAdmin, ctrl.listAllReportsAdmin);
router.get('/admin/:communityId/oversight', requireCommunityAdmin, ctrl.getCommunityOversightAdmin);
router.patch('/admin/:communityId/status', requireCommunityAdmin, ctrl.updateCommunityStatusAdmin);
router.post('/admin/:communityId/access', requireCommunityAdmin, ctrl.manageMemberAccessAdmin);
router.post('/admin/:communityId/moderate', requireCommunityAdmin, ctrl.moderateContentAdmin);

// User Cohort Communities Discovery
router.get('/my', ctrl.listMyCommunities);

// Cohort Community Detail & Membership
router.get('/:communityId', ctrl.getCommunityDetails);

// Real-Time Group Chat
router.get('/:communityId/messages', ctrl.listMessages);
router.post('/:communityId/messages', communityWriteLimiter, communityUpload.array('files', 3), ctrl.sendMessage);
router.post('/:communityId/messages/read', ctrl.markMessagesRead);

// Group Discussions & Comments
router.get('/:communityId/discussions', ctrl.listDiscussions);
router.post('/:communityId/discussions', communityWriteLimiter, communityUpload.array('files', 3), ctrl.createDiscussion);
router.get('/:communityId/discussions/:discussionId', ctrl.getDiscussionDetail);
router.post('/:communityId/discussions/:discussionId/comments', communityWriteLimiter, ctrl.addDiscussionComment);
router.post('/:communityId/reactions', communityWriteLimiter, ctrl.toggleReaction);
router.patch('/:communityId/discussions/:discussionId/moderate', requireInstructorOrAdmin, ctrl.updateDiscussionModeration);

// Official Instructor / Admin Announcements
router.get('/:communityId/announcements', ctrl.listAnnouncements);
router.post('/:communityId/announcements', communityWriteLimiter, requireInstructorOrAdmin, ctrl.createAnnouncement);

// Shared Learning Resources
router.get('/:communityId/resources', ctrl.listResources);
router.post('/:communityId/resources', communityWriteLimiter, communityUpload.single('file'), ctrl.createResource);
router.patch('/:communityId/resources/:resourceId/review', requireInstructorOrAdmin, ctrl.reviewResource);

// Authorized File Download
router.get('/:communityId/files/:attachmentId', ctrl.downloadAttachment);

// Content Reporting
router.post('/:communityId/report', communityWriteLimiter, ctrl.reportContent);

// Handle multer upload errors cleanly
router.use((err, _req, res, next) => {
  if (err) {
    const status = err.statusCode || (err.code === 'LIMIT_FILE_SIZE' ? 400 : 400);
    return res.status(status).json({
      success: false,
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the 15MB size limit.' : (err.message || 'Upload error'),
    });
  }
  next();
});

module.exports = router;
