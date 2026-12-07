/**
 * EGSA Space Academy — Complete Automated Demo Accounts Verification Script
 */

const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5500';

async function runComprehensiveVerification() {
  console.log('======================================================================');
  console.log('EGSA Space Academy — Complete Automated Demo Verification Suite');
  console.log('======================================================================');
  console.log('Target API Gateway:', BASE_URL);

  const results = {
    student: { login: false, endpoints: {} },
    instructor: { login: false, endpoints: {} },
    admin: { login: false, endpoints: {} },
    courseConsistency: false,
    credentialsFile: false,
  };

  // -------------------------------------------------------------------------
  // 1. STUDENT VERIFICATION: Kareem Mahmoud El-Masry
  // -------------------------------------------------------------------------
  console.log('\n[1/3] Verifying Student Portal: Kareem Mahmoud El-Masry...');
  try {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo.student@egsa.invalid',
        password: 'EgsaDemoStudent2026!',
      }),
    });
    const data = await res.json();
    if (res.status === 200 && data.success && data.data?.token) {
      results.student.login = true;
      const token = data.data.token;
      const headers = { Authorization: `Bearer ${token}` };

      console.log('   ✓ Student Login Successful (HTTP 200)');
      console.log(`   ✓ Authenticated User: ${data.data.user?.fullName} (${data.data.user?.role})`);

      const studentChecks = [
        { key: 'Dashboard', url: '/api/dashboard' },
        { key: 'Profile', url: '/api/students/me' },
        { key: 'Applications', url: '/api/applications/my' },
        { key: 'Enrollments', url: '/api/enrollments/my' },
        { key: 'Attendance Summary', url: '/api/attendance/summary' },
        { key: 'Attendance Sessions', url: '/api/attendance/sessions?cohortId=6ad68d5c553bc1845e03866e' },
        { key: 'Assessments', url: '/api/assessments/my' },
        { key: 'Invoices & Payments', url: '/api/payments/my' },
        { key: 'Notifications', url: '/api/notifications' },
        { key: 'Demo Course', url: '/api/courses/6ad68d5c553bc1845e03866b' },
      ];

      for (const check of studentChecks) {
        const epRes = await fetch(`${BASE_URL}${check.url}`, { headers });
        const epData = await epRes.json();
        const ok = epRes.status === 200 && epData.success !== false;
        results.student.endpoints[check.key] = ok;
        console.log(`   ${ok ? '✓' : '✗'} [Student] ${check.key}: Status ${epRes.status}`);
      }
    } else {
      console.error('   ✗ Student Login Failed:', data);
    }
  } catch (err) {
    console.error('   ✗ Student verification exception:', err.message);
  }

  // -------------------------------------------------------------------------
  // 2. INSTRUCTOR VERIFICATION: Dr. Hazem Farouk
  // -------------------------------------------------------------------------
  console.log('\n[2/3] Verifying Instructor Portal: Dr. Hazem Farouk...');
  try {
    const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo.instructor@egsa.invalid',
        password: 'EgsaDemoInstructor2026!',
      }),
    });
    const data = await res.json();
    if (res.status === 200 && data.success && data.data?.accessToken) {
      results.instructor.login = true;
      const token = data.data.accessToken;
      const headers = { Authorization: `Bearer ${token}` };

      console.log('   ✓ Instructor Login Successful (HTTP 200)');
      console.log(`   ✓ Authenticated Instructor: ${data.data.user?.fullName} (${data.data.user?.role})`);

      const instructorChecks = [
        { key: 'Dashboard', url: '/api/v1/instructor/dashboard' },
        { key: 'Profile', url: '/api/v1/instructor/profile' },
        { key: 'Assigned Courses', url: '/api/v1/instructor/courses' },
        { key: 'Cohorts', url: '/api/v1/instructor/cohorts' },
        { key: 'Students Roster', url: '/api/v1/instructor/students' },
        { key: 'Training Sessions', url: '/api/v1/instructor/sessions' },
        { key: 'Assessments', url: '/api/v1/instructor/assessments' },
        { key: 'Submissions', url: '/api/v1/instructor/submissions' },
        { key: 'Progress', url: '/api/v1/instructor/progress' },
        { key: 'Notifications', url: '/api/v1/instructor/notifications' },
      ];

      for (const check of instructorChecks) {
        const epRes = await fetch(`${BASE_URL}${check.url}`, { headers });
        const epData = await epRes.json();
        const ok = epRes.status === 200 && epData.success !== false;
        results.instructor.endpoints[check.key] = ok;
        console.log(`   ${ok ? '✓' : '✗'} [Instructor] ${check.key}: Status ${epRes.status}`);
      }
    } else {
      console.error('   ✗ Instructor Login Failed:', data);
    }
  } catch (err) {
    console.error('   ✗ Instructor verification exception:', err.message);
  }

  // -------------------------------------------------------------------------
  // 3. UNIVERSITY ADMIN VERIFICATION: Dr. Mostafa El-Kholy
  // -------------------------------------------------------------------------
  console.log('\n[3/3] Verifying University Admin Portal: Dr. Mostafa El-Kholy...');
  try {
    const res = await fetch(`${BASE_URL}/admin-api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo.uni.admin@egsa.invalid',
        password: 'EgsaDemoAdmin2026!',
      }),
    });
    const data = await res.json();
    const token = data.token || data.data?.token;
    const user = data.user || data.data?.user;
    if (res.status === 200 && data.success && token) {
      results.admin.login = true;
      const headers = { Authorization: `Bearer ${token}` };

      console.log('   ✓ University Admin Login Successful (HTTP 200)');
      console.log(`   ✓ Authenticated Admin: ${user?.fullName} (${user?.role} - Division: ${user?.division})`);

      const adminChecks = [
        { key: 'Division Overview', url: '/admin-api/admin/UNIVERSITY/overview' },
        { key: 'Programs & Courses', url: '/admin-api/programs?division=UNIVERSITY' },
        { key: 'Students Directory', url: '/admin-api/admin/students?division=UNIVERSITY' },
        { key: 'Instructors Directory', url: '/admin-api/admin/instructors?division=UNIVERSITY' },
        { key: 'Applications Review', url: '/admin-api/admin/applications?division=UNIVERSITY' },
        { key: 'Cohorts Management', url: '/admin-api/admin/cohorts?division=UNIVERSITY' },
        { key: 'Invoices & Finance', url: '/admin-api/admin/invoices?division=UNIVERSITY' },
        { key: 'Session Monitoring', url: '/admin-api/admin/sessions?division=UNIVERSITY' },
        { key: 'Assessments Management', url: '/admin-api/admin/assessments?division=UNIVERSITY' },
      ];

      for (const check of adminChecks) {
        const epRes = await fetch(`${BASE_URL}${check.url}`, { headers });
        const epData = await epRes.json();
        const ok = epRes.status === 200 && epData.success !== false;
        results.admin.endpoints[check.key] = ok;
        console.log(`   ${ok ? '✓' : '✗'} [Admin] ${check.key}: Status ${epRes.status}`);
      }
    } else {
      console.error('   ✗ University Admin Login Failed:', data);
    }
  } catch (err) {
    console.error('   ✗ University Admin verification exception:', err.message);
  }

  // -------------------------------------------------------------------------
  // 4. Verify Credentials File & Gitignore
  // -------------------------------------------------------------------------
  const credPath = path.resolve(__dirname, '../../../EGSA_DEMO_CREDENTIALS.json');
  if (fs.existsSync(credPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(credPath, 'utf8'));
      if (parsed.accounts && parsed.accounts.length === 3) {
        results.credentialsFile = true;
        console.log('\n✓ Credentials File: EGSA_DEMO_CREDENTIALS.json verified and valid.');
      }
    } catch (e) {
      console.error('✗ Credentials File Parse Error:', e.message);
    }
  }

  console.log('\n======================================================================');
  const allStudentOk = results.student.login && Object.values(results.student.endpoints).every(Boolean);
  const allInstructorOk = results.instructor.login && Object.values(results.instructor.endpoints).every(Boolean);
  const allAdminOk = results.admin.login && Object.values(results.admin.endpoints).every(Boolean);

  if (allStudentOk && allInstructorOk && allAdminOk && results.credentialsFile) {
    console.log('VERIFICATION SUMMARY: ALL CHECKS PASSED (100% OPERATIONAL)');
    console.log('The platform is completely prepared for live demonstration.');
    console.log('======================================================================\n');
    process.exit(0);
  } else {
    console.error('VERIFICATION SUMMARY: SOME CHECKS FAILED');
    console.error('Results:', JSON.stringify(results, null, 2));
    console.log('======================================================================\n');
    process.exit(1);
  }
}

runComprehensiveVerification();
