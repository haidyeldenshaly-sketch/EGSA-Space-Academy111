/**
 * EGSA Space Academy – Official Demo Accounts & Course Seeding Script
 * 
 * Sets up complete, functioning demo accounts and cross-linked educational data
 * across all three database partitions:
 *   1. Student Database: egsa_academy
 *   2. Instructor Database: egsa_instructor
 *   3. Admin Database: esa_academy
 * 
 * Safe and idempotent: can be executed repeatedly without generating duplicate
 * accounts, courses, or conflicting records.
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MONGO_BASE = process.env.MONGO_URI_BASE || 'mongodb://127.0.0.1:27017';

// Authoritative Demo Identifiers
const IDS = {
  COURSE: new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866b'),
  SUPER_ADMIN: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038660'),
  STUDENT: new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866a'),
  INSTRUCTOR: new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866c'),
  UNI_ADMIN: new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866d'),
  COHORT: new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866e'),
  APPLICATION: new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866f'),
  ENROLLMENT: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038670'),
  INVOICE: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038671'),
  ASSESSMENT: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038672'),
  SUBMISSION: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038673'),
  SESSION_1: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038674'),
  SESSION_2: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038675'),
  SESSION_3: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038676'),
  SESSION_4: new mongoose.Types.ObjectId('6ad68d5c553bc1845e038677'),
};

const CREDENTIALS = {
  student: {
    name: 'Kareem Mahmoud El-Masry',
    email: 'demo.student@egsa.invalid',
    password: 'EgsaDemoStudent2026!',
    role: 'student',
    division: 'UNIVERSITY',
    nationalId: '30305150123456',
    phone: '+201012345678',
  },
  instructor: {
    name: 'Dr. Hazem Farouk',
    email: 'demo.instructor@egsa.invalid',
    password: 'EgsaDemoInstructor2026!',
    role: 'instructor',
    division: 'UNIVERSITY',
    phone: '+201123456789',
  },
  uniAdmin: {
    name: 'Dr. Mostafa El-Kholy',
    email: 'demo.uni.admin@egsa.invalid',
    password: 'EgsaDemoAdmin2026!',
    role: 'UNIVERSITY_ADMIN',
    division: 'UNIVERSITY',
  },
  superAdmin: {
    name: 'Super Administrator',
    email: 'superadmin@esa.dev',
    password: 'Password123!',
    role: 'SUPER_ADMIN',
    division: 'all',
  },
};

async function seed() {
  console.log('===============================================================');
  console.log('EGSA Space Academy — Initializing Demo Environment Seeding...');
  console.log('===============================================================');

  const studentDb = await mongoose.createConnection(`${MONGO_BASE}/egsa_academy`).asPromise();
  const instDb = await mongoose.createConnection(`${MONGO_BASE}/egsa_instructor`).asPromise();
  const adminDb = await mongoose.createConnection(`${MONGO_BASE}/esa_academy`).asPromise();

  console.log('Connected to all 3 databases: egsa_academy, egsa_instructor, esa_academy');

  // Generate Authoritative Password Hashes (bcrypt salt 10)
  const studentHash = await bcrypt.hash(CREDENTIALS.student.password, 10);
  const instructorHash = await bcrypt.hash(CREDENTIALS.instructor.password, 10);
  const adminHash = await bcrypt.hash(CREDENTIALS.uniAdmin.password, 10);
  const superAdminHash = await bcrypt.hash(CREDENTIALS.superAdmin.password, 10);

  const adminPermissions = [
    'STUDENTS_VIEW', 'STUDENTS_MANAGE',
    'INSTRUCTORS_VIEW', 'INSTRUCTORS_MANAGE',
    'PROGRAMS_VIEW', 'PROGRAMS_MANAGE',
    'COHORTS_VIEW', 'COHORTS_MANAGE',
    'APPLICATIONS_VIEW', 'APPLICATIONS_REVIEW',
    'ASSESSMENTS_VIEW', 'ASSESSMENTS_MANAGE',
    'ENROLLMENTS_VIEW', 'ENROLLMENTS_MANAGE',
    'FINANCE_VIEW', 'FINANCE_MANAGE',
    'CERTIFICATES_VIEW', 'CERTIFICATES_MANAGE',
    'NOTIFICATIONS_VIEW', 'REPORTS_VIEW', 'AUDIT_LOGS_VIEW'
  ];

  // ---------------------------------------------------------------------------
  // 0. SUPER ADMIN ACCOUNT (esa_academy)
  // ---------------------------------------------------------------------------
  console.log('\n[0/7] Provisioning Super Admin (Super Administrator)...');
  let superAdminDoc = await adminDb.db.collection('users').findOne({ email: CREDENTIALS.superAdmin.email.toLowerCase() });
  if (!superAdminDoc) {
    superAdminDoc = {
      _id: IDS.SUPER_ADMIN,
      fullName: CREDENTIALS.superAdmin.name,
      email: CREDENTIALS.superAdmin.email.toLowerCase(),
      passwordHash: superAdminHash,
      password: superAdminHash,
      role: 'SUPER_ADMIN',
      division: 'all',
      isActive: true,
      permissions: adminPermissions,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await adminDb.db.collection('users').insertOne(superAdminDoc);
  } else {
    await adminDb.db.collection('users').updateOne(
      { _id: superAdminDoc._id },
      {
        $set: {
          fullName: CREDENTIALS.superAdmin.name,
          passwordHash: superAdminHash,
          password: superAdminHash,
          role: 'SUPER_ADMIN',
          division: 'all',
          isActive: true,
          permissions: adminPermissions,
          updatedAt: new Date(),
        },
      }
    );
  }
  console.log('   ✓ Super Admin provisioned with division all and full permissions.');

  // ---------------------------------------------------------------------------
  // 1. UNIVERSITY ADMIN ACCOUNT (esa_academy)
  // ---------------------------------------------------------------------------
  console.log('\n[1/7] Provisioning University Admin (Dr. Mostafa El-Kholy)...');

  let adminUserDoc = await adminDb.db.collection('users').findOne({ email: CREDENTIALS.uniAdmin.email.toLowerCase() });
  if (!adminUserDoc) {
    adminUserDoc = {
      _id: IDS.UNI_ADMIN,
      fullName: CREDENTIALS.uniAdmin.name,
      email: CREDENTIALS.uniAdmin.email.toLowerCase(),
      passwordHash: adminHash,
      password: adminHash,
      role: 'UNIVERSITY_ADMIN',
      division: 'UNIVERSITY',
      isActive: true,
      permissions: adminPermissions,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await adminDb.db.collection('users').insertOne(adminUserDoc);
  } else {
    await adminDb.db.collection('users').updateOne(
      { _id: adminUserDoc._id },
      {
        $set: {
          fullName: CREDENTIALS.uniAdmin.name,
          passwordHash: adminHash,
          password: adminHash,
          role: 'UNIVERSITY_ADMIN',
          division: 'UNIVERSITY',
          isActive: true,
          permissions: adminPermissions,
          updatedAt: new Date(),
        },
      }
    );
  }

  const effectiveAdminId = adminUserDoc._id;

  await adminDb.db.collection('adminscopes').updateOne(
    { user: effectiveAdminId },
    {
      $set: {
        user: effectiveAdminId,
        division: 'UNIVERSITY',
        grantedAt: new Date(),
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
  console.log('   ✓ University Admin provisioned with division UNIVERSITY and full permissions.');

  // ---------------------------------------------------------------------------
  // 2. INSTRUCTOR ACCOUNT (egsa_instructor & esa_academy mirror)
  // ---------------------------------------------------------------------------
  console.log('\n[2/7] Provisioning Instructor (Dr. Hazem Farouk)...');

  // Instructor DB (egsa_instructor)
  let instUserDoc = await instDb.db.collection('users').findOne({ email: CREDENTIALS.instructor.email.toLowerCase() });
  if (!instUserDoc) {
    instUserDoc = {
      _id: IDS.INSTRUCTOR,
      name: CREDENTIALS.instructor.name,
      fullName: CREDENTIALS.instructor.name,
      email: CREDENTIALS.instructor.email.toLowerCase(),
      passwordHash: instructorHash,
      password: instructorHash,
      role: 'instructor',
      status: 'active',
      isActive: true,
      phone: CREDENTIALS.instructor.phone,
      professional: {
        title: 'Lead Ground Station & CubeSat Scientist',
        organization: 'Egyptian Space Agency (EGSA) - Space City',
        expertise: 'CubeSat Telemetry, Satellite RF Subsystems, SDR & Ground Station Networks',
      },
      preferredLanguage: 'en',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await instDb.db.collection('users').insertOne(instUserDoc);
  } else {
    await instDb.db.collection('users').updateOne(
      { _id: instUserDoc._id },
      {
        $set: {
          name: CREDENTIALS.instructor.name,
          fullName: CREDENTIALS.instructor.name,
          passwordHash: instructorHash,
          password: instructorHash,
          role: 'instructor',
          status: 'active',
          isActive: true,
          phone: CREDENTIALS.instructor.phone,
          updatedAt: new Date(),
        },
      }
    );
  }

  const effectiveInstId = instUserDoc._id;

  // Admin DB Mirror (esa_academy)
  let adminInstDoc = await adminDb.db.collection('users').findOne({ email: CREDENTIALS.instructor.email.toLowerCase() });
  if (!adminInstDoc) {
    adminInstDoc = {
      _id: effectiveInstId,
      fullName: CREDENTIALS.instructor.name,
      email: CREDENTIALS.instructor.email.toLowerCase(),
      passwordHash: instructorHash,
      password: instructorHash,
      role: 'INSTRUCTOR',
      division: 'UNIVERSITY',
      isActive: true,
      phone: CREDENTIALS.instructor.phone,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await adminDb.db.collection('users').insertOne(adminInstDoc);
  } else {
    await adminDb.db.collection('users').updateOne(
      { _id: adminInstDoc._id },
      {
        $set: {
          fullName: CREDENTIALS.instructor.name,
          passwordHash: instructorHash,
          password: instructorHash,
          role: 'INSTRUCTOR',
          division: 'UNIVERSITY',
          isActive: true,
          phone: CREDENTIALS.instructor.phone,
          updatedAt: new Date(),
        },
      }
    );
  }

  await adminDb.db.collection('instructorprofiles').updateOne(
    { user: adminInstDoc._id },
    {
      $set: {
        user: adminInstDoc._id,
        name: CREDENTIALS.instructor.name,
        email: CREDENTIALS.instructor.email.toLowerCase(),
        division: 'UNIVERSITY',
        title: 'Lead Ground Station & CubeSat Scientist',
        specialization: 'Satellite Telemetry & RF Ground Systems',
        bio: 'Senior aerospace scientist at Egyptian Space Agency with over 15 years experience in CubeSat communications and satellite tracking.',
        phone: CREDENTIALS.instructor.phone,
        isActive: true,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
  console.log('   ✓ Instructor provisioned in egsa_instructor and mirrored in esa_academy.');

  // ---------------------------------------------------------------------------
  // 3. STUDENT ACCOUNT (egsa_academy & esa_academy mirror & instructor ref)
  // ---------------------------------------------------------------------------
  console.log('\n[3/7] Provisioning Student (Kareem Mahmoud El-Masry)...');

  // Student DB (egsa_academy)
  let studentUserDoc = await studentDb.db.collection('users').findOne({ email: CREDENTIALS.student.email.toLowerCase() });
  if (!studentUserDoc) {
    studentUserDoc = {
      _id: IDS.STUDENT,
      fullName: CREDENTIALS.student.name,
      email: CREDENTIALS.student.email.toLowerCase(),
      password: studentHash,
      phone: CREDENTIALS.student.phone,
      nationalId: CREDENTIALS.student.nationalId,
      role: 'student',
      division: 'UNIVERSITY',
      accountStatus: 'active',
      isEmailVerified: true,
      isActive: true,
      registrationNumber: 'EGSA-CADET-2026',
      preferredLanguage: 'en',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await studentDb.db.collection('users').insertOne(studentUserDoc);
  } else {
    await studentDb.db.collection('users').updateOne(
      { _id: studentUserDoc._id },
      {
        $set: {
          fullName: CREDENTIALS.student.name,
          password: studentHash,
          phone: CREDENTIALS.student.phone,
          nationalId: CREDENTIALS.student.nationalId,
          role: 'student',
          division: 'UNIVERSITY',
          accountStatus: 'active',
          isEmailVerified: true,
          isActive: true,
          registrationNumber: 'EGSA-CADET-2026',
          updatedAt: new Date(),
        },
      }
    );
  }

  const effectiveStudentId = studentUserDoc._id;

  await studentDb.db.collection('studentprofiles').updateOne(
    { user: effectiveStudentId },
    {
      $set: {
        user: effectiveStudentId,
        division: 'UNIVERSITY',
        status: 'student',
        university: 'Cairo University',
        institution: 'Cairo University - Faculty of Engineering',
        faculty: 'Faculty of Engineering',
        department: 'Aerospace Engineering',
        major: 'Aerospace Engineering (Avionics & Space Systems)',
        academicYear: 'Senior 1 (Year 4)',
        graduationYear: 2027,
        gpa: 3.85,
        phone: CREDENTIALS.student.phone,
        nationalId: CREDENTIALS.student.nationalId,
        skills: [
          'CubeSat Architecture',
          'RF Telemetry & Link Budgets',
          'Orbital Mechanics',
          'MATLAB / Simulink',
          'Python',
          'Doppler Shift Compensation',
          'SDR Ground Stations',
        ],
        experience: [
          'EGSA CubeSat Hands-on Workshop 2025',
          'National CanSat Competition Finalist 2024',
        ],
        previousTraining: ['Introduction to Satellite Systems - EGSA Space Academy 2025'],
        profileCompleted: true,
        profileCompletionPercentage: 100,
        personalInfo: {
          fullName: CREDENTIALS.student.name,
          email: CREDENTIALS.student.email,
          phone: CREDENTIALS.student.phone,
          nationalId: CREDENTIALS.student.nationalId,
          city: 'Cairo',
          country: 'Egypt',
        },
        academicInfo: {
          university: 'Cairo University',
          faculty: 'Faculty of Engineering',
          department: 'Aerospace Engineering',
          studyYear: 'Senior 1 (Year 4)',
          gpa: 3.85,
        },
        spaceExperience: {
          hasPriorTraining: true,
          details: 'Hands-on telemetry reception during EGSA Space Week.',
        },
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Admin DB Student Mirror (esa_academy)
  let adminStudentDoc = await adminDb.db.collection('users').findOne({ email: CREDENTIALS.student.email.toLowerCase() });
  if (!adminStudentDoc) {
    adminStudentDoc = {
      _id: effectiveStudentId,
      fullName: CREDENTIALS.student.name,
      email: CREDENTIALS.student.email.toLowerCase(),
      passwordHash: studentHash,
      password: studentHash,
      role: 'STUDENT',
      division: 'UNIVERSITY',
      isActive: true,
      phone: CREDENTIALS.student.phone,
      nationalId: CREDENTIALS.student.nationalId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await adminDb.db.collection('users').insertOne(adminStudentDoc);
  } else {
    await adminDb.db.collection('users').updateOne(
      { _id: adminStudentDoc._id },
      {
        $set: {
          fullName: CREDENTIALS.student.name,
          passwordHash: studentHash,
          password: studentHash,
          role: 'STUDENT',
          division: 'UNIVERSITY',
          isActive: true,
          phone: CREDENTIALS.student.phone,
          nationalId: CREDENTIALS.student.nationalId,
          updatedAt: new Date(),
        },
      }
    );
  }

  await adminDb.db.collection('studentprofiles').updateOne(
    { user: adminStudentDoc._id },
    {
      $set: {
        user: adminStudentDoc._id,
        division: 'UNIVERSITY',
        institution: 'Cairo University - Faculty of Engineering',
        major: 'Aerospace Engineering (Avionics & Space Systems)',
        academicYear: 'Senior 1 (Year 4)',
        phone: CREDENTIALS.student.phone,
        nationalId: CREDENTIALS.student.nationalId,
        gpa: 3.85,
        skills: ['CubeSat Architecture', 'RF Telemetry', 'Orbital Mechanics', 'MATLAB', 'Python'],
        notes: 'High-performing candidate enrolled in CubeSat Telemetry & Ground Stations.',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Instructor DB StudentReference (egsa_instructor)
  let instStudentRef = await instDb.db.collection('studentreferences').findOne({ externalStudentId: effectiveStudentId.toString() });
  if (!instStudentRef) {
    instStudentRef = {
      externalStudentId: effectiveStudentId.toString(),
      name: CREDENTIALS.student.name,
      email: CREDENTIALS.student.email.toLowerCase(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const refRes = await instDb.db.collection('studentreferences').insertOne(instStudentRef);
    instStudentRef._id = refRes.insertedId;
  } else {
    await instDb.db.collection('studentreferences').updateOne(
      { _id: instStudentRef._id },
      {
        $set: {
          name: CREDENTIALS.student.name,
          email: CREDENTIALS.student.email.toLowerCase(),
          updatedAt: new Date(),
        },
      }
    );
  }
  console.log('   ✓ Student provisioned with verified status, full profile, and cross-DB mirrors.');

  // ---------------------------------------------------------------------------
  // 4. DEMO COURSE: CubeSat Telemetry & Ground Stations (6ad68d5c553bc1845e03866b)
  // ---------------------------------------------------------------------------
  console.log('\n[4/7] Setting up Demo Course (CubeSat Telemetry & Ground Stations)...');

  const courseOverview =
    'Comprehensive hands-on training program designed by Egyptian Space Agency engineers covering CubeSat telemetry protocols, UHF/VHF tracking, Doppler shift compensation, ground station rotator hardware, and live satellite pass monitoring.';

  // Admin DB (esa_academy)
  await adminDb.db.collection('courses').updateOne(
    { _id: IDS.COURSE },
    {
      $set: {
        title: 'CubeSat Telemetry & Ground Stations',
        description: courseOverview,
        division: 'UNIVERSITY',
        level: 'INTERMEDIATE',
        targetAudience: 'Aerospace, Communications, and Computer Engineering Undergraduates & Specialists',
        price: 3500,
        capacity: 30,
        occupiedSeats: 1,
        deliveryMode: 'HYBRID',
        category: 'Satellite Communications',
        status: 'ACTIVE',
        isArchived: false,
        assignedInstructors: [effectiveInstId],
        assignedInstructor: effectiveInstId,
        createdBy: effectiveAdminId,
        updatedBy: effectiveAdminId,
        startDate: new Date('2026-03-01'),
        endDate: new Date('2026-05-30'),
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.COURSE,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Student DB (egsa_academy)
  await studentDb.db.collection('courses').updateOne(
    { _id: IDS.COURSE },
    {
      $set: {
        title: 'CubeSat Telemetry & Ground Stations',
        titleEn: 'CubeSat Telemetry & Ground Stations',
        slug: 'cubesat-telemetry-ground-stations',
        level: 'Intermediate',
        levelTier: 'Intermediate',
        category: 'Satellite Communications',
        deliveryMode: 'Hybrid',
        duration: '8 weeks',
        durationWeeks: 8,
        price: 3500,
        currency: 'EGP',
        location: 'Egyptian Space City - Space Academy Ground Station Lab',
        instructor: CREDENTIALS.instructor.name,
        instructorEmail: CREDENTIALS.instructor.email.toLowerCase(),
        seatsTaken: 1,
        status: 'Open',
        contentStatus: 'published',
        published: true,
        active: true,
        isActive: true,
        division: 'UNIVERSITY',
        goals: [
          'Design and configure UHF/VHF Yagi antenna arrays for low Earth orbit satellite tracking',
          'Calculate accurate RF link budgets considering atmospheric attenuation and free-space path loss',
          'Decode real-time AX.25 and CCSDS telemetry frames from orbiting CubeSats using Software Defined Radio',
          'Operate automated satellite pass tracking rotators with Doppler frequency shift compensation',
        ],
        syllabus: [
          { week: 1, topic: 'Introduction to CubeSat Architecture and Telemetry Subsystems' },
          { week: 2, topic: 'RF Propagation, Antennas, and Link Budget Calculation' },
          { week: 3, topic: 'Ground Station Hardware: SDR Receivers, LNA, and Bandpass Filters' },
          { week: 4, topic: 'Automated Antenna Rotator Controllers and Orbital Pass Prediction' },
          { week: 5, topic: 'Doppler Shift Measurement and Real-Time Correction Algorithms' },
          { week: 6, topic: 'Telemetry Demodulation: FSK, BPSK, and AX.25 Frame Parsing' },
          { week: 7, topic: 'Mission Operations & Ground Station Networking (SatNOGS Architecture)' },
          { week: 8, topic: 'Final Hands-on Pass: Real-time Live Satellite Tracking & Telemetry Extraction' },
        ],
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.COURSE,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Instructor DB (egsa_instructor)
  await instDb.db.collection('courses').updateOne(
    { _id: IDS.COURSE },
    {
      $set: {
        externalCourseId: IDS.COURSE.toString(),
        code: 'EGSA-SAT-401',
        name: 'CubeSat Telemetry & Ground Stations',
        description: courseOverview,
        durationWeeks: 8,
        status: 'published',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.COURSE,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
  console.log('   ✓ Demo Course linked across all 3 databases with 3500 EGP tuition and Dr. Hazem Farouk assigned.');

  // ---------------------------------------------------------------------------
  // 5. COHORT (Orbital Pass Cohort 1)
  // ---------------------------------------------------------------------------
  console.log('\n[5/7] Provisioning Cohort 1 across portals...');

  const cohortStartDate = new Date('2026-03-01T08:00:00Z');
  const cohortEndDate = new Date('2026-05-30T17:00:00Z');

  // Admin Cohort
  await adminDb.db.collection('cohorts').updateOne(
    { _id: IDS.COHORT },
    {
      $set: {
        cohortNumber: 'COH-CSAT-2026-01',
        name: 'Cohort 2026 - Orbital Pass 1',
        program: IDS.COURSE,
        division: 'UNIVERSITY',
        instructor: effectiveInstId,
        startDate: cohortStartDate,
        endDate: cohortEndDate,
        status: 'ACTIVE',
        capacity: 30,
        createdBy: effectiveAdminId,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.COHORT,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Student Cohort
  await studentDb.db.collection('cohorts').updateOne(
    { _id: IDS.COHORT },
    {
      $set: {
        course: IDS.COURSE,
        name: 'Cohort 2026 - Orbital Pass 1',
        startDate: cohortStartDate,
        endDate: cohortEndDate,
        capacity: 30,
        seatsTaken: 1,
        status: 'Ongoing',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.COHORT,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Instructor Cohort
  await instDb.db.collection('cohorts').updateOne(
    { _id: IDS.COHORT },
    {
      $set: {
        externalCohortId: IDS.COHORT.toString(),
        name: 'Cohort 2026 - Orbital Pass 1',
        course: IDS.COURSE,
        instructor: effectiveInstId,
        startDate: cohortStartDate,
        endDate: cohortEndDate,
        status: 'active',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.COHORT,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
  console.log('   ✓ Cohort 1 created and linked to course & instructor.');

  // ---------------------------------------------------------------------------
  // 6. APPLICATION, ENROLLMENT & FINANCE (Paid Tuition 3500 EGP)
  // ---------------------------------------------------------------------------
  console.log('\n[6/7] Linking Application, Enrollment, and Verified Tuition Payment...');

  const submittedDate = new Date(Date.now() - 7 * 86400000);
  const enrolledDate = new Date(Date.now() - 5 * 86400000);

  // Student Application
  await studentDb.db.collection('applications').updateOne(
    { _id: IDS.APPLICATION },
    {
      $set: {
        student: effectiveStudentId,
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        status: 'Confirmed',
        eligibilityStatus: 'Eligible',
        selectedPackage: 'WITHOUT_TRANSPORTATION',
        referenceNumber: 'EGSA-APP-2026-CUBESAT',
        submittedAt: submittedDate,
        statusHistory: [
          {
            status: 'Submitted',
            note: 'Application received for review.',
            changedAt: submittedDate,
          },
          {
            status: 'Approved',
            note: 'Application approved by University Admin.',
            changedAt: new Date(Date.now() - 6 * 86400000),
          },
          {
            status: 'Confirmed',
            note: 'Tuition payment received. Seat confirmed.',
            changedAt: enrolledDate,
          },
        ],
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.APPLICATION,
        createdAt: submittedDate,
      },
    },
    { upsert: true }
  );

  // Admin Application Mirror
  await adminDb.db.collection('applications').updateOne(
    { _id: IDS.APPLICATION },
    {
      $set: {
        student: effectiveStudentId,
        program: IDS.COURSE,
        division: 'UNIVERSITY',
        status: 'CONFIRMED',
        decision: 'ACCEPT',
        eligibilityStatus: 'ELIGIBLE',
        submittedAt: submittedDate,
        decisionReason: 'High GPA (3.85) in Aerospace Engineering with proven interest in satellite ground stations.',
        supportingDocument: {
          documentType: 'Academic_Transcript',
          fileUrl: '/uploads/transcripts/kareem_elmasry_transcript.pdf',
        },
        reviewNotes: [
          {
            authorName: CREDENTIALS.uniAdmin.name,
            authorRole: 'UNIVERSITY_ADMIN',
            text: 'Excellent candidate for satellite tracking operations.',
            createdAt: new Date(Date.now() - 6 * 86400000),
          },
        ],
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.APPLICATION,
        createdAt: submittedDate,
      },
    },
    { upsert: true }
  );

  // Student Enrollment
  await studentDb.db.collection('enrollments').updateOne(
    { _id: IDS.ENROLLMENT },
    {
      $set: {
        student: effectiveStudentId,
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        application: IDS.APPLICATION,
        enrollmentDate: enrolledDate,
        status: 'Active',
        packageType: 'WITHOUT_TRANSPORTATION',
        transportationRequired: false,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.ENROLLMENT,
        createdAt: enrolledDate,
      },
    },
    { upsert: true }
  );

  // Admin Enrollment Mirror
  await adminDb.db.collection('enrollments').updateOne(
    { _id: IDS.ENROLLMENT },
    {
      $set: {
        program: IDS.COURSE,
        student: effectiveStudentId,
        cohort: IDS.COHORT,
        application: IDS.APPLICATION,
        division: 'UNIVERSITY',
        status: 'CONFIRMED',
        enrolledAt: enrolledDate,
        confirmedAt: enrolledDate,
        createdBy: effectiveAdminId,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.ENROLLMENT,
        createdAt: enrolledDate,
      },
    },
    { upsert: true }
  );

  // Instructor EnrollmentReference
  await instDb.db.collection('enrollmentreferences').updateOne(
    { student: instStudentRef._id, cohort: IDS.COHORT },
    {
      $set: {
        externalEnrollmentId: IDS.ENROLLMENT.toString(),
        student: instStudentRef._id,
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        status: 'active',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: enrolledDate,
      },
    },
    { upsert: true }
  );

  // Student Invoice
  await studentDb.db.collection('invoices').updateOne(
    { _id: IDS.INVOICE },
    {
      $set: {
        invoiceNumber: 'INV-2026-CSAT-001',
        student: effectiveStudentId,
        application: IDS.APPLICATION,
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        baseAmount: 3500,
        coursePriceAtPurchase: 3500,
        amount: 3500,
        currency: 'EGP',
        status: 'Paid',
        issuedAt: new Date(Date.now() - 6 * 86400000),
        paidAt: enrolledDate,
        packageType: 'WITHOUT_TRANSPORTATION',
        providerReference: 'TXN-EGSA-994821',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.INVOICE,
        createdAt: enrolledDate,
      },
    },
    { upsert: true }
  );

  // Student Payment Transaction
  await studentDb.db.collection('paymenttransactions').updateOne(
    { invoice: IDS.INVOICE },
    {
      $set: {
        student: effectiveStudentId,
        invoice: IDS.INVOICE,
        course: IDS.COURSE,
        amount: 3500,
        currency: 'EGP',
        paymentMethod: 'Credit Card',
        status: 'Success',
        gatewayTransactionId: 'TXN-EGSA-994821',
        createdAt: enrolledDate,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Admin Invoice Mirror
  await adminDb.db.collection('invoices').updateOne(
    { _id: IDS.INVOICE },
    {
      $set: {
        invoiceNumber: 'INV-2026-CSAT-001',
        student: effectiveStudentId,
        program: IDS.COURSE,
        application: IDS.APPLICATION,
        division: 'UNIVERSITY',
        amount: 3500,
        finalAmount: 3500,
        currency: 'EGP',
        status: 'PAID',
        paidAt: enrolledDate,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.INVOICE,
        createdAt: enrolledDate,
      },
    },
    { upsert: true }
  );

  // Admin Payment Transaction Mirror
  await adminDb.db.collection('paymenttransactions').updateOne(
    { invoice: IDS.INVOICE },
    {
      $set: {
        invoice: IDS.INVOICE,
        student: effectiveStudentId,
        division: 'UNIVERSITY',
        amount: 3500,
        currency: 'EGP',
        status: 'SUCCESS',
        paymentMethod: 'ONLINE_CARD',
        transactionId: 'TXN-EGSA-994821',
        completedAt: enrolledDate,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: enrolledDate,
      },
    },
    { upsert: true }
  );
  console.log('   ✓ Student Application accepted, Enrollment confirmed, and 3500 EGP invoice marked PAID.');

  // ---------------------------------------------------------------------------
  // 7. ACADEMIC PROGRESS, ATTENDANCE, ASSESSMENTS & NOTIFICATIONS
  // ---------------------------------------------------------------------------
  console.log('\n[7/7] Seeding Training Sessions, 100% Attendance, Graded Assessment & Notifications...');

  const sessions = [
    {
      id: IDS.SESSION_1,
      num: 1,
      title: 'Introduction to CubeSat Telemetry Protocols',
      date: new Date('2026-03-05T10:00:00Z'),
      desc: 'Telemetry subsystem architecture, AX.25 packet structure, and frequency allocation.',
    },
    {
      id: IDS.SESSION_2,
      num: 2,
      title: 'UHF/VHF Transceiver Architectures & Antennas',
      date: new Date('2026-03-12T10:00:00Z'),
      desc: 'RF front-end components, circular polarization, and cross-Yagi antenna tuning.',
    },
    {
      id: IDS.SESSION_3,
      num: 3,
      title: 'Ground Station Tracking Rotators & Az/El Control',
      date: new Date('2026-03-19T10:00:00Z'),
      desc: 'Azimuth-Elevation rotor calibration, Gpredict interfacing, and automated pass scheduling.',
    },
    {
      id: IDS.SESSION_4,
      num: 4,
      title: 'Real-time Telemetry Decoding & Doppler Shift',
      date: new Date('2026-03-26T10:00:00Z'),
      desc: 'SDR IQ stream acquisition, Doppler frequency correction algorithms, and beacon frame decoding.',
    },
  ];

  for (const s of sessions) {
    // 1. Student TrainingSession
    await studentDb.db.collection('trainingsessions').updateOne(
      { _id: s.id },
      {
        $set: {
          course: IDS.COURSE,
          cohort: IDS.COHORT,
          sessionNumber: s.num,
          title: s.title,
          focus: s.desc,
          date: s.date,
          startTime: '10:00',
          endTime: '14:00',
          instructor: CREDENTIALS.instructor.name,
          location: 'Egyptian Space City - Cleanroom & Telemetry Lab',
          deliveryMode: 'Onsite',
          status: 'Completed',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          _id: s.id,
          createdAt: s.date,
        },
      },
      { upsert: true }
    );

    // 2. Student AttendanceRecord (Present)
    await studentDb.db.collection('attendancerecords').updateOne(
      { student: effectiveStudentId, session: s.id },
      {
        $set: {
          student: effectiveStudentId,
          session: s.id,
          enrollment: IDS.ENROLLMENT,
          course: IDS.COURSE,
          cohort: IDS.COHORT,
          status: 'Present',
          checkInTime: s.date,
          checkInMethod: 'QR_Scan',
          notes: 'Present and active in lab demonstration.',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: s.date,
        },
      },
      { upsert: true }
    );

    // 3. Instructor Session
    await instDb.db.collection('sessions').updateOne(
      { _id: s.id },
      {
        $set: {
          title: s.title,
          description: s.desc,
          course: IDS.COURSE,
          cohort: IDS.COHORT,
          date: s.date,
          startTime: '10:00',
          endTime: '14:00',
          startsAt: s.date,
          location: 'EGSA Ground Station Lab',
          status: 'completed',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          _id: s.id,
          createdAt: s.date,
        },
      },
      { upsert: true }
    );

    // 4. Instructor Attendance Record (Present)
    await instDb.db.collection('attendances').updateOne(
      { session: s.id, student: instStudentRef._id },
      {
        $set: {
          session: s.id,
          cohort: IDS.COHORT,
          student: instStudentRef._id,
          status: 'present',
          markedBy: effectiveInstId,
          markedAt: s.date,
          source: 'qr_checkin',
          verified: true,
          verifiedAt: s.date,
          verifiedBy: effectiveInstId,
          notes: 'Student participated in RF spectrum capture.',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: s.date,
        },
      },
      { upsert: true }
    );

    // 5. Admin Attendance Record
    await adminDb.db.collection('attendances').updateOne(
      { cohort: IDS.COHORT, sessionId: s.id, student: effectiveStudentId },
      {
        $set: {
          cohort: IDS.COHORT,
          sessionId: s.id,
          sessionNumber: s.num,
          sessionDate: s.date,
          student: effectiveStudentId,
          enrollment: IDS.ENROLLMENT,
          division: 'UNIVERSITY',
          status: 'PRESENT',
          recordedAt: s.date,
          recordedBy: effectiveInstId,
          notes: 'Lab session attendance verified.',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: s.date,
        },
      },
      { upsert: true }
    );
  }

  // --- Assessments: Midterm Telemetry Link Budget Analysis ---
  const assessmentDueDate = new Date('2026-03-28T23:59:59Z');

  // Instructor Assessment
  await instDb.db.collection('assessments').updateOne(
    { _id: IDS.ASSESSMENT },
    {
      $set: {
        title: 'Midterm Telemetry Link Budget Analysis',
        description:
          'Calculate full uplink/downlink link margins for a 3U CubeSat in 500 km sun-synchronous orbit communicating with the EGSA Ground Station at 437.5 MHz.',
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        startDate: new Date('2026-03-20T08:00:00Z'),
        dueDate: assessmentDueDate,
        gradingConfig: { maxScore: 100 },
        status: 'published',
        publishedAt: new Date('2026-03-20T08:00:00Z'),
        createdBy: effectiveInstId,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.ASSESSMENT,
        createdAt: new Date('2026-03-20T08:00:00Z'),
      },
    },
    { upsert: true }
  );

  // Student Assessment Mirror
  await studentDb.db.collection('assessments').updateOne(
    { _id: IDS.ASSESSMENT },
    {
      $set: {
        title: 'Midterm Telemetry Link Budget Analysis',
        description:
          'Calculate full uplink/downlink link margins for a 3U CubeSat in 500 km sun-synchronous orbit communicating with the EGSA Ground Station at 437.5 MHz.',
        type: 'Technical Assessment',
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        maxScore: 100,
        passingScore: 70,
        weight: 30,
        status: 'Completed',
        instructor: effectiveInstId,
        instructorName: CREDENTIALS.instructor.name,
        dueDate: assessmentDueDate,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.ASSESSMENT,
        createdAt: new Date('2026-03-20T08:00:00Z'),
      },
    },
    { upsert: true }
  );

  // Student Submission Record
  await studentDb.db.collection('studentsubmissions').updateOne(
    { assessment: IDS.ASSESSMENT, student: effectiveStudentId },
    {
      $set: {
        assessment: IDS.ASSESSMENT,
        student: effectiveStudentId,
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        enrollment: IDS.ENROLLMENT,
        submissionType: 'text',
        textAnswer:
          'Link Budget Summary:\n- Orbital Altitude: 500 km (Free Space Path Loss: 139.2 dB)\n- Downlink Frequency: 437.500 MHz (UHF)\n- Ground Station G/T: +12.4 dB/K (2x14 element Cross-Yagi with LNA)\n- Computed Downlink Margin: +14.8 dB (Exceeds required 6 dB threshold)\nFull simulation code and radiation patterns attached.',
        submittedAt: new Date('2026-03-27T16:30:00Z'),
        isLate: false,
        version: 1,
        status: 'Evaluated',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.SUBMISSION,
        createdAt: new Date('2026-03-27T16:30:00Z'),
      },
    },
    { upsert: true }
  );

  // Instructor Assessment Submission from Kareem
  await instDb.db.collection('assessmentsubmissions').updateOne(
    { _id: IDS.SUBMISSION },
    {
      $set: {
        assessment: IDS.ASSESSMENT,
        cohort: IDS.COHORT,
        student: instStudentRef._id,
        content:
          'Link Budget Summary:\n- Orbital Altitude: 500 km (Free Space Path Loss: 139.2 dB)\n- Downlink Frequency: 437.500 MHz (UHF)\n- Ground Station G/T: +12.4 dB/K (2x14 element Cross-Yagi with LNA)\n- Computed Downlink Margin: +14.8 dB (Exceeds required 6 dB threshold)\nFull simulation code and radiation patterns attached.',
        submittedAt: new Date('2026-03-27T16:30:00Z'),
        status: 'graded',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.SUBMISSION,
        createdAt: new Date('2026-03-27T16:30:00Z'),
      },
    },
    { upsert: true }
  );

  // Instructor Assessment Result (Grade 94/100)
  await instDb.db.collection('assessmentresults').updateOne(
    { submission: IDS.SUBMISSION },
    {
      $set: {
        submission: IDS.SUBMISSION,
        assessment: IDS.ASSESSMENT,
        cohort: IDS.COHORT,
        student: instStudentRef._id,
        score: 94,
        feedback:
          'Outstanding work, Cadet Kareem. Your link margin calculation is thorough, and the polarization loss modeling shows strong aerospace radio frequency competencies.',
        strengths: 'Accurate Doppler shift equation derivation, clear tabular presentation of link budget.',
        improvements: 'Consider adding rain attenuation curves for frequencies exceeding 10 GHz in future X-band modules.',
        status: 'published',
        evaluatedBy: effectiveInstId,
        evaluatedAt: new Date('2026-03-29T14:00:00Z'),
        publishedAt: new Date('2026-03-29T14:00:00Z'),
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date('2026-03-29T14:00:00Z'),
      },
    },
    { upsert: true }
  );

  // Student Assessment Result Mirror (Grade 94/100)
  await studentDb.db.collection('assessmentresults').updateOne(
    { assessment: IDS.ASSESSMENT, student: effectiveStudentId },
    {
      $set: {
        assessment: IDS.ASSESSMENT,
        submission: IDS.SUBMISSION,
        student: effectiveStudentId,
        enrollment: IDS.ENROLLMENT,
        course: IDS.COURSE,
        cohort: IDS.COHORT,
        score: 94,
        maxScore: 100,
        percentage: 94,
        percentageScore: 94,
        status: 'Published',
        resultLabel: 'Passed',
        passed: true,
        instructor: effectiveInstId,
        instructorName: CREDENTIALS.instructor.name,
        feedback:
          'Outstanding work, Cadet Kareem. Your link margin calculation is thorough, and the polarization loss modeling shows strong aerospace radio frequency competencies.',
        strengths: 'Accurate Doppler shift equation derivation, clear tabular presentation of link budget.',
        improvementAreas: 'Consider adding rain attenuation curves for frequencies exceeding 10 GHz in future X-band modules.',
        publishedAt: new Date('2026-03-29T14:00:00Z'),
        evaluatedAt: new Date('2026-03-29T14:00:00Z'),
        updatedAt: new Date(),
      },
      $setOnInsert: {
        _id: IDS.RESULT,
        createdAt: new Date('2026-03-29T14:00:00Z'),
      },
    },
    { upsert: true }
  );

  // --- In-App Notifications ---
  // Student Notifications
  const studentNotifs = [
    {
      recipient: effectiveStudentId,
      title: 'Welcome to EGSA Space Academy!',
      message: `Cadet Kareem, your space talent profile is 100% complete. Reference: EGSA-CADET-2026.`,
      type: 'success',
      isRead: false,
    },
    {
      recipient: effectiveStudentId,
      title: 'Application Approved',
      message: `Your application for "CubeSat Telemetry & Ground Stations" has been approved by the University Division.`,
      type: 'info',
      isRead: true,
    },
    {
      recipient: effectiveStudentId,
      title: 'Tuition Payment Confirmed (3,500 EGP)',
      message: `Invoice INV-2026-CSAT-001 has been marked PAID. Your seat in Cohort 1 is locked.`,
      type: 'success',
      isRead: true,
    },
    {
      recipient: effectiveStudentId,
      title: 'Assessment Graded: 94/100',
      message: `Dr. Hazem Farouk graded your "Midterm Telemetry Link Budget Analysis". Excellent job!`,
      type: 'success',
      isRead: false,
    },
  ];

  for (const n of studentNotifs) {
    await studentDb.db.collection('notifications').updateOne(
      { recipient: n.recipient, title: n.title },
      { $set: { ...n, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true }
    );
  }

  // Instructor Notifications
  const instNotifs = [
    {
      user: effectiveInstId,
      title: 'Course Assigned',
      message: 'You are assigned as Primary Instructor for CubeSat Telemetry & Ground Stations.',
      read: true,
    },
    {
      user: effectiveInstId,
      title: 'Cadet Enrolled',
      message: 'Cadet Kareem Mahmoud El-Masry (Cairo University) enrolled in Cohort 2026 - Orbital Pass 1.',
      read: false,
    },
    {
      user: effectiveInstId,
      title: 'Midterm Graded',
      message: 'Grading finalized for Midterm Telemetry Link Budget Analysis (Kareem: 94/100).',
      read: true,
    },
  ];

  for (const n of instNotifs) {
    await instDb.db.collection('notifications').updateOne(
      { user: n.user, title: n.title },
      { $set: { ...n, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true }
    );
  }

  console.log('   ✓ 4 Training Sessions & Attendance (100% Present) recorded.');
  console.log('   ✓ Midterm assessment graded with score 94/100 and comprehensive feedback.');
  console.log('   ✓ In-app notifications generated for student & instructor portals.');

  console.log('\n===============================================================');
  console.log('EGSA Space Academy — Seeding Completed Successfully! 100% Synchronized');
  console.log('===============================================================');

  await studentDb.close();
  await instDb.close();
  await adminDb.close();
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seeding encountered an error:', err);
    process.exit(1);
  });
