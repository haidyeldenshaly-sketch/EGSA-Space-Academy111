const communityService = require('../services/communityService');

const wrap = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.message || 'Community service error',
    });
  }
};

exports.listMyCommunities = wrap(async (req, res) => {
  const communities = await communityService.listMyCommunities(req.communityUser);
  res.json({ success: true, data: communities });
});

exports.getCommunityDetails = wrap(async (req, res) => {
  const details = await communityService.getCommunityDetails(req.communityUser, req.params.communityId);
  res.json({ success: true, data: details });
});

exports.listMessages = wrap(async (req, res) => {
  const result = await communityService.listMessages(req.communityUser, req.params.communityId, req.query);
  res.json({ success: true, data: result.messages, pagination: result.pagination });
});

exports.sendMessage = wrap(async (req, res) => {
  const files = req.files || (req.file ? [req.file] : []);
  const message = await communityService.sendMessage(req.communityUser, req.params.communityId, {
    body: req.body.body,
    replyToMessageId: req.body.replyToMessageId,
    files,
  });
  res.status(201).json({ success: true, data: message });
});

exports.markMessagesRead = wrap(async (req, res) => {
  const data = await communityService.markMessagesRead(req.communityUser, req.params.communityId);
  res.json({ success: true, data });
});

exports.listDiscussions = wrap(async (req, res) => {
  const result = await communityService.listDiscussions(req.communityUser, req.params.communityId, req.query);
  res.json({ success: true, data: result.discussions, pagination: result.pagination });
});

exports.createDiscussion = wrap(async (req, res) => {
  const files = req.files || (req.file ? [req.file] : []);
  const discussion = await communityService.createDiscussion(req.communityUser, req.params.communityId, {
    title: req.body.title,
    body: req.body.body,
    topic: req.body.topic,
    files,
  });
  res.status(201).json({ success: true, data: discussion });
});

exports.getDiscussionDetail = wrap(async (req, res) => {
  const data = await communityService.getDiscussionDetail(
    req.communityUser,
    req.params.communityId,
    req.params.discussionId
  );
  res.json({ success: true, data });
});

exports.addDiscussionComment = wrap(async (req, res) => {
  const comment = await communityService.addDiscussionComment(
    req.communityUser,
    req.params.communityId,
    req.params.discussionId,
    {
      body: req.body.body,
      parentCommentId: req.body.parentCommentId,
    }
  );
  res.status(201).json({ success: true, data: comment });
});

exports.toggleReaction = wrap(async (req, res) => {
  const updated = await communityService.toggleReaction(req.communityUser, req.params.communityId, {
    targetType: req.body.targetType,
    targetId: req.body.targetId,
    reactionType: req.body.reactionType,
  });
  res.json({ success: true, data: updated });
});

exports.updateDiscussionModeration = wrap(async (req, res) => {
  const updated = await communityService.updateDiscussionModeration(
    req.communityUser,
    req.params.communityId,
    req.params.discussionId,
    req.body
  );
  res.json({ success: true, data: updated });
});

exports.listAnnouncements = wrap(async (req, res) => {
  const data = await communityService.listAnnouncements(req.communityUser, req.params.communityId);
  res.json({ success: true, data });
});

exports.createAnnouncement = wrap(async (req, res) => {
  const data = await communityService.createAnnouncement(req.communityUser, req.params.communityId, req.body);
  res.status(201).json({ success: true, data });
});

exports.listResources = wrap(async (req, res) => {
  const data = await communityService.listResources(req.communityUser, req.params.communityId);
  res.json({ success: true, data });
});

exports.createResource = wrap(async (req, res) => {
  const data = await communityService.createResource(req.communityUser, req.params.communityId, {
    ...req.body,
    file: req.file || null,
  });
  res.status(201).json({ success: true, data });
});

exports.reviewResource = wrap(async (req, res) => {
  const data = await communityService.reviewResource(
    req.communityUser,
    req.params.communityId,
    req.params.resourceId,
    req.body
  );
  res.json({ success: true, data });
});

exports.downloadAttachment = wrap(async (req, res) => {
  const info = await communityService.getAuthorizedAttachment(
    req.communityUser,
    req.params.communityId,
    req.params.attachmentId
  );
  res.setHeader('Content-Type', info.mimetype);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${encodeURIComponent(info.originalName)}"`
  );
  res.sendFile(info.filePath);
});

exports.reportContent = wrap(async (req, res) => {
  const data = await communityService.reportContent(req.communityUser, req.params.communityId, req.body);
  res.status(201).json({ success: true, data });
});

// Admin Oversight & Moderation
exports.listAllCommunitiesAdmin = wrap(async (req, res) => {
  const data = await communityService.listAllCommunitiesAdmin(req.communityUser, req.query);
  res.json({ success: true, data });
});

exports.getCommunityOversightAdmin = wrap(async (req, res) => {
  const data = await communityService.getCommunityOversightAdmin(req.communityUser, req.params.communityId);
  res.json({ success: true, data });
});

exports.updateCommunityStatusAdmin = wrap(async (req, res) => {
  const data = await communityService.updateCommunityStatusAdmin(
    req.communityUser,
    req.params.communityId,
    req.body
  );
  res.json({ success: true, data });
});

exports.manageMemberAccessAdmin = wrap(async (req, res) => {
  const data = await communityService.manageMemberAccessAdmin(
    req.communityUser,
    req.params.communityId,
    req.body
  );
  res.json({ success: true, data });
});

exports.moderateContentAdmin = wrap(async (req, res) => {
  const data = await communityService.moderateContentAdmin(
    req.communityUser,
    req.params.communityId,
    req.body
  );
  res.json({ success: true, data });
});

exports.listAllReportsAdmin = wrap(async (req, res) => {
  const data = await communityService.listAllReportsAdmin(req.communityUser, req.query);
  res.json({ success: true, data });
});
