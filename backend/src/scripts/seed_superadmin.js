const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MONGO_URI = process.env.ADMIN_MONGO_URI || 'mongodb://127.0.0.1:27017/esa_academy';

const ALL_PERMISSIONS = [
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

async function seedSuperAdmin() {
  console.log('Connecting to Admin DB:', MONGO_URI);
  const conn = await mongoose.createConnection(MONGO_URI).asPromise();

  const passwordHash = await bcrypt.hash('Password123!', 12);
  const email = 'superadmin@esa.dev';
  const superAdminId = new mongoose.Types.ObjectId('6ad68d5c553bc1845e038660');

  const existing = await conn.db.collection('users').findOne({ email });
  if (!existing) {
    const doc = {
      _id: superAdminId,
      fullName: 'Super Administrator',
      email,
      passwordHash,
      password: passwordHash,
      role: 'SUPER_ADMIN',
      division: 'all',
      isActive: true,
      permissions: ALL_PERMISSIONS,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await conn.db.collection('users').insertOne(doc);
    console.log('✓ Successfully inserted superadmin@esa.dev into esa_academy.users');
  } else {
    await conn.db.collection('users').updateOne(
      { _id: existing._id },
      {
        $set: {
          fullName: 'Super Administrator',
          passwordHash,
          password: passwordHash,
          role: 'SUPER_ADMIN',
          division: 'all',
          isActive: true,
          permissions: ALL_PERMISSIONS,
          updatedAt: new Date(),
        },
      }
    );
    console.log('✓ Successfully updated superadmin@esa.dev in esa_academy.users');
  }

  const verified = await conn.db.collection('users').findOne({ email });
  console.log('Verified user:', {
    _id: verified._id,
    email: verified.email,
    role: verified.role,
    division: verified.division,
    isActive: verified.isActive,
    permissionsCount: verified.permissions?.length,
  });

  const matches = await bcrypt.compare('Password123!', verified.passwordHash);
  console.log('Password hash test for Password123!:', matches ? 'PASSED' : 'FAILED');

  await conn.close();
}

seedSuperAdmin().catch((err) => {
  console.error('Error seeding superadmin:', err);
  process.exit(1);
});
