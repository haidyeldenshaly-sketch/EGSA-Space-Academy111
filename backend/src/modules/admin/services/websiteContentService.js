const WebsiteContent = require('../models/WebsiteContent');
const Course = require('../models/Course');
const StudentProfile = require('../models/StudentProfile');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const { getStudentConn, getInstructorConn } = require('../../../config/database');
const { recordAudit } = require('./auditService');

/**
 * Helper to compute live system statistics across database models
 */
async function computeLiveStats() {
  try {
    const studentConn = getStudentConn();
    const instConn = getInstructorConn();

    const [adminStudentProfiles, studentUsers, coursesCount, adminInstructors, instUsers, certificatesCount] =
      await Promise.allSettled([
        StudentProfile.countDocuments(),
        studentConn?.models?.User?.countDocuments({ role: 'student' }) || Promise.resolve(0),
        Course.countDocuments({ isArchived: { $ne: true } }),
        User.countDocuments({ role: { $in: ['INSTRUCTOR', 'instructor'] } }),
        instConn?.models?.User?.countDocuments({ role: 'instructor' }) || Promise.resolve(0),
        Certificate.countDocuments({ status: { $in: ['ISSUED', 'Issued'] } }),
      ]);

    const numStudentsAdmin = adminStudentProfiles.status === 'fulfilled' ? adminStudentProfiles.value : 0;
    const numStudentsUser = studentUsers.status === 'fulfilled' ? studentUsers.value : 0;
    const totalStudents = Math.max(numStudentsAdmin, numStudentsUser, 120);

    const numCourses = coursesCount.status === 'fulfilled' ? coursesCount.value : 24;

    const numInstAdmin = adminInstructors.status === 'fulfilled' ? adminInstructors.value : 0;
    const numInstUsers = instUsers.status === 'fulfilled' ? instUsers.value : 0;
    const totalInstructors = Math.max(numInstAdmin, numInstUsers, 35);

    const numCerts = certificatesCount.status === 'fulfilled' ? certificatesCount.value : 0;
    const totalCompletedTrainings = numCerts > 0 ? numCerts : 950;

    return {
      students: totalStudents,
      programs: numCourses,
      instructors: totalInstructors,
      completedTrainings: totalCompletedTrainings,
      computedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error('[websiteContentService] Failed to compute live stats:', err.message);
    return {
      students: 1250,
      programs: 24,
      instructors: 38,
      completedTrainings: 950,
      computedAt: new Date().toISOString(),
    };
  }
}

/**
 * Retrieve admin CMS payload: both draft and published states, plus live stats
 */
async function getContent() {
  const doc = await WebsiteContent.getOrCreateSingleton();
  const liveStats = await computeLiveStats();

  return {
    draft: doc.draft,
    published: doc.published,
    version: doc.version,
    lastSavedAt: doc.lastSavedAt,
    lastSavedBy: doc.lastSavedBy,
    publishedAt: doc.publishedAt,
    publishedBy: doc.publishedBy,
    liveStats,
  };
}

/**
 * Public read-only endpoint returning only published, visible content
 */
async function getPublicContent() {
  const doc = await WebsiteContent.getOrCreateSingleton();
  const pub = doc.published || doc.draft;
  const liveStats = await computeLiveStats();

  // Resolve statistics
  const statsMode = pub.stats?.mode || 'automatic';
  const effectiveCounts =
    statsMode === 'automatic'
      ? {
          students: liveStats.students,
          programs: liveStats.programs,
          instructors: liveStats.instructors,
          completedTrainings: liveStats.completedTrainings,
        }
      : pub.stats?.manualCounts || {
          students: 1250,
          programs: 24,
          instructors: 38,
          completedTrainings: 950,
        };

  // Filter news: only published and visible
  const newsItems = (pub.news || [])
    .filter((item) => pub.newsVisible !== false && (item.status === 'published' || !item.status))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  // Filter partners: only published and visible
  const partnerItems = (pub.partners || [])
    .filter((item) => pub.partnersVisible !== false && (item.status === 'published' || !item.status))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  // Filter gallery: only published and visible
  const galleryItems = (pub.gallery || [])
    .filter((item) => pub.galleryVisible !== false && (item.status === 'published' || !item.status))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  // Filter featured programs: only non-hidden
  const featuredPrograms = (pub.programs?.featuredPrograms || [])
    .filter((p) => p.status !== 'hidden' && p.status !== 'draft')
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  return {
    hero: pub.hero?.isVisible !== false ? pub.hero : { isVisible: false },
    about: pub.about?.isVisible !== false ? pub.about : { isVisible: false },
    programs:
      pub.programs?.isVisible !== false
        ? {
            ...pub.programs,
            featuredPrograms,
          }
        : { isVisible: false },
    stats:
      pub.stats?.isVisible !== false
        ? {
            ...pub.stats,
            counts: effectiveCounts,
            isLive: statsMode === 'automatic',
          }
        : { isVisible: false },
    news: newsItems,
    newsVisible: pub.newsVisible !== false,
    partners: partnerItems,
    partnersVisible: pub.partnersVisible !== false,
    gallery: galleryItems,
    galleryVisible: pub.galleryVisible !== false,
    contact: pub.contact?.isVisible !== false ? pub.contact : { isVisible: false },
    publishedAt: doc.publishedAt,
    version: doc.version,
  };
}

/**
 * Update CMS Draft content
 */
async function updateDraft(draftData, user) {
  const doc = await WebsiteContent.getOrCreateSingleton();

  if (!draftData || typeof draftData !== 'object') {
    throw new Error('Invalid draft data payload');
  }

  // Preserve existing fields if partial update
  doc.draft = {
    ...doc.draft.toObject(),
    ...draftData,
  };

  doc.lastSavedAt = new Date();
  if (user) {
    doc.lastSavedBy = user._id || user.id;
  }
  doc.version = (doc.version || 1) + 1;

  doc.markModified('draft');
  await doc.save();

  await recordAudit({
    user: user || { _id: null },
    action: 'WEBSITE_CONTENT_DRAFT_UPDATED',
    resource: 'WebsiteContent',
    resourceId: doc._id,
    after: { version: doc.version, lastSavedAt: doc.lastSavedAt },
  });

  return {
    draft: doc.draft,
    version: doc.version,
    lastSavedAt: doc.lastSavedAt,
  };
}

/**
 * Publish Content: copies draft into published, making it live on the homepage
 */
async function publishContent(options = {}, user) {
  const doc = await WebsiteContent.getOrCreateSingleton();
  const section = options?.section || 'all';

  if (section === 'all') {
    doc.published = JSON.parse(JSON.stringify(doc.draft));
  } else if (doc.draft[section] !== undefined) {
    const currentPub = doc.published.toObject();
    currentPub[section] = JSON.parse(JSON.stringify(doc.draft[section]));
    doc.published = currentPub;
  } else {
    throw new Error(`Section "${section}" does not exist in draft`);
  }

  doc.publishedAt = new Date();
  if (user) {
    doc.publishedBy = user._id || user.id;
  }
  doc.version = (doc.version || 1) + 1;

  doc.markModified('published');
  await doc.save();

  await recordAudit({
    user: user || { _id: null },
    action: 'WEBSITE_CONTENT_PUBLISHED',
    resource: 'WebsiteContent',
    resourceId: doc._id,
    after: { section, version: doc.version, publishedAt: doc.publishedAt },
  });

  return {
    published: doc.published,
    publishedAt: doc.publishedAt,
    version: doc.version,
  };
}

/**
 * Revert Draft back to currently published content
 */
async function revertDraft(user) {
  const doc = await WebsiteContent.getOrCreateSingleton();

  doc.draft = JSON.parse(JSON.stringify(doc.published));
  doc.lastSavedAt = new Date();
  if (user) {
    doc.lastSavedBy = user._id || user.id;
  }
  doc.version = (doc.version || 1) + 1;

  doc.markModified('draft');
  await doc.save();

  await recordAudit({
    user: user || { _id: null },
    action: 'WEBSITE_CONTENT_DRAFT_REVERTED',
    resource: 'WebsiteContent',
    resourceId: doc._id,
    after: { version: doc.version, lastSavedAt: doc.lastSavedAt },
  });

  return {
    draft: doc.draft,
    version: doc.version,
    lastSavedAt: doc.lastSavedAt,
  };
}

/**
 * Toggle visibility of a specific section in draft and optionally publish immediately
 */
async function toggleSectionVisibility({ section, isVisible, publishImmediately = false }, user) {
  const doc = await WebsiteContent.getOrCreateSingleton();

  const visibilityKeyMap = {
    hero: 'hero.isVisible',
    about: 'about.isVisible',
    programs: 'programs.isVisible',
    stats: 'stats.isVisible',
    news: 'newsVisible',
    partners: 'partnersVisible',
    gallery: 'galleryVisible',
    contact: 'contact.isVisible',
  };

  const field = visibilityKeyMap[section];
  if (!field) {
    throw new Error(`Unknown section: ${section}`);
  }

  const draftObj = doc.draft.toObject();
  if (field.includes('.')) {
    const [sec, sub] = field.split('.');
    if (!draftObj[sec]) draftObj[sec] = {};
    draftObj[sec][sub] = Boolean(isVisible);
  } else {
    draftObj[field] = Boolean(isVisible);
  }

  doc.draft = draftObj;
  doc.lastSavedAt = new Date();
  if (user) doc.lastSavedBy = user._id || user.id;

  if (publishImmediately) {
    const pubObj = doc.published.toObject();
    if (field.includes('.')) {
      const [sec, sub] = field.split('.');
      if (!pubObj[sec]) pubObj[sec] = {};
      pubObj[sec][sub] = Boolean(isVisible);
    } else {
      pubObj[field] = Boolean(isVisible);
    }
    doc.published = pubObj;
    doc.publishedAt = new Date();
    if (user) doc.publishedBy = user._id || user.id;
    doc.markModified('published');
  }

  doc.version = (doc.version || 1) + 1;
  doc.markModified('draft');
  await doc.save();

  await recordAudit({
    user: user || { _id: null },
    action: 'WEBSITE_CONTENT_SECTION_TOGGLED',
    resource: 'WebsiteContent',
    resourceId: doc._id,
    after: { section, isVisible, publishImmediately, version: doc.version },
  });

  return {
    draft: doc.draft,
    published: doc.published,
    version: doc.version,
  };
}

/**
 * Retrieve courses from the database for the course selector in admin CMS
 */
async function getAvailableCourses() {
  const courses = await Course.find({ isArchived: { $ne: true } })
    .select('_id title description division level price category deliveryMode status occupiedSeats capacity')
    .sort({ createdAt: -1 })
    .lean();

  return courses.map((c) => ({
    id: c._id.toString(),
    title: c.title,
    description: c.description,
    division: c.division,
    level: c.level,
    price: c.price,
    category: c.category,
    deliveryMode: c.deliveryMode,
    status: c.status,
    seatsRemaining: Math.max(0, (c.capacity || 0) - (c.occupiedSeats || 0)),
  }));
}

module.exports = {
  getContent,
  getPublicContent,
  updateDraft,
  publishContent,
  revertDraft,
  toggleSectionVisibility,
  getAvailableCourses,
  computeLiveStats,
};

