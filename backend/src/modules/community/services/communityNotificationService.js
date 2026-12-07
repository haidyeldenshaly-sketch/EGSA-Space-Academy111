const mongoose = require('mongoose');
const { getStudentConn, getInstructorConn } = require('../../../config/database');
const { getIO } = require('../../../socket');
const { CommunityMembership } = require('../models');

/**
 * Dispatches deduplicated in-app notifications to Student & Instructor portals
 * and emits real-time Socket.IO notification events.
 */
async function notifyCommunityRecipients({
  community,
  recipients = [], // array of { email, memberRole, studentUserId, instructorUserId }
  title,
  message,
  linkStudent = '/student/community',
  linkInstructor = '/instructor/community',
  type = 'info',
  instructorType = 'system',
  dedupePrefix = '',
  excludeEmail = '',
}) {
  const sConn = getStudentConn();
  const iConn = getInstructorConn();
  const StudentNotification = sConn.models.Notification || require('../../student/models/Notification');
  const InstructorNotification = iConn.models.Notification || require('../../instructor/models/Notification');
  const StudentUser = sConn.models.User || require('../../student/models/User');
  const InstUser = iConn.models.User || require('../../instructor/models/User');

  const io = getIO();
  const normalizedExclude = String(excludeEmail || '').toLowerCase().trim();
  const uniqueByEmail = new Map();

  for (const r of recipients) {
    const email = String(r.email || '').toLowerCase().trim();
    if (!email || email === normalizedExclude) continue;
    if (!uniqueByEmail.has(email)) uniqueByEmail.set(email, r);
  }

  for (const [email, r] of uniqueByEmail.entries()) {
    const dedupeKey = dedupePrefix ? `${dedupePrefix}:${email}` : '';

    if (r.memberRole === 'student') {
      let studentId = r.studentUserId;
      if (!studentId) {
        const su = await StudentUser.findOne({ email }).select('_id').lean();
        studentId = su?._id;
      }
      if (!studentId) continue;

      if (dedupeKey) {
        const existing = await StudentNotification.findOne({
          recipient: studentId,
          title,
          message,
          relatedCourse: community?.courseId || undefined,
          createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) },
        }).lean();
        if (existing) continue;
      }

      const notif = await StudentNotification.create({
        recipient: studentId,
        title,
        message,
        type,
        relatedCourse: community?.courseId && mongoose.Types.ObjectId.isValid(community.courseId)
          ? community.courseId
          : undefined,
        isRead: false,
      });

      if (io) {
        io.to(`user:${studentId}`).to(`user:student:${studentId}`).emit('community:notification', {
          communityId: String(community?._id || ''),
          notification: notif,
          link: linkStudent,
        });
      }
    } else if (r.memberRole === 'instructor') {
      let instId = r.instructorUserId;
      if (!instId) {
        const iu = await InstUser.findOne({ email }).select('_id').lean();
        instId = iu?._id;
      }
      if (!instId) continue;

      if (dedupeKey) {
        const existing = await InstructorNotification.findOne({
          user: instId,
          dedupeKey,
        }).lean();
        if (existing) continue;
      }

      const notif = await InstructorNotification.create({
        user: instId,
        type: instructorType,
        title,
        message,
        link: linkInstructor,
        dedupeKey: dedupeKey || undefined,
        read: false,
      });

      if (io) {
        io.to(`user:${instId}`).to(`user:instructor:${instId}`).emit('community:notification', {
          communityId: String(community?._id || ''),
          notification: notif,
          link: linkInstructor,
        });
      }
    }
  }
}

/**
 * Resolves @mentions against active members of a community and notifies mentioned users.
 */
async function notifyMentionedMembers({
  community,
  mentions = [],
  authorEmail,
  authorName,
  contextLabel,
  dedupePrefix,
}) {
  if (!mentions || !mentions.length) return;
  const activeMembers = await CommunityMembership.find({
    community: community._id,
    isActive: true,
  }).lean();

  const matched = activeMembers.filter((m) => {
    const local = m.email.split('@')[0].toLowerCase();
    const compactName = String(m.fullName || '').toLowerCase().replace(/\s+/g, '');
    return mentions.some(
      (token) =>
        m.email.toLowerCase() === token ||
        local === token ||
        compactName.includes(token)
    );
  });

  if (!matched.length) return;

  await notifyCommunityRecipients({
    community,
    recipients: matched,
    title: `Mentioned in ${community.cohortName}`,
    message: `${authorName} mentioned you in ${contextLabel} (${community.courseTitle}).`,
    linkStudent: `/student/community/${community._id}`,
    linkInstructor: `/instructor/community?id=${community._id}`,
    type: 'info',
    dedupePrefix: `${dedupePrefix}:mention`,
    excludeEmail: authorEmail,
  });
}

module.exports = {
  notifyCommunityRecipients,
  notifyMentionedMembers,
};
