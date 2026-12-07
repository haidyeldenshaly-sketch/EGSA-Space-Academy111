const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const env = require('../../../config/env');
const { getStudentConn, getInstructorConn, getAdminConn } = require('../../../config/database');

const ADMIN_ROLE_SET = new Set([
  'SUPER_ADMIN',
  'PRE_UNIVERSITY_ADMIN',
  'UNIVERSITY_ADMIN',
  'ADMIN',
  'SUPERADMIN',
]);

/**
 * Resolves and verifies an incoming JWT against Student, Instructor, or Admin secrets
 * and loads the authoritative user record from MongoDB.
 */
async function resolveAuthenticatedUser(token) {
  if (!token || typeof token !== 'string') return null;
  const cleanToken = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
  if (!cleanToken) return null;

  // 1. Try Instructor JWT
  try {
    const payload = jwt.verify(cleanToken, env.jwt.instructorAccessSecret);
    const instructorId = payload.sub || payload.id;
    if (instructorId) {
      const iConn = getInstructorConn();
      const InstUser = iConn.models.User || require('../../instructor/models/User');
      const user = await InstUser.findById(instructorId).lean();
      if (
        user &&
        user.role === 'instructor' &&
        user.isActive !== false &&
        (!user.status || user.status === 'active')
      ) {
        return {
          id: String(user._id),
          instructorUserId: String(user._id),
          email: String(user.email || '').toLowerCase().trim(),
          name: user.name || user.fullName || 'Instructor',
          role: 'instructor',
          avatarUrl: user.avatarUrl || '',
          division: user.division || 'UNIVERSITY',
          isAdmin: false,
          portal: 'instructor',
        };
      }
    }
  } catch (_) {}

  // 2. Try Student JWT
  try {
    const payload = jwt.verify(cleanToken, env.jwt.studentSecret);
    const studentId = payload.id || payload.sub;
    if (studentId) {
      const sConn = getStudentConn();
      const StudUser = sConn.models.User || require('../../student/models/User');
      const user = await StudUser.findById(studentId).lean();
      if (
        user &&
        user.role === 'student' &&
        user.isActive !== false &&
        user.accountStatus !== 'suspended' &&
        user.accountStatus !== 'disabled'
      ) {
        return {
          id: String(user._id),
          studentUserId: String(user._id),
          email: String(user.email || '').toLowerCase().trim(),
          name: user.fullName || user.name || 'Student Cadet',
          role: 'student',
          avatarUrl: user.avatarUrl || '',
          division: user.division || 'UNIVERSITY',
          isAdmin: false,
          portal: 'student',
        };
      }
    }
  } catch (_) {}

  // 3. Try Admin JWT
  try {
    const adminSecret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET || env.jwt.adminSecret;
    const payload = jwt.verify(cleanToken, adminSecret);
    const adminId = payload.id || payload.sub;
    if (adminId) {
      const aConn = getAdminConn();
      const AdminUser = aConn.models.User || require('../../admin/models/User');
      const user = await AdminUser.findById(adminId).lean();
      const upperRole = String(user?.role || '').toUpperCase();
      if (user && user.isActive && ADMIN_ROLE_SET.has(upperRole)) {
        return {
          id: String(user._id),
          adminUserId: String(user._id),
          email: String(user.email || '').toLowerCase().trim(),
          name: user.fullName || user.name || 'EGSA Administrator',
          role: 'admin',
          rawAdminRole: upperRole,
          division: user.division || 'all',
          isAdmin: true,
          portal: 'admin',
        };
      }
    }
  } catch (_) {}

  return null;
}

async function authenticateCommunityUser(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header : (req.query?.token ? String(req.query.token) : '');
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const user = await resolveAuthenticatedUser(token);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid or expired authentication token.' });
    }

    req.communityUser = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Authentication failed.' });
  }
}

function requireCommunityAdmin(req, res, next) {
  if (!req.communityUser || !req.communityUser.isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Administrator privileges are required for this operation.',
    });
  }
  next();
}

function requireInstructorOrAdmin(req, res, next) {
  if (!req.communityUser) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.communityUser.role !== 'instructor' && !req.communityUser.isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Only assigned instructors or administrators can perform this action.',
    });
  }
  next();
}

const communityWriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  skip: () => process.env.NODE_ENV === 'test' || process.env.RATE_LIMIT_DISABLED === 'true',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many community requests in a short window. Please slow down.',
  },
});

module.exports = {
  resolveAuthenticatedUser,
  authenticateCommunityUser,
  requireCommunityAdmin,
  requireInstructorOrAdmin,
  communityWriteLimiter,
};
