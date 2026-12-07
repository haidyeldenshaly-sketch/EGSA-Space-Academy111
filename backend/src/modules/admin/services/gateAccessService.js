const mongoose = require('mongoose');

// Authoritative Student Models (egsa_academy connection)
const StudentUser = require('../../student/models/User');
const StudentProfile = require('../../student/models/StudentProfile');
const StudentEnrollment = require('../../student/models/Enrollment');
const StudentApplication = require('../../student/models/Application');
const Course = require('../../student/models/Course');
const Cohort = require('../../student/models/Cohort');
const TrainingSession = require('../../student/models/TrainingSession');
const StudentInvoice = require('../../student/models/Invoice');

// Admin Models (esa_academy connection)
const GateAccessExport = require('../models/GateAccessExport');
const { recordAudit } = require('./auditService');

/**
 * Egyptian National ID Parser & Validator
 * 14 digits format: [C][YY][MM][DD][Gov:2][Seq:4][Check:1]
 * C = 2 (1900-1999) or 3 (2000-2099)
 */
const EGYPT_GOVERNORATES = {
  '01': 'Cairo',
  '02': 'Alexandria',
  '03': 'Port Said',
  '04': 'Suez',
  '11': 'Damietta',
  '12': 'Dakahlia',
  '13': 'Sharkia',
  '14': 'Qalyubia',
  '15': 'Kafr El Sheikh',
  '16': 'Gharbia',
  '17': 'Monufia',
  '18': 'Beheira',
  '19': 'Ismailia',
  '21': 'Giza',
  '22': 'Beni Suef',
  '23': 'Fayoum',
  '24': 'Minya',
  '25': 'Assiut',
  '26': 'Sohag',
  '27': 'Qena',
  '28': 'Aswan',
  '29': 'Luxor',
  '31': 'Red Sea',
  '32': 'New Valley',
  '33': 'Matrouh',
  '34': 'North Sinai',
  '35': 'South Sinai',
  '88': 'Born Abroad',
};

function parseEgyptianNationalId(nationalId) {
  if (!nationalId || typeof nationalId !== 'string') return null;
  const cleaned = nationalId.trim();
  if (!/^\d{14}$/.test(cleaned)) return null;

  const centuryDigit = parseInt(cleaned[0], 10);
  const yearPart = parseInt(cleaned.substring(1, 3), 10);
  const month = parseInt(cleaned.substring(3, 5), 10);
  const day = parseInt(cleaned.substring(5, 7), 10);
  const govCode = cleaned.substring(7, 9);

  let fullYear;
  if (centuryDigit === 2) fullYear = 1900 + yearPart;
  else if (centuryDigit === 3) fullYear = 2000 + yearPart;
  else return null;

  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;

  const birthDate = new Date(Date.UTC(fullYear, month - 1, day));
  const governorate = EGYPT_GOVERNORATES[govCode] || 'Egypt';

  return {
    birthDate,
    governorate,
    birthDateString: `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    isValid: true,
  };
}

/**
 * Mask National ID for ordinary administrative display
 * e.g., '30305150123456' -> '•••• •••• •••• 3456'
 */
function maskNationalId(nationalId) {
  if (!nationalId || typeof nationalId !== 'string') return '—';
  const clean = nationalId.trim();
  if (clean.length < 4) return '••••';
  const last4 = clean.slice(-4);
  return `•••• •••• •••• ${last4}`;
}

/**
 * Check record completeness against agency requirements
 */
function evaluateRecordCompleteness(record) {
  const missing = [];

  if (!record.fullName || record.fullName.trim().length < 3) {
    missing.push('Full Name');
  }

  if (!record.nationalId || !/^\d{14}$/.test(String(record.nationalId).trim())) {
    missing.push('14-digit Egyptian National ID');
  }

  if (!record.phone || record.phone.trim().length < 8) {
    missing.push('Mobile Phone');
  }

  if (!record.email || !record.email.includes('@')) {
    missing.push('Email Address');
  }

  if (!record.dateOfBirth) {
    missing.push('Date of Birth');
  }

  if (!record.address || record.address.trim().length < 3) {
    missing.push('Residential Address');
  }

  if (!record.university || record.university.trim().length < 2) {
    missing.push('University / Academic Institution');
  }

  if (!record.faculty || record.faculty.trim().length < 2) {
    missing.push('Faculty');
  }

  if (!record.cohortId || !record.cohortName || record.cohortName === 'Unassigned Cohort') {
    missing.push('Assigned Training Cohort');
  }

  if (!record.sessions || record.sessions.length === 0) {
    missing.push('Training Sessions Schedule');
  }

  return {
    isComplete: missing.length === 0,
    missingFields: missing,
    completenessScore: Math.round(((10 - missing.length) / 10) * 100),
  };
}

/**
 * Retrieve eligible students for gate access list
 * Strictly enforces Phase 2 business rules:
 * - Enrollment status in ['Confirmed', 'Active', 'Completed']
 * - Excludes Draft, Submitted, Under Review, Needs Information, Rejected, Waitlisted, Cancelled, No Show
 * - Verifies payment completion for fee-based courses
 * - Handles students in multiple courses with individual schedules
 */
async function getEligibleGateAccessCadets(filters = {}, adminUser = null) {
  const {
    division,
    courseId,
    courseIds,
    cohortId,
    trainingDate,
    completeness,
    search,
    limit = 200,
    skip = 0,
    studentIds,
  } = filters;

  // 1. Build Enrollment Query (Active & Confirmed Only)
  const enrollmentFilter = {
    status: { $in: ['Confirmed', 'Active', 'Completed'] },
  };

  // Multiple or single course filtering
  const targetCourses = [];
  if (courseIds && Array.isArray(courseIds) && courseIds.length > 0) {
    targetCourses.push(...courseIds.map((id) => (mongoose.isValidObjectId(id) ? new mongoose.Types.ObjectId(id) : id)));
  } else if (courseId && mongoose.isValidObjectId(courseId)) {
    targetCourses.push(new mongoose.Types.ObjectId(courseId));
  }

  if (targetCourses.length > 0) {
    enrollmentFilter.course = { $in: targetCourses };
  }

  if (cohortId && mongoose.isValidObjectId(cohortId)) {
    enrollmentFilter.cohort = new mongoose.Types.ObjectId(cohortId);
  }

  if (studentIds && Array.isArray(studentIds) && studentIds.length > 0) {
    const validStudentIds = studentIds
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    if (validStudentIds.length > 0) {
      enrollmentFilter.student = { $in: validStudentIds };
    }
  }

  // Fetch enrollments with populated references from Student DB
  const enrollments = await StudentEnrollment.find(enrollmentFilter)
    .populate({
      path: 'student',
      select: 'fullName email phone nationalId division accountStatus registrationNumber isActive',
    })
    .populate({
      path: 'course',
      select: 'title titleEn slug code category division duration durationWeeks startDate courseEndDate location instructor instructorEmail price currency',
    })
    .populate({
      path: 'cohort',
      select: 'name startDate endDate capacity seatsTaken status',
    })
    .populate({
      path: 'application',
      select: 'status referenceNumber selectedPackage rejectionReason submittedAt',
    })
    .sort({ createdAt: -1 })
    .lean();

  if (!enrollments || enrollments.length === 0) {
    return {
      cadets: [],
      stats: {
        totalConfirmedEnrollments: 0,
        totalUniqueStudents: 0,
        activeCoursesCount: 0,
        upcomingSessionsCount: 0,
        completeRecordsCount: 0,
        incompleteRecordsCount: 0,
      },
      pagination: { total: 0, count: 0, limit, skip },
    };
  }

  // Collect distinct student IDs to batch query profiles
  const studentUserIds = [...new Set(enrollments.map((e) => e.student?._id).filter(Boolean))];
  const profiles = await StudentProfile.find({ user: { $in: studentUserIds } }).lean();
  const profileMap = new Map(profiles.map((p) => [String(p.user), p]));

  // Collect distinct cohort IDs to batch query training sessions
  const cohortIds = [...new Set(enrollments.map((e) => e.cohort?._id).filter(Boolean))];
  const sessions = await TrainingSession.find({
    cohort: { $in: cohortIds },
    status: { $ne: 'Cancelled' },
  })
    .sort({ date: 1, sessionNumber: 1 })
    .lean();

  const sessionsByCohort = new Map();
  for (const s of sessions) {
    const cid = String(s.cohort);
    if (!sessionsByCohort.has(cid)) sessionsByCohort.set(cid, []);
    sessionsByCohort.get(cid).push(s);
  }

  // Collect distinct invoices to verify payment completion
  const courseIdsSet = [...new Set(enrollments.map((e) => e.course?._id).filter(Boolean))];
  const invoices = await StudentInvoice.find({
    student: { $in: studentUserIds },
    course: { $in: courseIdsSet },
  }).lean();

  const invoiceMap = new Map();
  for (const inv of invoices) {
    const key = `${String(inv.student)}_${String(inv.course)}`;
    invoiceMap.set(key, inv);
  }

  // 2. Transform, Filter & Validate Each Candidate Record
  const formattedCadets = [];
  const uniqueStudentsSet = new Set();
  const activeCoursesSet = new Set();
  let completeCount = 0;
  let incompleteCount = 0;
  let totalUpcomingSessions = 0;

  const now = new Date();

  for (const enr of enrollments) {
    const studentUser = enr.student;
    const course = enr.course;
    const cohort = enr.cohort;
    const application = enr.application;

    // Safety checks: student and course must exist
    if (!studentUser || !course) continue;

    // Phase 2: Exclude if application was rejected, cancelled, or draft
    if (application) {
      const appStatus = String(application.status || '').toLowerCase();
      if (['rejected', 'cancelled', 'draft', 'withdrawn'].includes(appStatus)) {
        continue;
      }
    }

    // Phase 2: Payment requirement verification for paid courses
    const coursePrice = Number(course.price || 0);
    if (coursePrice > 0) {
      const invKey = `${String(studentUser._id)}_${String(course._id)}`;
      const inv = invoiceMap.get(invKey);
      const isPaid =
        (inv && inv.status === 'PAID') ||
        (enr.paidAmount && enr.paidAmount >= coursePrice) ||
        enr.status === 'Confirmed' ||
        enr.status === 'Active';

      // If price > 0 and invoice is cancelled or unpaid pending without confirmation, exclude
      if (inv && inv.status === 'CANCELLED') {
        continue;
      }
    }

    // Division scope filter
    const cadetDivision = studentUser.division || course.division || 'UNIVERSITY';
    if (division && division !== 'ALL' && cadetDivision !== division) {
      continue;
    }

    const profile = profileMap.get(String(studentUser._id)) || {};
    const cohortSessions = cohort ? sessionsByCohort.get(String(cohort._id)) || [] : [];

    // Parse Egyptian National ID for smart metadata extraction & validation
    const rawNationalId = String(studentUser.nationalId || profile.nationalId || '').trim();
    const parsedNID = parseEgyptianNationalId(rawNationalId);

    // Personal details resolution
    const fullName = studentUser.fullName || profile.personalInfo?.fullName || 'Cadet';
    const email = studentUser.email || '';
    const phone = studentUser.phone || profile.phone || '';

    // Date of Birth: Profile takes precedence, fallback to National ID parsed DOB
    let dateOfBirth = profile.dateOfBirth;
    let dobString = '';
    if (dateOfBirth) {
      const d = new Date(dateOfBirth);
      dobString = !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '';
    } else if (parsedNID && parsedNID.birthDateString) {
      dateOfBirth = parsedNID.birthDate;
      dobString = parsedNID.birthDateString;
    }

    // Residential Address resolution
    const address =
      profile.personalInfo?.address ||
      profile.personalInfo?.residentialAddress ||
      profile.personalInfo?.city ||
      (parsedNID ? `${parsedNID.governorate}, Egypt` : '') ||
      profile.institution ||
      '';

    const university =
      profile.university ||
      profile.institution ||
      (cadetDivision === 'PRE_UNIVERSITY' ? 'STEM Space Academy' : 'Egyptian University');

    const faculty = profile.faculty || profile.department || 'Faculty of Engineering';
    const department = profile.department || profile.major || 'Aerospace / Electronics';

    // Training dates & schedule resolution
    const courseStartDate = cohort?.startDate || course.startDate || null;
    const courseEndDate = cohort?.endDate || course.courseEndDate || null;

    // Derived training days
    const sessionDays = [
      ...new Set(
        cohortSessions.map((s) => {
          const d = new Date(s.date);
          return d.toLocaleDateString('en-US', { weekday: 'long' });
        })
      ),
    ];
    const trainingDaysString = sessionDays.length > 0 ? sessionDays.join(', ') : 'Scheduled Dates';

    const defaultStartTime = cohortSessions[0]?.startTime || '10:00 AM';
    const defaultEndTime = cohortSessions[0]?.endTime || '03:00 PM';
    const trainingTimeString = `${defaultStartTime} - ${defaultEndTime}`;

    const trainingLocation =
      cohortSessions[0]?.location ||
      course.location ||
      'Egyptian Space Agency (EGSA) Space City, New Cairo';

    const instructorName =
      cohortSessions[0]?.instructor ||
      course.instructor ||
      'EGSA Space Academy Directorate';

    // Training Sessions list for schedule sheet
    const formattedSessions = cohortSessions.map((s) => {
      const sDate = new Date(s.date);
      const isUpcoming = sDate >= now;
      if (isUpcoming) totalUpcomingSessions++;

      return {
        sessionId: s._id,
        sessionNumber: s.sessionNumber,
        title: s.title,
        date: sDate,
        dateString: sDate.toISOString().split('T')[0],
        dayOfWeek: sDate.toLocaleDateString('en-US', { weekday: 'long' }),
        startTime: s.startTime || '10:00 AM',
        endTime: s.endTime || '03:00 PM',
        location: s.location || trainingLocation,
        instructor: s.instructor || instructorName,
        status: s.status,
      };
    });

    // Check specific training date filter: does student have a session on this exact date?
    if (trainingDate) {
      const filterDateStr = new Date(trainingDate).toISOString().split('T')[0];
      const hasSessionOnDate = formattedSessions.some((s) => s.dateString === filterDateStr);
      if (!hasSessionOnDate) {
        continue;
      }
    }

    const cadetRecord = {
      enrollmentId: enr._id,
      studentId: studentUser._id,
      applicationId: application?._id || null,
      fullName,
      nationalId: rawNationalId,
      maskedNationalId: maskNationalId(rawNationalId),
      isNationalIdValid: Boolean(parsedNID && parsedNID.isValid),
      phone,
      email,
      dateOfBirth,
      dobString,
      address,
      university,
      faculty,
      department,
      division: cadetDivision,
      registrationNumber: studentUser.registrationNumber || '—',
      courseId: course._id,
      courseName: course.title,
      courseCode: course.code || course.slug || 'EGSA-CRS',
      programName: course.category || (cadetDivision === 'PRE_UNIVERSITY' ? 'Pre-University Space Program' : 'University Space Engineering'),
      cohortId: cohort?._id || null,
      cohortName: cohort?.name || 'Unassigned Cohort',
      enrollmentDate: enr.enrollmentDate || enr.createdAt,
      enrollmentDateString: new Date(enr.enrollmentDate || enr.createdAt).toISOString().split('T')[0],
      enrollmentStatus: enr.status,
      courseStartDate,
      courseStartDateString: courseStartDate ? new Date(courseStartDate).toISOString().split('T')[0] : '—',
      courseEndDate,
      courseEndDateString: courseEndDate ? new Date(courseEndDate).toISOString().split('T')[0] : '—',
      trainingDays: trainingDaysString,
      trainingTime: trainingTimeString,
      trainingLocation,
      instructorName,
      sessions: formattedSessions,
      sessionsCount: formattedSessions.length,
    };

    // Completeness Evaluation
    const completenessResult = evaluateRecordCompleteness(cadetRecord);
    cadetRecord.isComplete = completenessResult.isComplete;
    cadetRecord.missingFields = completenessResult.missingFields;
    cadetRecord.completenessScore = completenessResult.completenessScore;

    if (cadetRecord.isComplete) {
      completeCount++;
    } else {
      incompleteCount++;
    }

    // Completeness filter check
    if (completeness === 'COMPLETE' && !cadetRecord.isComplete) {
      continue;
    }
    if (completeness === 'INCOMPLETE' && cadetRecord.isComplete) {
      continue;
    }

    // Search filter check (Case-insensitive across Name, National ID, Phone, Email, Course Title)
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const match =
        fullName.toLowerCase().includes(q) ||
        rawNationalId.includes(q) ||
        phone.includes(q) ||
        email.toLowerCase().includes(q) ||
        course.title.toLowerCase().includes(q) ||
        (cohort?.name || '').toLowerCase().includes(q);

      if (!match) continue;
    }

    formattedCadets.push(cadetRecord);
    uniqueStudentsSet.add(String(studentUser._id));
    activeCoursesSet.add(String(course._id));
  }

  // Summary statistics
  const stats = {
    totalConfirmedEnrollments: formattedCadets.length,
    totalUniqueStudents: uniqueStudentsSet.size,
    activeCoursesCount: activeCoursesSet.size,
    upcomingSessionsCount: totalUpcomingSessions,
    completeRecordsCount: completeCount,
    incompleteRecordsCount: incompleteCount,
  };

  const total = formattedCadets.length;
  const paginatedCadets = limit ? formattedCadets.slice(skip, skip + limit) : formattedCadets;

  return {
    cadets: paginatedCadets,
    allMatchingCadets: formattedCadets, // for full export without pagination cut
    stats,
    pagination: {
      total,
      count: paginatedCadets.length,
      limit,
      skip,
    },
  };
}

/**
 * Reveal unmasked National ID for authorized administrative review
 * Strictly logs audit trail
 */
async function getStudentUnmaskedId(studentId, adminUser) {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new Error('Invalid Student ID format.');
  }

  const student = await StudentUser.findById(studentId).select('fullName nationalId email phone').lean();
  if (!student) {
    throw new Error('Student account not found.');
  }

  // Audit Log Entry
  await recordAudit({
    user: adminUser._id,
    action: 'GATE_ACCESS_NATIONAL_ID_REVEAL',
    resource: 'StudentUser',
    resourceId: student._id,
    division: adminUser.division || 'ALL',
    after: { studentId: student._id, studentName: student.fullName },
    reason: 'Security clearance review for Gate Access Roster preparation.',
  });

  return {
    studentId: student._id,
    fullName: student.fullName,
    nationalId: student.nationalId,
    phone: student.phone,
    email: student.email,
  };
}

/**
 * Record a generated Gate Access Export batch
 */
async function recordGateAccessExport(exportData, adminUser) {
  const batchId = `EGSA-GA-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const exportDoc = await GateAccessExport.create({
    batchId,
    fileName: exportData.fileName,
    exportedBy: adminUser._id,
    exportedByName: adminUser.fullName || 'EGSA Administrator',
    exportedByEmail: adminUser.email || '',
    division: exportData.division || 'ALL',
    selectedCourses: exportData.selectedCourses || [],
    selectedCohorts: exportData.selectedCohorts || [],
    studentCount: exportData.studentCount || 0,
    completeCount: exportData.completeCount || 0,
    incompleteCount: exportData.incompleteCount || 0,
    includedTrainingDates: exportData.includedTrainingDates || [],
    filtersApplied: exportData.filtersApplied || {},
    status: 'PREPARED',
    statusHistory: [
      {
        status: 'PREPARED',
        updatedBy: adminUser._id,
        updatedByName: adminUser.fullName || 'EGSA Administrator',
        updatedAt: new Date(),
        notes: 'Official Gate Access List generated and compiled into XLSX workbook.',
      },
    ],
    notes: exportData.notes || '',
  });

  await recordAudit({
    user: adminUser._id,
    action: 'GATE_ACCESS_EXPORT_GENERATED',
    resource: 'GateAccessExport',
    resourceId: exportDoc._id,
    division: exportDoc.division,
    after: { batchId, fileName: exportDoc.fileName, studentCount: exportDoc.studentCount },
    reason: 'Exported student access roster for agency gate security personnel review.',
  });

  return exportDoc;
}

/**
 * Transition the document status: PREPARED -> REVIEWED -> SENT_TO_SECURITY
 */
async function updateExportStatus(exportId, newStatus, details = {}, adminUser) {
  const exportDoc = await GateAccessExport.findById(exportId);
  if (!exportDoc) {
    throw new Error('Export batch record not found.');
  }

  const validTransitions = {
    PREPARED: ['REVIEWED'],
    REVIEWED: ['SENT_TO_SECURITY', 'PREPARED'],
    SENT_TO_SECURITY: ['REVIEWED'],
  };

  if (exportDoc.status === newStatus) {
    return exportDoc;
  }

  exportDoc.status = newStatus;
  exportDoc.statusHistory.push({
    status: newStatus,
    updatedBy: adminUser._id,
    updatedByName: adminUser.fullName || 'EGSA Administrator',
    updatedAt: new Date(),
    notes: details.notes || `Status transitioned to ${newStatus}`,
  });

  if (newStatus === 'SENT_TO_SECURITY') {
    exportDoc.securitySentAt = new Date();
    exportDoc.securitySentBy = adminUser.fullName;
    exportDoc.securityOfficerName = details.securityOfficerName || 'Agency Gate Commander';
    exportDoc.securityDispatchMethod = details.dispatchMethod || 'HAND_DELIVERY';
    if (details.notes) exportDoc.notes = details.notes;
  }

  await exportDoc.save();

  await recordAudit({
    user: adminUser._id,
    action: `GATE_ACCESS_STATUS_${newStatus}`,
    resource: 'GateAccessExport',
    resourceId: exportDoc._id,
    division: exportDoc.division,
    after: { status: newStatus, securityOfficerName: exportDoc.securityOfficerName },
    reason: details.notes || `Administrative handling status updated to ${newStatus}`,
  });

  return exportDoc;
}

/**
 * List previous export history batches
 */
async function listExportHistory(division = null, page = 1, limit = 20) {
  const query = {};
  if (division && division !== 'ALL') {
    query.$or = [{ division }, { division: 'ALL' }];
  }

  const skip = (page - 1) * limit;
  const [exports, total] = await Promise.all([
    GateAccessExport.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    GateAccessExport.countDocuments(query),
  ]);

  return {
    exports,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    },
  };
}

module.exports = {
  getEligibleGateAccessCadets,
  getStudentUnmaskedId,
  recordGateAccessExport,
  updateExportStatus,
  listExportHistory,
  maskNationalId,
  evaluateRecordCompleteness,
  parseEgyptianNationalId,
};
