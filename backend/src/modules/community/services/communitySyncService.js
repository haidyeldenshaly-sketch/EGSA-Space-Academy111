const mongoose = require('mongoose');
const { getStudentConn, getInstructorConn, getAdminConn } = require('../../../config/database');
const { CohortCommunity, CommunityMembership } = require('../models');

let lastFullSyncAt = 0;
let activeSyncPromise = null;

const norm = (str) => String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');

const ACTIVE_STUDENT_STATUSES = new Set(['Confirmed', 'Active', 'Completed']);
const ACTIVE_ADMIN_STATUSES = new Set(['CONFIRMED', 'ACTIVE', 'COMPLETED']);
const ACTIVE_INST_STATUSES = new Set(['active', 'completed']);

/**
 * Discovers all cohorts across Admin, Instructor, and Student databases,
 * ensures a single canonical CohortCommunity per cohort, and synchronizes
 * student + instructor memberships according to enrollment & assignment rules.
 */
async function syncAllCommunities({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastFullSyncAt < 10000) {
    return { skipped: true };
  }
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      const sConn = getStudentConn();
      const iConn = getInstructorConn();
      const aConn = getAdminConn();

      if (sConn.readyState !== 1 || iConn.readyState !== 1 || aConn.readyState !== 1) {
        return { skipped: true, reason: 'databases_not_ready' };
      }

      const [
        adminCohorts,
        adminCourses,
        adminUsers,
        adminEnrollments,
        adminInstProfiles,
        instCohorts,
        instCourses,
        instUsers,
        instEnrollRefs,
        instStudentRefs,
        studCohorts,
        studCourses,
        studUsers,
        studEnrollments,
      ] = await Promise.all([
        aConn.db.collection('cohorts').find({}).toArray(),
        aConn.db.collection('courses').find({}).toArray(),
        aConn.db.collection('users').find({}).toArray(),
        aConn.db.collection('enrollments').find({}).toArray(),
        aConn.db.collection('instructorprofiles').find({}).toArray(),
        iConn.db.collection('cohorts').find({}).toArray(),
        iConn.db.collection('courses').find({}).toArray(),
        iConn.db.collection('users').find({}).toArray(),
        iConn.db.collection('enrollmentreferences').find({}).toArray(),
        iConn.db.collection('studentreferences').find({}).toArray(),
        sConn.db.collection('cohorts').find({}).toArray(),
        sConn.db.collection('courses').find({}).toArray(),
        sConn.db.collection('users').find({}).toArray(),
        sConn.db.collection('enrollments').find({}).toArray(),
      ]);

      // Index maps
      const adminCourseById = new Map(adminCourses.map((c) => [String(c._id), c]));
      const studCourseById = new Map(studCourses.map((c) => [String(c._id), c]));
      const instCourseById = new Map(instCourses.map((c) => [String(c._id), c]));

      const adminUserById = new Map(adminUsers.map((u) => [String(u._id), u]));
      const adminUserByEmail = new Map(adminUsers.map((u) => [norm(u.email), u]));
      const studUserById = new Map(studUsers.map((u) => [String(u._id), u]));
      const studUserByEmail = new Map(studUsers.map((u) => [norm(u.email), u]));
      const instUserById = new Map(instUsers.map((u) => [String(u._id), u]));
      const instUserByEmail = new Map(instUsers.map((u) => [norm(u.email), u]));
      const instProfByUserId = new Map(adminInstProfiles.map((p) => [String(p.user), p]));
      const instStudentRefById = new Map(instStudentRefs.map((sr) => [String(sr._id), sr]));

      // Build unified Cohort buckets
      const buckets = [];
      const matchedStudCohortIds = new Set();
      const matchedInstCohortIds = new Set();

      const resolveCanonicalCourseId = (courseIdCandidate, courseTitleCandidate) => {
        if (courseIdCandidate) {
          const cid = String(courseIdCandidate);
          if (adminCourseById.has(cid)) return cid;
          const ic = instCourseById.get(cid);
          if (ic?.externalCourseId && adminCourseById.has(String(ic.externalCourseId))) {
            return String(ic.externalCourseId);
          }
          if (ic?.externalCourseId && studCourseById.has(String(ic.externalCourseId))) {
            return String(ic.externalCourseId);
          }
          if (studCourseById.has(cid)) return cid;
        }
        if (courseTitleCandidate) {
          const tNorm = norm(courseTitleCandidate);
          const ac = adminCourses.find((c) => norm(c.title) === tNorm);
          if (ac) return String(ac._id);
          const sc = studCourses.find((c) => norm(c.title) === tNorm);
          if (sc) return String(sc._id);
        }
        return courseIdCandidate ? String(courseIdCandidate) : '';
      };

      // 1. Seed buckets from Admin Cohorts
      for (const ac of adminCohorts) {
        const acId = String(ac._id);
        const courseId = resolveCanonicalCourseId(ac.program, null);
        const acNameNorm = norm(ac.name);

        // Find matching Student cohort
        const sc = studCohorts.find(
          (s) =>
            String(s._id) === acId ||
            (String(s.course) === courseId && norm(s.name) === acNameNorm)
        );
        if (sc) matchedStudCohortIds.add(String(sc._id));

        // Find matching Instructor cohort
        const ic = instCohorts.find((x) => {
          if (String(x._id) === acId || String(x.externalCohortId || '') === acId) return true;
          const icCourseObj = instCourseById.get(String(x.course));
          const icCanonicalCourseId = resolveCanonicalCourseId(x.course, icCourseObj?.name);
          return icCanonicalCourseId === courseId && norm(x.name) === acNameNorm;
        });
        if (ic) matchedInstCohortIds.add(String(ic._id));

        buckets.push({
          cohortKey: `admin:${acId}`,
          adminCohort: ac,
          studentCohort: sc || null,
          instructorCohort: ic || null,
          courseId,
        });
      }

      // 2. Add any Student Cohorts not linked to an Admin Cohort
      for (const sc of studCohorts) {
        const scId = String(sc._id);
        if (matchedStudCohortIds.has(scId)) continue;
        const courseId = resolveCanonicalCourseId(sc.course, null);
        const scNameNorm = norm(sc.name);

        const ic = instCohorts.find((x) => {
          if (matchedInstCohortIds.has(String(x._id))) return false;
          if (String(x._id) === scId || String(x.externalCohortId || '') === scId) return true;
          const icCourseObj = instCourseById.get(String(x.course));
          const icCanonicalCourseId = resolveCanonicalCourseId(x.course, icCourseObj?.name);
          return icCanonicalCourseId === courseId && norm(x.name) === scNameNorm;
        });
        if (ic) matchedInstCohortIds.add(String(ic._id));

        buckets.push({
          cohortKey: `student:${scId}`,
          adminCohort: null,
          studentCohort: sc,
          instructorCohort: ic || null,
          courseId,
        });
      }

      // 3. Add any Instructor Cohorts not yet linked (e.g. dev cohorts SSF-01, SCB-01, OMI-01)
      for (const ic of instCohorts) {
        const icId = String(ic._id);
        if (matchedInstCohortIds.has(icId)) continue;
        const icCourseObj = instCourseById.get(String(ic.course));
        const courseId = resolveCanonicalCourseId(ic.course, icCourseObj?.name);

        buckets.push({
          cohortKey: `inst:${icId}`,
          adminCohort: null,
          studentCohort: null,
          instructorCohort: ic,
          courseId,
        });
      }

      // Reconcile each bucket
      for (const b of buckets) {
        const adminC = b.adminCohort;
        const studC = b.studentCohort;
        const instC = b.instructorCohort;

        const adminCourseObj = b.courseId ? adminCourseById.get(b.courseId) : null;
        const studCourseObj = b.courseId ? studCourseById.get(b.courseId) : null;
        const instCourseObj = instC ? instCourseById.get(String(instC.course)) : null;

        const courseTitle =
          adminCourseObj?.title ||
          studCourseObj?.title ||
          instCourseObj?.name ||
          'EGSA Space Academy Program';
        const courseCode =
          adminCourseObj?.code ||
          instCourseObj?.code ||
          studCourseObj?.code ||
          '';
        const cohortName = adminC?.name || studC?.name || instC?.name || 'Cohort';
        const division =
          adminC?.division ||
          adminCourseObj?.division ||
          studCourseObj?.division ||
          'UNIVERSITY';

        // Build assigned instructors list for this cohort
        const instructorMap = new Map();
        const addInstructorCandidate = (email, adminU, instU) => {
          const em = norm(email || adminU?.email || instU?.email);
          if (!em) return;
          const resolvedAdmin = adminU || adminUserByEmail.get(em) || null;
          const resolvedInst = instU || instUserByEmail.get(em) || null;
          if (resolvedAdmin && resolvedAdmin.isActive === false) return;
          if (resolvedInst && (resolvedInst.isActive === false || (resolvedInst.status && resolvedInst.status !== 'active'))) {
            return;
          }
          const prof = resolvedAdmin ? instProfByUserId.get(String(resolvedAdmin._id)) : null;
          instructorMap.set(em, {
            email: em,
            fullName:
              resolvedInst?.name ||
              resolvedInst?.fullName ||
              resolvedAdmin?.fullName ||
              'Instructor',
            adminUserId: resolvedAdmin?._id || null,
            instructorUserId: resolvedInst?._id || null,
            title: resolvedInst?.professional?.title || prof?.title || 'Instructor',
            avatarUrl: resolvedInst?.avatarUrl || '',
          });
        };

        if (adminC?.instructor) {
          const au = adminUserById.get(String(adminC.instructor));
          if (au) addInstructorCandidate(au.email, au, null);
        }
        if (instC?.instructor) {
          const iu = instUserById.get(String(instC.instructor));
          if (iu) addInstructorCandidate(iu.email, null, iu);
        }
        if (instructorMap.size === 0 && adminCourseObj?.assignedInstructor) {
          const au = adminUserById.get(String(adminCourseObj.assignedInstructor));
          if (au) addInstructorCandidate(au.email, au, null);
        }
        if (instructorMap.size === 0 && instCourseObj?.assignedInstructor) {
          const iu = instUserById.get(String(instCourseObj.assignedInstructor));
          if (iu) addInstructorCandidate(iu.email, null, iu);
        }

        const assignedInstructors = Array.from(instructorMap.values());

        // Check existing community by cohortKey OR matching any of the 3 cohort IDs
        const orFilters = [{ cohortKey: b.cohortKey }];
        if (adminC) orFilters.push({ adminCohortId: adminC._id });
        if (studC) orFilters.push({ studentCohortId: studC._id });
        if (instC) orFilters.push({ instructorCohortId: instC._id });

        let community = await CohortCommunity.findOne({ $or: orFilters });

        const rawStatus = String(adminC?.status || studC?.status || instC?.status || '').toUpperCase();
        const isCohortCancelled = rawStatus === 'CANCELLED';

        if (!community) {
          community = await CohortCommunity.create({
            cohortKey: b.cohortKey,
            adminCohortId: adminC?._id || null,
            studentCohortId: studC?._id || null,
            instructorCohortId: instC?._id || null,
            courseId: b.courseId && mongoose.Types.ObjectId.isValid(b.courseId)
              ? new mongoose.Types.ObjectId(b.courseId)
              : null,
            instructorCourseId: instCourseObj?._id || null,
            courseTitle,
            courseCode,
            cohortName,
            division: division === 'PRE_UNIVERSITY' ? 'PRE_UNIVERSITY' : 'UNIVERSITY',
            status: isCohortCancelled ? 'ARCHIVED' : 'ACTIVE',
            assignedInstructors,
          });
        } else {
          community.cohortKey = b.cohortKey;
          if (adminC) community.adminCohortId = adminC._id;
          if (studC) community.studentCohortId = studC._id;
          if (instC) community.instructorCohortId = instC._id;
          if (b.courseId && mongoose.Types.ObjectId.isValid(b.courseId)) {
            community.courseId = new mongoose.Types.ObjectId(b.courseId);
          }
          if (instCourseObj) community.instructorCourseId = instCourseObj._id;
          community.courseTitle = courseTitle;
          community.courseCode = courseCode;
          community.cohortName = cohortName;
          community.division = division === 'PRE_UNIVERSITY' ? 'PRE_UNIVERSITY' : 'UNIVERSITY';
          community.assignedInstructors = assignedInstructors;
          if (isCohortCancelled && community.status === 'ACTIVE') {
            community.status = 'ARCHIVED';
          }
          await community.save();
        }

        // Collect all eligible enrolled students for this cohort across all 3 DBs
        const eligibleStudents = new Map();
        const addStudentCandidate = ({ email, studentUser, adminUser, enrollmentId }) => {
          const em = norm(email || studentUser?.email || adminUser?.email);
          if (!em) return;
          const su = studentUser || studUserByEmail.get(em) || null;
          const au = adminUser || adminUserByEmail.get(em) || null;
          // Ensure student account is active/not suspended
          if (su && (su.isActive === false || ['suspended', 'disabled'].includes(su.accountStatus))) {
            return;
          }
          if (au && au.isActive === false) return;

          eligibleStudents.set(em, {
            email: em,
            fullName: su?.fullName || au?.fullName || 'Academy Student',
            studentUserId: su?._id || null,
            adminUserId: au?._id || null,
            enrollmentId: enrollmentId ? String(enrollmentId) : '',
            avatarUrl: su?.avatarUrl || '',
          });
        };

        // From Student DB enrollments
        const studMatchIds = new Set(
          [adminC?._id, studC?._id, instC?._id].filter(Boolean).map(String)
        );
        for (const enr of studEnrollments) {
          if (!ACTIVE_STUDENT_STATUSES.has(enr.status)) continue;
          if (enr.cohort && studMatchIds.has(String(enr.cohort))) {
            const su = studUserById.get(String(enr.student));
            if (su) addStudentCandidate({ email: su.email, studentUser: su, enrollmentId: enr._id });
          }
        }

        // From Admin DB enrollments
        if (adminC) {
          for (const enr of adminEnrollments) {
            if (!ACTIVE_ADMIN_STATUSES.has(enr.status)) continue;
            if (enr.cohort && String(enr.cohort) === String(adminC._id)) {
              const au = adminUserById.get(String(enr.student));
              const su = studUserById.get(String(enr.student)) || (au ? studUserByEmail.get(norm(au.email)) : null);
              if (au || su) {
                addStudentCandidate({
                  email: au?.email || su?.email,
                  studentUser: su,
                  adminUser: au,
                  enrollmentId: enr._id,
                });
              }
            }
          }
        }

        // From Instructor DB enrollment references
        if (instC) {
          for (const er of instEnrollRefs) {
            if (!ACTIVE_INST_STATUSES.has(er.status)) continue;
            if (String(er.cohort) === String(instC._id)) {
              const sref = instStudentRefById.get(String(er.student));
              if (sref) {
                const su =
                  (sref.externalStudentId && studUserById.get(String(sref.externalStudentId))) ||
                  studUserByEmail.get(norm(sref.email));
                addStudentCandidate({
                  email: sref.email || su?.email,
                  studentUser: su,
                  enrollmentId: er.externalEnrollmentId || er._id,
                });
              }
            }
          }
        }

        // Reconcile CommunityMembership documents for this community
        const existingMemberships = await CommunityMembership.find({ community: community._id });
        const membershipByEmail = new Map(existingMemberships.map((m) => [norm(m.email), m]));

        // Upsert eligible instructors
        for (const inst of assignedInstructors) {
          const existing = membershipByEmail.get(inst.email);
          if (!existing) {
            await CommunityMembership.create({
              community: community._id,
              email: inst.email,
              fullName: inst.fullName,
              avatarUrl: inst.avatarUrl,
              memberRole: 'instructor',
              instructorUserId: inst.instructorUserId,
              adminUserId: inst.adminUserId,
              sourceStatus: 'ELIGIBLE',
              manualOverride: 'NONE',
              isActive: true,
              history: [
                {
                  action: 'INSTRUCTOR_ASSIGNED',
                  reason: `Assigned to ${cohortName}`,
                  actorEmail: 'system',
                  actorRole: 'system',
                },
              ],
            });
          } else {
            let changed = false;
            if (existing.memberRole !== 'instructor') {
              existing.memberRole = 'instructor';
              changed = true;
            }
            if (existing.fullName !== inst.fullName) {
              existing.fullName = inst.fullName;
              changed = true;
            }
            if (inst.instructorUserId && String(existing.instructorUserId) !== String(inst.instructorUserId)) {
              existing.instructorUserId = inst.instructorUserId;
              changed = true;
            }
            if (inst.adminUserId && String(existing.adminUserId) !== String(inst.adminUserId)) {
              existing.adminUserId = inst.adminUserId;
              changed = true;
            }
            if (existing.sourceStatus !== 'ELIGIBLE') {
              existing.sourceStatus = 'ELIGIBLE';
              existing.history.push({
                action: 'INSTRUCTOR_REASSIGNED',
                reason: `Instructor assignment active for ${cohortName}`,
                actorEmail: 'system',
                actorRole: 'system',
              });
              changed = true;
            }
            const desiredActive =
              existing.manualOverride === 'GRANTED' ||
              (existing.manualOverride === 'NONE' && existing.sourceStatus === 'ELIGIBLE');
            if (existing.isActive !== desiredActive) {
              existing.isActive = desiredActive;
              changed = true;
            }
            if (changed) await existing.save();
          }
        }

        // Upsert eligible students
        for (const st of eligibleStudents.values()) {
          // If same email is assigned instructor, instructor role takes precedence
          if (instructorMap.has(st.email)) continue;

          const existing = membershipByEmail.get(st.email);
          if (!existing) {
            await CommunityMembership.create({
              community: community._id,
              email: st.email,
              fullName: st.fullName,
              avatarUrl: st.avatarUrl,
              memberRole: 'student',
              studentUserId: st.studentUserId,
              adminUserId: st.adminUserId,
              enrollmentId: st.enrollmentId,
              sourceStatus: 'ELIGIBLE',
              manualOverride: 'NONE',
              isActive: true,
              history: [
                {
                  action: 'STUDENT_ENROLLED',
                  reason: `Eligible enrollment in ${cohortName}`,
                  actorEmail: 'system',
                  actorRole: 'system',
                },
              ],
            });
          } else {
            let changed = false;
            if (existing.fullName !== st.fullName) {
              existing.fullName = st.fullName;
              changed = true;
            }
            if (st.studentUserId && String(existing.studentUserId) !== String(st.studentUserId)) {
              existing.studentUserId = st.studentUserId;
              changed = true;
            }
            if (st.adminUserId && String(existing.adminUserId) !== String(st.adminUserId)) {
              existing.adminUserId = st.adminUserId;
              changed = true;
            }
            if (st.enrollmentId && existing.enrollmentId !== st.enrollmentId) {
              existing.enrollmentId = st.enrollmentId;
              changed = true;
            }
            if (existing.sourceStatus !== 'ELIGIBLE') {
              existing.sourceStatus = 'ELIGIBLE';
              existing.revokedAt = null;
              existing.history.push({
                action: 'ENROLLMENT_RESTORED',
                reason: `Enrollment eligible again in ${cohortName}`,
                actorEmail: 'system',
                actorRole: 'system',
              });
              changed = true;
            }
            const desiredActive =
              existing.manualOverride === 'GRANTED' ||
              (existing.manualOverride === 'NONE' && existing.sourceStatus === 'ELIGIBLE');
            if (existing.isActive !== desiredActive) {
              existing.isActive = desiredActive;
              changed = true;
            }
            if (changed) await existing.save();
          }
        }

        // Revoke memberships no longer eligible in source records (unless manually GRANTED by Admin)
        for (const m of existingMemberships) {
          const em = norm(m.email);
          const stillEligible =
            (m.memberRole === 'instructor' && instructorMap.has(em)) ||
            (m.memberRole === 'student' && eligibleStudents.has(em)) ||
            m.memberRole === 'admin';

          if (!stillEligible && m.sourceStatus !== 'INELIGIBLE') {
            m.sourceStatus = 'INELIGIBLE';
            m.isActive = m.manualOverride === 'GRANTED';
            if (!m.isActive) m.revokedAt = new Date();
            m.history.push({
              action: m.memberRole === 'instructor' ? 'INSTRUCTOR_UNASSIGNED' : 'ENROLLMENT_INELIGIBLE',
              reason:
                m.memberRole === 'instructor'
                  ? 'Instructor no longer assigned to this cohort'
                  : 'Student enrollment cancelled, withdrawn, or inactive',
              actorEmail: 'system',
              actorRole: 'system',
            });
            await m.save();
          }
        }

        // Refresh community counts
        const [studentCount, instructorCount] = await Promise.all([
          CommunityMembership.countDocuments({
            community: community._id,
            memberRole: 'student',
            isActive: true,
          }),
          CommunityMembership.countDocuments({
            community: community._id,
            memberRole: 'instructor',
            isActive: true,
          }),
        ]);

        community.stats.studentCount = studentCount;
        community.stats.instructorCount = instructorCount;
        community.stats.memberCount = studentCount + instructorCount;
        await community.save();
      }

      lastFullSyncAt = Date.now();
      return { success: true, communitiesCount: buckets.length };
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

module.exports = {
  syncAllCommunities,
};
