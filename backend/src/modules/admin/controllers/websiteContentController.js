const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');
const websiteContentService = require('../services/websiteContentService');

/**
 * Public endpoint: returns published homepage content
 */
const getPublicContent = asyncHandler(async (req, res) => {
  const content = await websiteContentService.getPublicContent();
  return sendSuccess(res, 200, content);
});

/**
 * Admin endpoint: retrieves both draft and published states, plus live stats
 */
const getContent = asyncHandler(async (req, res) => {
  const content = await websiteContentService.getContent();
  return sendSuccess(res, 200, content);
});

/**
 * Admin endpoint: updates draft state
 */
const updateDraft = asyncHandler(async (req, res) => {
  if (!req.body || typeof req.body !== 'object') {
    throw ApiError.badRequest('Invalid draft content payload');
  }
  const result = await websiteContentService.updateDraft(req.body, req.user);
  return sendSuccess(res, 200, result);
});

/**
 * Admin endpoint: publishes draft content to the live public homepage
 */
const publishContent = asyncHandler(async (req, res) => {
  const result = await websiteContentService.publishContent(req.body, req.user);
  return sendSuccess(res, 200, result);
});

/**
 * Admin endpoint: reverts draft to currently published content
 */
const revertDraft = asyncHandler(async (req, res) => {
  const result = await websiteContentService.revertDraft(req.user);
  return sendSuccess(res, 200, result);
});

/**
 * Admin endpoint: toggle section visibility
 */
const toggleSectionVisibility = asyncHandler(async (req, res) => {
  const { section, isVisible, publishImmediately } = req.body;
  if (!section) {
    throw ApiError.badRequest('Section identifier is required');
  }
  const result = await websiteContentService.toggleSectionVisibility(
    { section, isVisible, publishImmediately },
    req.user
  );
  return sendSuccess(res, 200, result);
});

/**
 * Admin endpoint: upload media asset (image/video)
 */
const uploadMedia = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('No file uploaded or file rejected due to unsupported format');
  }

  const fileUrl = `/uploads/media/${req.file.filename}`;
  return sendSuccess(res, 201, {
    url: fileUrl,
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    mimetype: req.file.mimetype,
  });
});

/**
 * Admin endpoint: fetch active courses from the DB for the homepage course selector
 */
const getAvailableCourses = asyncHandler(async (req, res) => {
  const courses = await websiteContentService.getAvailableCourses();
  return sendSuccess(res, 200, courses);
});

module.exports = {
  getPublicContent,
  getContent,
  updateDraft,
  publishContent,
  revertDraft,
  toggleSectionVisibility,
  uploadMedia,
  getAvailableCourses,
};

