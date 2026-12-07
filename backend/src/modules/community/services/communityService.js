const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const mongoose = require('mongoose');
const {
  CohortCommunity,
  CommunityMembership,
  GroupMessage,
  GroupDiscussion,
  DiscussionComment,
  CommunityAnnouncement,
  CommunityResource,
  CommunityReport,
} = require('../models');
const { syncAllCommunities } = require('./communitySyncService');
const { notifyCommunityRecipients, notifyMentionedMembers } = require('./communityNotificationService');
const { sanitizeText, validateSafeHttpUrl, extractMentions } = require('../utils/sanitize');
const { COMMUNITY_UPLOAD_DIR } = require('../middleware/communityUpload');
const { getIO } = require('../../../socket');
const { recordAudit } = require('../../admin/services/auditService');

function makeError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function buildAttachmentMeta(file, communityId) {
  const attachmentId = crypto.randomUUID();
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isImage = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
  return {
    attachmentId,
    filename: file.filename,
    originalName: sanitizeText(file.originalname || file.filename, 180),
    mimetype: file.mimetype || 'application/octet-stream',
    size: Number(file.size) || 0,
    filePath: file.path,
    url: `/api/community/${communityId}/files/${attachmentId}`,
    isImage,
  };
}

/**
 * Authorizes user access to a CohortCommunity on every REST and Socket.IO operation.
 */
async function assertCanAccessCommunity(userContext, communityId, { requireWrite = false } = {}) {
  if (!userContext || !userContext.email) {
    throw makeError(401, 'Authentication required.');
  }
  if (!communityId || !mongoose.Types.ObjectId.isValid(String(communityId))) {
    throw makeError(400, 'Invalid community ID.');
  }

  let community = await CohortCommunity.findById(communityId);
  if (!community) {
    await syncAllCommunities({ force: true });
    community = await CohortCommunity.findById(communityId);
  }
  if (!community) {
    throw makeError(404, 'Cohort community not found.');
  }

  if (userContext.isAdmin) {
    const rawAdmin = String(userContext.rawAdminRole || '').toUpperCase();
    if (rawAdmin === 'PRE_UNIVERSITY_ADMIN' && community.division !== 'PRE_UNIVERSITY') {
      throw makeError(403, 'Forbidden: Community belongs to another division.');
    }
    if (rawAdmin === 'UNIVERSITY_ADMIN' && community.division !== 'UNIVERSITY') {
      throw makeError(403, 'Forbidden: Community belongs to another division.');
    }
    return { community, membership: null, effectiveRole: 'admin' };
  }

  let membership = await CommunityMembership.findOne({
    community: community._id,
    email: userContext.email.toLowerCase().trim(),
  });

  if (!membership || !membership.isActive) {
    // Re-sync on miss in case an enrollment or assignment happened just now
    await syncAllCommunities({ force: true });
    membership = await CommunityMembership.findOne({
      community: community._id,
      email: userContext.email.toLowerCase().trim(),
    });
  }

  if (!membership || !membership.isActive) {
    throw makeError(403, 'Forbidden: You do not belong to this cohort community.');
  }

  // Never trust a student claiming instructor privileges
  const effectiveRole =
    userContext.role === 'instructor' && membership.memberRole === 'instructor'
      ? 'instructor'
      : userContext.role === 'student'
        ? 'student'
        : membership.memberRole;

  if (requireWrite && community.status !== 'ACTIVE') {
    throw makeError(403, `This cohort community is ${community.status.toLowerCase()} and read-only.`);
  }

  return { community, membership, effectiveRole };
}

/**
 * Lists only communities the authenticated user is authorized to view.
 */
async function listMyCommunities(userContext) {
  await syncAllCommunities();

  if (userContext.isAdmin) {
    const filter = {};
    const rawAdmin = String(userContext.rawAdminRole || '').toUpperCase();
    if (rawAdmin === 'PRE_UNIVERSITY_ADMIN') filter.division = 'PRE_UNIVERSITY';
    if (rawAdmin === 'UNIVERSITY_ADMIN') filter.division = 'UNIVERSITY';

    const communities = await CohortCommunity.find(filter).sort({ 'stats.lastActivityAt': -1, createdAt: -1 }).lean();
    return communities.map((c) => ({ ...c, unreadCount: 0, effectiveRole: 'admin' }));
  }

  const memberships = await CommunityMembership.find({
    email: userContext.email.toLowerCase().trim(),
    isActive: true,
  }).lean();

  if (!memberships.length) return [];

  const communityIds = memberships.map((m) => m.community);
  const communities = await CohortCommunity.find({ _id: { $in: communityIds } })
    .sort({ 'stats.lastActivityAt': -1, createdAt: -1 })
    .lean();

  const membershipByCommId = new Map(memberships.map((m) => [String(m.community), m]));

  const results = await Promise.all(
    communities.map(async (c) => {
      const m = membershipByCommId.get(String(c._id));
      const lastReadAt = m?.lastReadAt || new Date(0);
      const unreadCount = await GroupMessage.countDocuments({
        community: c._id,
        createdAt: { $gt: lastReadAt },
        senderEmail: { $ne: userContext.email.toLowerCase().trim() },
        isDeleted: false,
        isModerated: false,
      });

      return {
        ...c,
        unreadCount,
        effectiveRole: userContext.role === 'instructor' && m?.memberRole === 'instructor' ? 'instructor' : userContext.role,
        membership: {
          memberRole: m?.memberRole,
          joinedAt: m?.joinedAt,
          lastReadAt: m?.lastReadAt,
        },
      };
    })
  );

  return results;
}

async function getCommunityDetails(userContext, communityId) {
  const { community, membership, effectiveRole } = await assertCanAccessCommunity(userContext, communityId);

  const activeMembers = await CommunityMembership.find({
    community: community._id,
    isActive: true,
  })
    .select('email fullName avatarUrl memberRole joinedAt')
    .sort({ memberRole: 1, fullName: 1 })
    .lean();

  const lastReadAt = membership?.lastReadAt || new Date(0);
  const unreadCount = userContext.isAdmin
    ? 0
    : await GroupMessage.countDocuments({
        community: community._id,
        createdAt: { $gt: lastReadAt },
        senderEmail: { $ne: userContext.email.toLowerCase().trim() },
        isDeleted: false,
        isModerated: false,
      });

  return {
    community: community.toObject(),
    effectiveRole,
    unreadCount,
    members: activeMembers,
  };
}

// =========================================================================
// GROUP CHAT MESSAGES
// =========================================================================

async function listMessages(userContext, communityId, { page = 1, limit = 35, before = null } = {}) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 35));
  const query = {
    community: community._id,
    isDeleted: false,
  };
  if (before) {
    const beforeDate = new Date(before);
    if (!Number.isNaN(beforeDate.getTime())) {
      query.createdAt = { $lt: beforeDate };
    }
  }

  const total = await GroupMessage.countDocuments({ community: community._id, isDeleted: false });
  const skip = before ? 0 : Math.max(0, (Number(page) || 1) - 1) * pageSize;

  const docs = await GroupMessage.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(pageSize)
    .lean();

  return {
    messages: docs.reverse(),
    pagination: {
      total,
      page: Number(page) || 1,
      limit: pageSize,
      hasMore: skip + docs.length < total && docs.length === pageSize,
    },
  };
}

async function sendMessage(userContext, communityId, { body = '', replyToMessageId = null, files = [] } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId, { requireWrite: true });

  const cleanBody = sanitizeText(body, 4000);
  const attachments = (files || []).map((f) => buildAttachmentMeta(f, community._id));

  if (!cleanBody && !attachments.length) {
    throw makeError(400, 'Message text or attachment is required.');
  }

  let replyTo = undefined;
  if (replyToMessageId && mongoose.Types.ObjectId.isValid(String(replyToMessageId))) {
    const parentMsg = await GroupMessage.findOne({
      _id: replyToMessageId,
      community: community._id,
      isDeleted: false,
    }).lean();
    if (parentMsg) {
      replyTo = {
        messageId: parentMsg._id,
        senderName: parentMsg.senderName,
        senderRole: parentMsg.senderRole,
        snippet: parentMsg.isModerated
          ? '[Moderated message]'
          : (parentMsg.body || 'Attachment').slice(0, 120),
      };
    }
  }

  const mentions = extractMentions(cleanBody);

  const msg = await GroupMessage.create({
    community: community._id,
    senderEmail: userContext.email.toLowerCase().trim(),
    senderName: userContext.name,
    senderRole: effectiveRole,
    senderAvatar: userContext.avatarUrl || '',
    senderUserId: userContext.id,
    body: cleanBody,
    replyTo,
    attachments,
    mentions,
  });

  await CohortCommunity.updateOne(
    { _id: community._id },
    {
      $inc: { 'stats.messageCount': 1 },
      $set: { 'stats.lastActivityAt': new Date() },
    }
  );

  await CommunityMembership.updateOne(
    { community: community._id, email: userContext.email.toLowerCase().trim() },
    { $set: { lastReadAt: new Date() } }
  );

  const msgObj = msg.toObject();
  const io = getIO();
  if (io) {
    io.to(`community:${community._id}`).emit('community:message:new', {
      communityId: String(community._id),
      message: msgObj,
    });
  }

  // Notify mentioned users & cohort members (with dedupe)
  const activeMembers = await CommunityMembership.find({
    community: community._id,
    isActive: true,
  }).lean();

  if (mentions.length) {
    await notifyMentionedMembers({
      community,
      mentions,
      authorEmail: userContext.email,
      authorName: userContext.name,
      contextLabel: 'Cohort Group Chat',
      dedupePrefix: `comm-msg-${msg._id}`,
    });
  } else {
    // Notify active cohort members (deduped in a 5-min window per sender/title)
    await notifyCommunityRecipients({
      community,
      recipients: activeMembers,
      title: `New message in ${community.cohortName}`,
      message: `${userContext.name}: ${(cleanBody || 'Shared an attachment').slice(0, 90)}`,
      linkStudent: `/student/community/${community._id}`,
      linkInstructor: `/instructor/community?id=${community._id}`,
      type: 'info',
      dedupePrefix: `comm-chat-${community._id}-${Math.floor(Date.now() / (2 * 60 * 1000))}`,
      excludeEmail: userContext.email,
    });
  }

  return msgObj;
}

async function markMessagesRead(userContext, communityId) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  if (userContext.isAdmin) return { unreadCount: 0 };

  await CommunityMembership.updateOne(
    { community: community._id, email: userContext.email.toLowerCase().trim() },
    { $set: { lastReadAt: new Date() } }
  );

  const io = getIO();
  if (io) {
    io.to(`community:${community._id}`).emit('community:read', {
      communityId: String(community._id),
      email: userContext.email,
      readAt: new Date(),
    });
  }

  return { unreadCount: 0 };
}

// =========================================================================
// GROUP DISCUSSIONS & COMMENTS
// =========================================================================

async function listDiscussions(userContext, communityId, { topic = 'ALL', search = '', page = 1, limit = 20 } = {}) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const query = { community: community._id, isDeleted: false, isModerated: false };
  if (topic && topic !== 'ALL') {
    query.topic = String(topic).toUpperCase();
  }
  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ title: rx }, { body: rx }, { authorName: rx }];
  }

  const pageSize = Math.min(50, Math.max(1, Number(limit) || 20));
  const skip = Math.max(0, (Number(page) || 1) - 1) * pageSize;

  const [total, items] = await Promise.all([
    GroupDiscussion.countDocuments(query),
    GroupDiscussion.find(query)
      .sort({ isPinned: -1, lastActivityAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),
  ]);

  return {
    discussions: items,
    pagination: { total, page: Number(page) || 1, limit: pageSize, totalPages: Math.ceil(total / pageSize) || 1 },
  };
}

async function createDiscussion(userContext, communityId, { title, body, topic = 'QUESTION', files = [] } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId, { requireWrite: true });

  const cleanTitle = sanitizeText(title, 200);
  const cleanBody = sanitizeText(body, 8000);
  if (!cleanTitle || cleanTitle.length < 3) throw makeError(400, 'Discussion title must be at least 3 characters.');
  if (!cleanBody || cleanBody.length < 3) throw makeError(400, 'Discussion body is required.');

  const allowedTopics = ['QUESTION', 'IDEA', 'ASSIGNMENT', 'PROJECT', 'EXPLANATION'];
  const normalizedTopic = allowedTopics.includes(String(topic).toUpperCase())
    ? String(topic).toUpperCase()
    : 'QUESTION';

  if (normalizedTopic === 'EXPLANATION' && effectiveRole === 'student') {
    throw makeError(403, 'Forbidden: Only instructors or administrators can publish official explanations.');
  }

  const attachments = (files || []).map((f) => buildAttachmentMeta(f, community._id));
  const mentions = extractMentions(`${cleanTitle} ${cleanBody}`);

  const discussion = await GroupDiscussion.create({
    community: community._id,
    title: cleanTitle,
    body: cleanBody,
    topic: normalizedTopic,
    authorEmail: userContext.email.toLowerCase().trim(),
    authorName: userContext.name,
    authorRole: effectiveRole,
    authorAvatar: userContext.avatarUrl || '',
    attachments,
    mentions,
    lastActivityAt: new Date(),
  });

  await CohortCommunity.updateOne(
    { _id: community._id },
    {
      $inc: { 'stats.discussionCount': 1 },
      $set: { 'stats.lastActivityAt': new Date() },
    }
  );

  const discObj = discussion.toObject();
  const io = getIO();
  if (io) {
    io.to(`community:${community._id}`).emit('community:discussion:new', {
      communityId: String(community._id),
      discussion: discObj,
    });
  }

  if (mentions.length) {
    await notifyMentionedMembers({
      community,
      mentions,
      authorEmail: userContext.email,
      authorName: userContext.name,
      contextLabel: `discussion "${cleanTitle}"`,
      dedupePrefix: `comm-disc-${discussion._id}`,
    });
  }

  return discObj;
}

async function getDiscussionDetail(userContext, communityId, discussionId) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  if (!mongoose.Types.ObjectId.isValid(String(discussionId))) {
    throw makeError(400, 'Invalid discussion ID.');
  }

  const discussion = await GroupDiscussion.findOne({
    _id: discussionId,
    community: community._id,
    isDeleted: false,
  }).lean();
  if (!discussion) throw makeError(404, 'Discussion not found.');

  const comments = await DiscussionComment.find({
    discussion: discussion._id,
    community: community._id,
    isDeleted: false,
  })
    .sort({ isAccepted: -1, createdAt: 1 })
    .lean();

  return { discussion, comments };
}

async function addDiscussionComment(userContext, communityId, discussionId, { body, parentCommentId = null } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId, { requireWrite: true });
  const discussion = await GroupDiscussion.findOne({
    _id: discussionId,
    community: community._id,
    isDeleted: false,
    isModerated: false,
  });
  if (!discussion) throw makeError(404, 'Discussion not found.');
  if (discussion.isLocked && effectiveRole === 'student') {
    throw makeError(403, 'This discussion is locked by an instructor.');
  }

  const cleanBody = sanitizeText(body, 4000);
  if (!cleanBody) throw makeError(400, 'Comment text is required.');

  let validParent = null;
  if (parentCommentId && mongoose.Types.ObjectId.isValid(String(parentCommentId))) {
    const p = await DiscussionComment.findOne({
      _id: parentCommentId,
      discussion: discussion._id,
      isDeleted: false,
    }).lean();
    if (p) validParent = p._id;
  }

  const mentions = extractMentions(cleanBody);

  const comment = await DiscussionComment.create({
    discussion: discussion._id,
    community: community._id,
    parentCommentId: validParent,
    authorEmail: userContext.email.toLowerCase().trim(),
    authorName: userContext.name,
    authorRole: effectiveRole,
    authorAvatar: userContext.avatarUrl || '',
    body: cleanBody,
    mentions,
  });

  discussion.commentCount = (discussion.commentCount || 0) + 1;
  discussion.lastActivityAt = new Date();
  await discussion.save();

  const commentObj = comment.toObject();
  const io = getIO();
  if (io) {
    io.to(`community:${community._id}`).emit('community:discussion:comment', {
      communityId: String(community._id),
      discussionId: String(discussion._id),
      comment: commentObj,
    });
  }

  // Notify discussion author
  if (discussion.authorEmail !== userContext.email.toLowerCase().trim()) {
    const authorMembership = await CommunityMembership.findOne({
      community: community._id,
      email: discussion.authorEmail,
      isActive: true,
    }).lean();
    if (authorMembership) {
      await notifyCommunityRecipients({
        community,
        recipients: [authorMembership],
        title: `New reply on "${discussion.title}"`,
        message: `${userContext.name} replied: "${cleanBody.slice(0, 80)}"`,
        linkStudent: `/student/community/discussions/${discussion._id}`,
        linkInstructor: `/instructor/community?id=${community._id}&tab=discussions&discussionId=${discussion._id}`,
        type: 'info',
        dedupePrefix: `comm-reply-${comment._id}`,
        excludeEmail: userContext.email,
      });
    }
  }

  if (mentions.length) {
    await notifyMentionedMembers({
      community,
      mentions,
      authorEmail: userContext.email,
      authorName: userContext.name,
      contextLabel: `reply on "${discussion.title}"`,
      dedupePrefix: `comm-cmt-${comment._id}`,
    });
  }

  return commentObj;
}

async function toggleReaction(userContext, communityId, { targetType, targetId, reactionType = 'helpful' }) {
  const { community } = await assertCanAccessCommunity(userContext, communityId, { requireWrite: true });
  const Model = targetType === 'COMMENT' ? DiscussionComment : GroupDiscussion;
  const doc = await Model.findOne({ _id: targetId, community: community._id, isDeleted: false });
  if (!doc) throw makeError(404, 'Target not found.');

  const email = userContext.email.toLowerCase().trim();
  const validType = ['helpful', 'like', 'insightful'].includes(reactionType) ? reactionType : 'helpful';
  const idx = doc.reactions.findIndex((r) => r.email === email && r.type === validType);
  if (idx >= 0) {
    doc.reactions.splice(idx, 1);
  } else {
    doc.reactions.push({ email, type: validType });
  }
  await doc.save();
  return doc.toObject();
}

async function updateDiscussionModeration(userContext, communityId, discussionId, actionPayload) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId);
  if (effectiveRole !== 'instructor' && effectiveRole !== 'admin') {
    throw makeError(403, 'Forbidden: Only assigned instructors or administrators can perform this action.');
  }

  const discussion = await GroupDiscussion.findOne({
    _id: discussionId,
    community: community._id,
    isDeleted: false,
  });
  if (!discussion) throw makeError(404, 'Discussion not found.');

  const { isPinned, isLocked, acceptedCommentId } = actionPayload || {};

  if (typeof isPinned === 'boolean') {
    const wasPinned = discussion.isPinned;
    discussion.isPinned = isPinned;
    if (isPinned && !wasPinned) {
      const members = await CommunityMembership.find({ community: community._id, isActive: true }).lean();
      await notifyCommunityRecipients({
        community,
        recipients: members,
        title: `Pinned discussion in ${community.cohortName}`,
        message: `${userContext.name} pinned: "${discussion.title}"`,
        linkStudent: `/student/community/discussions/${discussion._id}`,
        linkInstructor: `/instructor/community?id=${community._id}&tab=discussions`,
        type: 'info',
        dedupePrefix: `comm-pin-${discussion._id}`,
        excludeEmail: userContext.email,
      });
    }
  }

  if (typeof isLocked === 'boolean') {
    discussion.isLocked = isLocked;
  }

  if (acceptedCommentId !== undefined) {
    if (acceptedCommentId === null) {
      await DiscussionComment.updateMany({ discussion: discussion._id }, { $set: { isAccepted: false } });
      discussion.acceptedCommentId = null;
    } else if (mongoose.Types.ObjectId.isValid(String(acceptedCommentId))) {
      const targetComment = await DiscussionComment.findOne({
        _id: acceptedCommentId,
        discussion: discussion._id,
        isDeleted: false,
      });
      if (!targetComment) throw makeError(404, 'Comment not found in this discussion.');
      await DiscussionComment.updateMany({ discussion: discussion._id }, { $set: { isAccepted: false } });
      targetComment.isAccepted = true;
      await targetComment.save();
      discussion.acceptedCommentId = targetComment._id;

      // Notify answer author
      const answerMember = await CommunityMembership.findOne({
        community: community._id,
        email: targetComment.authorEmail,
        isActive: true,
      }).lean();
      if (answerMember) {
        await notifyCommunityRecipients({
          community,
          recipients: [answerMember],
          title: `Answer marked as accepted`,
          message: `${userContext.name} marked your answer in "${discussion.title}" as accepted!`,
          linkStudent: `/student/community/discussions/${discussion._id}`,
          linkInstructor: `/instructor/community?id=${community._id}&tab=discussions`,
          type: 'success',
          dedupePrefix: `comm-accept-${targetComment._id}`,
          excludeEmail: userContext.email,
        });
      }
    }
  }

  await discussion.save();
  return discussion.toObject();
}

// =========================================================================
// INSTRUCTOR / ADMIN ANNOUNCEMENTS
// =========================================================================

async function listAnnouncements(userContext, communityId) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const announcements = await CommunityAnnouncement.find({
    community: community._id,
    isDeleted: false,
    isModerated: false,
  })
    .sort({ isPinned: -1, createdAt: -1 })
    .lean();
  return announcements;
}

async function createAnnouncement(userContext, communityId, { title, body, category = 'INSTRUCTION', priority = 'IMPORTANT', isPinned = true } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId, { requireWrite: true });
  if (effectiveRole !== 'instructor' && effectiveRole !== 'admin') {
    throw makeError(403, 'Forbidden: Students are not permitted to publish official announcements.');
  }

  const cleanTitle = sanitizeText(title, 200);
  const cleanBody = sanitizeText(body, 6000);
  if (!cleanTitle || !cleanBody) throw makeError(400, 'Announcement title and body are required.');

  const allowedCats = ['SCHEDULE', 'DEADLINE', 'EXAM', 'INSTRUCTION', 'REMINDER'];
  const allowedPrios = ['NORMAL', 'IMPORTANT', 'URGENT'];

  const announcement = await CommunityAnnouncement.create({
    community: community._id,
    title: cleanTitle,
    body: cleanBody,
    category: allowedCats.includes(String(category).toUpperCase()) ? String(category).toUpperCase() : 'INSTRUCTION',
    priority: allowedPrios.includes(String(priority).toUpperCase()) ? String(priority).toUpperCase() : 'IMPORTANT',
    isPinned: Boolean(isPinned),
    authorEmail: userContext.email.toLowerCase().trim(),
    authorName: userContext.name,
    authorRole: effectiveRole,
    authorAvatar: userContext.avatarUrl || '',
  });

  await CohortCommunity.updateOne(
    { _id: community._id },
    {
      $inc: { 'stats.announcementCount': 1 },
      $set: { 'stats.lastActivityAt': new Date() },
    }
  );

  const annObj = announcement.toObject();
  const io = getIO();
  if (io) {
    io.to(`community:${community._id}`).emit('community:announcement:new', {
      communityId: String(community._id),
      announcement: annObj,
    });
  }

  const members = await CommunityMembership.find({ community: community._id, isActive: true }).lean();
  await notifyCommunityRecipients({
    community,
    recipients: members,
    title: `[Announcement] ${cleanTitle}`,
    message: `${userContext.name} (${community.cohortName}): ${cleanBody.slice(0, 110)}`,
    linkStudent: `/student/community/${community._id}?tab=announcements`,
    linkInstructor: `/instructor/community?id=${community._id}&tab=announcements`,
    type: priority === 'URGENT' ? 'warning' : 'info',
    dedupePrefix: `comm-ann-${announcement._id}`,
    excludeEmail: userContext.email,
  });

  return annObj;
}

// =========================================================================
// SHARED LEARNING RESOURCES
// =========================================================================

async function listResources(userContext, communityId) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId);
  const query = {
    community: community._id,
    isDeleted: false,
    isModerated: false,
  };

  if (effectiveRole === 'student') {
    query.$or = [
      { approvalStatus: 'APPROVED' },
      { contributorEmail: userContext.email.toLowerCase().trim() },
    ];
  }

  const resources = await CommunityResource.find(query)
    .sort({ contributorRole: 1, createdAt: -1 })
    .lean();

  return resources;
}

async function createResource(userContext, communityId, { title, description = '', category = 'REFERENCE_DOC', resourceType, externalUrl = '', file = null } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId, { requireWrite: true });

  const cleanTitle = sanitizeText(title, 200);
  const cleanDesc = sanitizeText(description, 2000);
  if (!cleanTitle) throw makeError(400, 'Resource title is required.');

  const isFile = Boolean(file);
  const type = isFile ? 'FILE' : resourceType === 'LINK' || externalUrl ? 'LINK' : null;
  if (!type) throw makeError(400, 'Please attach a valid file or provide an educational link.');

  let safeUrl = '';
  let fileMeta = undefined;

  if (type === 'LINK') {
    safeUrl = validateSafeHttpUrl(externalUrl);
    if (!safeUrl) throw makeError(400, 'Please provide a valid http:// or https:// educational URL.');
  } else {
    const meta = buildAttachmentMeta(file, community._id);
    safeUrl = meta.url;
    fileMeta = {
      attachmentId: meta.attachmentId,
      filename: meta.filename,
      originalName: meta.originalName,
      mimetype: meta.mimetype,
      size: meta.size,
      filePath: meta.filePath,
      isImage: meta.isImage,
    };
  }

  const isStaff = effectiveRole === 'instructor' || effectiveRole === 'admin';
  const approvalStatus = isStaff ? 'APPROVED' : 'PENDING';
  const allowedCats = ['LECTURE_MATERIAL', 'REFERENCE_DOC', 'LAB_GUIDE', 'EXTERNAL_LINK', 'STUDENT_CONTRIBUTION'];
  const finalCategory = isStaff
    ? (allowedCats.includes(category) ? category : (type === 'LINK' ? 'EXTERNAL_LINK' : 'LECTURE_MATERIAL'))
    : 'STUDENT_CONTRIBUTION';

  const resource = await CommunityResource.create({
    community: community._id,
    title: cleanTitle,
    description: cleanDesc,
    category: finalCategory,
    resourceType: type,
    url: safeUrl,
    file: fileMeta,
    contributorEmail: userContext.email.toLowerCase().trim(),
    contributorName: userContext.name,
    contributorRole: effectiveRole,
    approvalStatus,
  });

  if (isStaff) {
    await CohortCommunity.updateOne(
      { _id: community._id },
      { $inc: { 'stats.resourceCount': 1 }, $set: { 'stats.lastActivityAt': new Date() } }
    );
  }

  const resObj = resource.toObject();
  const io = getIO();
  if (io && isStaff) {
    io.to(`community:${community._id}`).emit('community:resource:new', {
      communityId: String(community._id),
      resource: resObj,
    });
  }

  if (!isStaff) {
    // Notify cohort instructor that a student submitted a resource for approval
    const instMembers = await CommunityMembership.find({
      community: community._id,
      memberRole: 'instructor',
      isActive: true,
    }).lean();
    await notifyCommunityRecipients({
      community,
      recipients: instMembers,
      title: `Resource pending approval in ${community.cohortName}`,
      message: `${userContext.name} submitted "${cleanTitle}" for review.`,
      linkInstructor: `/instructor/community?id=${community._id}&tab=resources`,
      type: 'info',
      dedupePrefix: `comm-res-pending-${resource._id}`,
      excludeEmail: userContext.email,
    });
  }

  return resObj;
}

async function reviewResource(userContext, communityId, resourceId, { status, note = '' } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId);
  if (effectiveRole !== 'instructor' && effectiveRole !== 'admin') {
    throw makeError(403, 'Forbidden: Only instructors or administrators can approve student resources.');
  }

  const targetStatus = String(status || '').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(targetStatus)) {
    throw makeError(400, 'Approval status must be APPROVED or REJECTED.');
  }

  const resource = await CommunityResource.findOne({
    _id: resourceId,
    community: community._id,
    isDeleted: false,
  });
  if (!resource) throw makeError(404, 'Resource not found.');

  const prevStatus = resource.approvalStatus;
  resource.approvalStatus = targetStatus;
  resource.reviewedBy = userContext.email;
  resource.reviewedAt = new Date();
  resource.reviewNote = sanitizeText(note, 500);
  await resource.save();

  if (prevStatus !== 'APPROVED' && targetStatus === 'APPROVED') {
    await CohortCommunity.updateOne(
      { _id: community._id },
      { $inc: { 'stats.resourceCount': 1 }, $set: { 'stats.lastActivityAt': new Date() } }
    );
  }

  const resObj = resource.toObject();
  const io = getIO();
  if (io && targetStatus === 'APPROVED') {
    io.to(`community:${community._id}`).emit('community:resource:new', {
      communityId: String(community._id),
      resource: resObj,
    });
  }

  return resObj;
}

// =========================================================================
// SECURE FILE DOWNLOAD (MEMBERSHIP-VERIFIED)
// =========================================================================

async function getAuthorizedAttachment(userContext, communityId, attachmentId) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId);

  let found = null;
  const msg = await GroupMessage.findOne({
    community: community._id,
    'attachments.attachmentId': attachmentId,
    isDeleted: false,
  }).lean();
  if (msg) {
    found = msg.attachments.find((a) => a.attachmentId === attachmentId);
  }

  if (!found) {
    const disc = await GroupDiscussion.findOne({
      community: community._id,
      'attachments.attachmentId': attachmentId,
      isDeleted: false,
    }).lean();
    if (disc) {
      found = disc.attachments.find((a) => a.attachmentId === attachmentId);
    }
  }

  if (!found) {
    const resDoc = await CommunityResource.findOne({
      community: community._id,
      'file.attachmentId': attachmentId,
      isDeleted: false,
    }).lean();
    if (resDoc) {
      if (
        effectiveRole === 'student' &&
        resDoc.approvalStatus !== 'APPROVED' &&
        resDoc.contributorEmail !== userContext.email.toLowerCase().trim()
      ) {
        throw makeError(403, 'Forbidden: Resource is pending instructor approval.');
      }
      found = resDoc.file;
    }
  }

  if (!found || !found.filePath) {
    throw makeError(404, 'Attachment not found.');
  }

  const resolvedBase = path.resolve(COMMUNITY_UPLOAD_DIR);
  const resolvedTarget = path.resolve(found.filePath);
  if (!resolvedTarget.startsWith(resolvedBase) || !fs.existsSync(resolvedTarget)) {
    throw makeError(404, 'Attachment file is missing from storage.');
  }

  return {
    filePath: resolvedTarget,
    mimetype: found.mimetype || 'application/octet-stream',
    originalName: found.originalName || found.filename,
  };
}

// =========================================================================
// CONTENT REPORTING & ADMIN OVERSIGHT / MODERATION
// =========================================================================

async function reportContent(userContext, communityId, { targetType, targetId, reason, details = '' } = {}) {
  const { community, effectiveRole } = await assertCanAccessCommunity(userContext, communityId);
  const validTypes = ['MESSAGE', 'DISCUSSION', 'COMMENT', 'ANNOUNCEMENT', 'RESOURCE'];
  const normalizedType = String(targetType || '').toUpperCase();
  if (!validTypes.includes(normalizedType)) {
    throw makeError(400, 'Invalid report targetType.');
  }
  if (!mongoose.Types.ObjectId.isValid(String(targetId))) {
    throw makeError(400, 'Invalid targetId.');
  }

  const cleanReason = sanitizeText(reason, 500);
  if (!cleanReason) throw makeError(400, 'Report reason is required.');

  const modelMap = {
    MESSAGE: GroupMessage,
    DISCUSSION: GroupDiscussion,
    COMMENT: DiscussionComment,
    ANNOUNCEMENT: CommunityAnnouncement,
    RESOURCE: CommunityResource,
  };
  const target = await modelMap[normalizedType].findOne({
    _id: targetId,
    community: community._id,
    isDeleted: false,
  }).lean();
  if (!target) throw makeError(404, 'Reported content item not found.');

  const preview = sanitizeText(target.title || target.body || target.description || 'Attachment', 200);
  const report = await CommunityReport.create({
    community: community._id,
    targetType: normalizedType,
    targetId: target._id,
    targetAuthorEmail: target.senderEmail || target.authorEmail || target.contributorEmail || '',
    targetAuthorName: target.senderName || target.authorName || target.contributorName || '',
    targetPreview: preview,
    reporterEmail: userContext.email.toLowerCase().trim(),
    reporterName: userContext.name,
    reporterRole: effectiveRole,
    reason: cleanReason,
    details: sanitizeText(details, 1500),
    status: 'PENDING',
  });

  return report.toObject();
}

async function listAllCommunitiesAdmin(userContext, { division = 'all', search = '', status = 'ALL' } = {}) {
  await syncAllCommunities();

  const query = {};
  const rawAdmin = String(userContext.rawAdminRole || '').toUpperCase();
  if (rawAdmin === 'PRE_UNIVERSITY_ADMIN') query.division = 'PRE_UNIVERSITY';
  else if (rawAdmin === 'UNIVERSITY_ADMIN') query.division = 'UNIVERSITY';
  else if (division && division !== 'all' && division !== 'ALL') query.division = division;

  if (status && status !== 'ALL') query.status = status;
  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ courseTitle: rx }, { cohortName: rx }, { courseCode: rx }];
  }

  const [communities, pendingReports] = await Promise.all([
    CohortCommunity.find(query).sort({ 'stats.lastActivityAt': -1, createdAt: -1 }).lean(),
    CommunityReport.aggregate([
      { $match: { status: 'PENDING' } },
      { $group: { _id: '$community', count: { $sum: 1 } } },
    ]),
  ]);

  const reportCountByComm = new Map(pendingReports.map((r) => [String(r._id), r.count]));
  return communities.map((c) => ({
    ...c,
    pendingReportCount: reportCountByComm.get(String(c._id)) || 0,
  }));
}

async function getCommunityOversightAdmin(userContext, communityId) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const [memberships, reports, recentMessages, recentDiscussions, announcements, resources] = await Promise.all([
    CommunityMembership.find({ community: community._id }).sort({ isActive: -1, memberRole: 1, fullName: 1 }).lean(),
    CommunityReport.find({ community: community._id }).sort({ createdAt: -1 }).limit(50).lean(),
    GroupMessage.find({ community: community._id, isDeleted: false }).sort({ createdAt: -1 }).limit(30).lean(),
    GroupDiscussion.find({ community: community._id, isDeleted: false }).sort({ createdAt: -1 }).limit(20).lean(),
    CommunityAnnouncement.find({ community: community._id, isDeleted: false }).sort({ createdAt: -1 }).limit(20).lean(),
    CommunityResource.find({ community: community._id, isDeleted: false }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  return {
    community: community.toObject(),
    memberships,
    reports,
    recentMessages: recentMessages.reverse(),
    recentDiscussions,
    announcements,
    resources,
  };
}

async function updateCommunityStatusAdmin(userContext, communityId, { status, description, reason = '' } = {}) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const before = { status: community.status, description: community.description };

  if (status) {
    const nextStatus = String(status).toUpperCase();
    if (!['ACTIVE', 'LOCKED', 'ARCHIVED'].includes(nextStatus)) {
      throw makeError(400, 'Invalid status.');
    }
    community.status = nextStatus;
  }
  if (typeof description === 'string') {
    community.description = sanitizeText(description, 600);
  }
  await community.save();

  await recordAudit({
    user: userContext.adminUserId || userContext.id,
    action: 'COMMUNITY_STATUS_UPDATED',
    resource: 'CohortCommunity',
    resourceId: community._id,
    division: community.division,
    before,
    after: { status: community.status, description: community.description },
    reason: reason || `Community updated by ${userContext.email}`,
  });

  return community.toObject();
}

async function manageMemberAccessAdmin(userContext, communityId, { email, fullName = '', memberRole = 'student', action, reason = '' } = {}) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const normEmail = String(email || '').toLowerCase().trim();
  if (!normEmail) throw makeError(400, 'Member email is required.');

  const act = String(action || '').toUpperCase();
  if (!['GRANT', 'REVOKE', 'RESET_TO_AUTO'].includes(act)) {
    throw makeError(400, 'Action must be GRANT, REVOKE, or RESET_TO_AUTO.');
  }

  let membership = await CommunityMembership.findOne({ community: community._id, email: normEmail });
  const before = membership
    ? { isActive: membership.isActive, manualOverride: membership.manualOverride, memberRole: membership.memberRole }
    : null;

  if (!membership) {
    if (act === 'REVOKE' || act === 'RESET_TO_AUTO') {
      throw makeError(404, 'Membership record not found for this email.');
    }
    membership = new CommunityMembership({
      community: community._id,
      email: normEmail,
      fullName: sanitizeText(fullName || normEmail.split('@')[0], 120),
      memberRole: ['student', 'instructor', 'admin'].includes(memberRole) ? memberRole : 'student',
      sourceStatus: 'INELIGIBLE',
      manualOverride: 'GRANTED',
      isActive: true,
    });
  } else {
    if (act === 'GRANT') {
      membership.manualOverride = 'GRANTED';
      membership.isActive = true;
      membership.revokedAt = null;
    } else if (act === 'REVOKE') {
      membership.manualOverride = 'REVOKED';
      membership.isActive = false;
      membership.revokedAt = new Date();
    } else {
      membership.manualOverride = 'NONE';
      membership.isActive = membership.sourceStatus === 'ELIGIBLE';
      if (membership.isActive) membership.revokedAt = null;
    }
  }

  membership.history.push({
    action: `ADMIN_ACCESS_${act}`,
    reason: sanitizeText(reason || `Access updated by ${userContext.email}`, 300),
    actorEmail: userContext.email,
    actorRole: userContext.rawAdminRole || 'ADMIN',
  });
  await membership.save();

  // Recount members
  const [studentCount, instructorCount] = await Promise.all([
    CommunityMembership.countDocuments({ community: community._id, memberRole: 'student', isActive: true }),
    CommunityMembership.countDocuments({ community: community._id, memberRole: 'instructor', isActive: true }),
  ]);
  community.stats.studentCount = studentCount;
  community.stats.instructorCount = instructorCount;
  community.stats.memberCount = studentCount + instructorCount;
  await community.save();

  await recordAudit({
    user: userContext.adminUserId || userContext.id,
    action: `COMMUNITY_ACCESS_${act}`,
    resource: 'CommunityMembership',
    resourceId: membership._id,
    division: community.division,
    before,
    after: { email: normEmail, isActive: membership.isActive, manualOverride: membership.manualOverride },
    reason: reason || `Admin access override (${act}) for ${normEmail}`,
  });

  return membership.toObject();
}

async function moderateContentAdmin(userContext, communityId, { targetType, targetId, action = 'REMOVE', reason = '', reportId = null } = {}) {
  const { community } = await assertCanAccessCommunity(userContext, communityId);
  const act = String(action).toUpperCase();

  if (reportId && act === 'DISMISS') {
    const rep = await CommunityReport.findOneAndUpdate(
      { _id: reportId, community: community._id },
      {
        $set: {
          status: 'DISMISSED',
          reviewedByEmail: userContext.email,
          reviewedAt: new Date(),
          resolutionNote: sanitizeText(reason || 'Dismissed by administrator', 400),
        },
      },
      { new: true }
    );
    await recordAudit({
      user: userContext.adminUserId || userContext.id,
      action: 'COMMUNITY_REPORT_DISMISSED',
      resource: 'CommunityReport',
      resourceId: rep?._id,
      division: community.division,
      reason: reason || 'Report dismissed',
    });
    return { report: rep };
  }

  const modelMap = {
    MESSAGE: GroupMessage,
    DISCUSSION: GroupDiscussion,
    COMMENT: DiscussionComment,
    ANNOUNCEMENT: CommunityAnnouncement,
    RESOURCE: CommunityResource,
  };
  const Model = modelMap[String(targetType || '').toUpperCase()];
  if (!Model) throw makeError(400, 'Invalid targetType.');

  const doc = await Model.findOne({ _id: targetId, community: community._id });
  if (!doc) throw makeError(404, 'Content item not found.');

  doc.isModerated = true;
  doc.moderatedReason = sanitizeText(reason || 'Removed by administrator moderation.', 400);
  doc.moderatedBy = userContext.email;
  doc.moderatedAt = new Date();
  await doc.save();

  if (reportId) {
    await CommunityReport.updateOne(
      { _id: reportId, community: community._id },
      {
        $set: {
          status: 'RESOLVED_REMOVED',
          reviewedByEmail: userContext.email,
          reviewedAt: new Date(),
          resolutionNote: doc.moderatedReason,
        },
      }
    );
  }

  const io = getIO();
  if (io) {
    io.to(`community:${community._id}`).emit('community:moderation', {
      communityId: String(community._id),
      targetType: String(targetType).toUpperCase(),
      targetId: String(doc._id),
    });
  }

  await recordAudit({
    user: userContext.adminUserId || userContext.id,
    action: 'COMMUNITY_CONTENT_MODERATED',
    resource: String(targetType).toUpperCase(),
    resourceId: doc._id,
    division: community.division,
    after: { isModerated: true, moderatedReason: doc.moderatedReason },
    reason: doc.moderatedReason,
  });

  return { moderated: true, targetId: doc._id };
}

async function listAllReportsAdmin(userContext, { status = 'PENDING' } = {}) {
  const rawAdmin = String(userContext.rawAdminRole || '').toUpperCase();
  const commFilter = {};
  if (rawAdmin === 'PRE_UNIVERSITY_ADMIN') commFilter.division = 'PRE_UNIVERSITY';
  if (rawAdmin === 'UNIVERSITY_ADMIN') commFilter.division = 'UNIVERSITY';

  const allowedComms = await CohortCommunity.find(commFilter).select('_id courseTitle cohortName division').lean();
  const commMap = new Map(allowedComms.map((c) => [String(c._id), c]));

  const reportFilter = { community: { $in: allowedComms.map((c) => c._id) } };
  if (status && status !== 'ALL') reportFilter.status = status;

  const reports = await CommunityReport.find(reportFilter).sort({ createdAt: -1 }).limit(100).lean();
  return reports.map((r) => ({
    ...r,
    communityInfo: commMap.get(String(r.community)) || null,
  }));
}

module.exports = {
  assertCanAccessCommunity,
  listMyCommunities,
  getCommunityDetails,
  listMessages,
  sendMessage,
  markMessagesRead,
  listDiscussions,
  createDiscussion,
  getDiscussionDetail,
  addDiscussionComment,
  toggleReaction,
  updateDiscussionModeration,
  listAnnouncements,
  createAnnouncement,
  listResources,
  createResource,
  reviewResource,
  getAuthorizedAttachment,
  reportContent,
  listAllCommunitiesAdmin,
  getCommunityOversightAdmin,
  updateCommunityStatusAdmin,
  manageMemberAccessAdmin,
  moderateContentAdmin,
  listAllReportsAdmin,
};
