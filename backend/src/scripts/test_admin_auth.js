const BASE_URL = process.env.BASE_URL || 'http://localhost:5500';

async function testAdminLogin() {
  console.log('Testing Admin Login against:', BASE_URL);

  // 1. Valid Super Admin Login
  const res = await fetch(`${BASE_URL}/admin-api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'superadmin@esa.dev',
      password: 'Password123!',
    }),
  });

  const data = await res.json();
  console.log('\n--- 1. Super Admin Login Response ---');
  console.log('HTTP Status:', res.status);
  console.log('Success:', data.success);

  if (res.status === 200 && data.success) {
    const user = data.user || data.data?.user;
    const token = data.token || data.data?.token;
    console.log('User fullName:', user.fullName);
    console.log('User email:', user.email);
    console.log('User role:', user.role);
    console.log('User division:', user.division);
    console.log('User permissions count:', user.permissions?.length);
    console.log('Token received (length):', token?.length);

    // 2. Test /admin-api/auth/me with Bearer token
    console.log('\n--- 2. Testing /admin-api/auth/me with Token ---');
    const meRes = await fetch(`${BASE_URL}/admin-api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const meData = await meRes.json();
    console.log('Me HTTP Status:', meRes.status);
    console.log('Me User:', (meData.user || meData.data?.user)?.email);

    // 3. Test Student blocked from Admin Login
    console.log('\n--- 3. Testing Student blocked from Admin Login ---');
    const studentRes = await fetch(`${BASE_URL}/admin-api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo.student@egsa.invalid',
        password: 'EgsaDemoStudent2026!',
      }),
    });
    const studentData = await studentRes.json();
    console.log('Student on Admin Portal HTTP Status:', studentRes.status, '(Expected 401 or 403)');
    console.log('Message:', studentData.message || studentData.error?.message);

    // 4. Test Instructor blocked from Admin Login
    console.log('\n--- 4. Testing Instructor blocked from Admin Login ---');
    const instRes = await fetch(`${BASE_URL}/admin-api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo.instructor@egsa.invalid',
        password: 'EgsaDemoInstructor2026!',
      }),
    });
    const instData = await instRes.json();
    console.log('Instructor on Admin Portal HTTP Status:', instRes.status, '(Expected 401 or 403)');
    console.log('Message:', instData.message || instData.error?.message);
  } else {
    console.error('FAILED:', data);
  }
}

testAdminLogin().catch(console.error);
