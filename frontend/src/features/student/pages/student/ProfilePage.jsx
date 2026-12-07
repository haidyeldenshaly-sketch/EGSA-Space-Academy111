import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { studentService } from '../../services/studentService';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingState, ErrorState, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function ProfilePage() {
  const { logout } = useAuth();
  const { tx, t } = useI18n();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('personal'); // 'personal' | 'academic' | 'account'
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    studentService
      .getMe()
      .then((res) => {
        const d = res.data;
        setData(d);
        setForm({
          status: d.profile?.status || 'student',
          university: d.profile?.university || '',
          faculty: d.profile?.faculty || '',
          department: d.profile?.department || '',
          academicYear: d.profile?.academicYear || '',
          graduationYear: d.profile?.graduationYear || '',
          skills: (d.profile?.skills || []).join(', '),
          experience: (d.profile?.experience || []).join(', '),
          previousTraining: (d.profile?.previousTraining || []).join(', '),
        });
      })
      .catch((err) => setError(err.response?.data?.message || tx('Failed to load profile.', 'تعذر تحميل الملف الشخصي.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaved(false);
    setSaving(true);
    setError('');

    try {
      const payload = {
        ...form,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : undefined,
        skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
        experience: form.experience.split(',').map((s) => s.trim()).filter(Boolean),
        previousTraining: form.previousTraining.split(',').map((s) => s.trim()).filter(Boolean),
      };

      await studentService.updateMe(payload);
      setSaved(true);
      load();
    } catch (err) {
      setError(err.response?.data?.message || tx('Failed to update profile.', 'تعذر تحديث الملف الشخصي.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) return <LoadingState label={tx('Loading your Academy student profile…', 'جارٍ تحميل ملفك الشخصي…')} />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const user = data.user || {};
  const profile = data.profile || {};

  return (
    <div>
      <PageHeader
        title={tx('My Student Profile', 'ملفي الشخصي')}
        subtitle={tx('Manage your personal credentials, STEM academic background, and Academy security settings.', 'إدارة بياناتك الشخصية وخلفيتك الأكاديمية وإعدادات أمان الحساب.')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('My Profile', 'ملفي الشخصي') },
        ]}
      />

      {/* Tab Switcher */}
      <div className="d-flex flex-wrap gap-2 mb-4">
        <button
          className={`btn btn-sm rounded-pill px-4 ${activeTab === 'personal' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('personal')}
        >
          <i className="fa-regular fa-user me-2"></i> {tx('Personal Information', 'البيانات الشخصية')}
        </button>
        <button
          className={`btn btn-sm rounded-pill px-4 ${activeTab === 'academic' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('academic')}
        >
          <i className="fa-solid fa-graduation-cap me-2"></i> {tx('Academic & Skills', 'المؤهلات والمهارات')}
        </button>
        <button
          className={`btn btn-sm rounded-pill px-4 ${activeTab === 'account' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('account')}
        >
          <i className="fa-solid fa-shield-halved me-2"></i> {tx('Account & Security', 'الحساب والأمان')}
        </button>
      </div>

      {saved && (
        <div className="alert alert-success alert-dismissible fade show" role="alert">
          <i className="fa-solid fa-circle-check me-2"></i> {tx('Profile details updated successfully.', 'تم تحديث بيانات الملف الشخصي بنجاح.')}
          <button type="button" className="btn-close" onClick={() => setSaved(false)}></button>
        </div>
      )}

      {error && <div className="alert alert-danger mb-4">{error}</div>}

      <div className="row g-4">
        {/* Left Column: Form Details */}
        <div className="col-lg-8">
          <div className="egsa-card p-4">
            <form onSubmit={handleSubmit}>
              {/* Tab 1: Personal Information */}
              {activeTab === 'personal' && (
                <div>
                  <h5 className="fw-bold text-dark mb-3">{tx('Personal Information', 'البيانات الشخصية')}</h5>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small text-muted">{tx('Full Name', 'الاسم الكامل')}</label>
                      <input className="form-control" value={user.fullName || ''} disabled />
                      <small className="text-muted">{tx('Managed via national identity verification.', 'تُدار عبر التحقق من الهوية الوطنية.')}</small>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-muted">{tx('Email Address', 'البريد الإلكتروني')}</label>
                      <input className="form-control" value={user.email || ''} disabled />
                      <small className="text-muted">{tx('Primary contact for Academy communications.', 'وسيلة التواصل الأساسية لمراسلات الأكاديمية.')}</small>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-muted">{tx('Phone Number', 'رقم الهاتف')}</label>
                      <input className="form-control" value={user.phone || ''} disabled />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-muted">{tx('National ID / Passport', 'الرقم القومي / جواز السفر')}</label>
                      <input
                        className="form-control font-monospace"
                        value={user.nationalId ? `${user.nationalId.slice(0, 6)}••••••••` : '29901010••••••'}
                        disabled
                      />
                      <small className="text-muted">{tx('Protected under national privacy regulations.', 'محمي بموجب لوائح حماية البيانات الوطنية.')}</small>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Academic Background */}
              {activeTab === 'academic' && (
                <div>
                  <h5 className="fw-bold text-dark mb-3">{tx('Academic & Engineering Background', 'الخلفية الأكاديمية والهندسية')}</h5>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small text-dark fw-medium">
                        {tx('Academic Status', 'الحالة الأكاديمية')} <span className="text-danger">*</span>
                      </label>
                      <select className="form-select" value={form.status} onChange={update('status')} required>
                        <option value="student">{tx('Undergraduate Student', 'طالب جامعي')}</option>
                        <option value="graduate">{tx('STEM Graduate / Engineer', 'خريج / مهندس')}</option>
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-dark fw-medium">
                        {tx('University / Institution', 'الجامعة / المؤسسة')} <span className="text-danger">*</span>
                      </label>
                      <input
                        className="form-control"
                        placeholder={tx('e.g., Cairo University', 'مثال: جامعة القاهرة')}
                        value={form.university}
                        onChange={update('university')}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-dark fw-medium">
                        {tx('Faculty', 'الكلية')} <span className="text-danger">*</span>
                      </label>
                      <input
                        className="form-control"
                        placeholder={tx('e.g., Faculty of Engineering', 'مثال: كلية الهندسة')}
                        value={form.faculty}
                        onChange={update('faculty')}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-dark fw-medium">{tx('Department / Specialization', 'القسم / التخصص')}</label>
                      <input
                        className="form-control"
                        placeholder={tx('e.g., Aerospace, Communications, Computer Engineering', 'مثال: هندسة الفضاء، الاتصالات، الحاسبات')}
                        value={form.department}
                        onChange={update('department')}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-dark fw-medium">{tx('Current Academic Year', 'السنة الدراسية الحالية')}</label>
                      <input
                        className="form-control"
                        placeholder={tx('e.g., 3rd Year / Senior', 'مثال: الفرقة الثالثة / الرابعة')}
                        value={form.academicYear}
                        onChange={update('academicYear')}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label small text-dark fw-medium">{tx('Expected / Graduation Year', 'سنة التخرج المتوقعة')}</label>
                      <input
                        type="number"
                        className="form-control"
                        placeholder="2026"
                        value={form.graduationYear}
                        onChange={update('graduationYear')}
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label small text-dark fw-medium">
                        {tx('Technical Skills (comma-separated)', 'المهارات التقنية (مفصولة بفواصل)')}
                      </label>
                      <input
                        className="form-control"
                        placeholder={tx('e.g., MATLAB, Python, Orbit Determination, C++, Circuit Design, CAD', 'مثال: MATLAB، Python، تحليل المدارات، C++، تصميم الدوائر')}
                        value={form.skills}
                        onChange={update('skills')}
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label small text-dark fw-medium">
                        {tx('Project / Industry Experience (comma-separated)', 'خبرات المشاريع والتدريب العملي (مفصولة بفواصل)')}
                      </label>
                      <textarea
                        className="form-control"
                        rows="2"
                        placeholder={tx('e.g., University CanSat competition team, Robotics lab intern', 'مثال: فريق مسابقة CanSat الجامعي، متدرب بمعمل الروبوتات')}
                        value={form.experience}
                        onChange={update('experience')}
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label small text-dark fw-medium">
                        {tx('Previous Space / STEM Training Programs', 'البرامج التدريبية السابقة في الفضاء أو العلوم')}
                      </label>
                      <input
                        className="form-control"
                        placeholder={tx('e.g., Space Technology Fundamentals Workshop 2025', 'مثال: ورشة عمل أساسيات تكنولوجيا الفضاء 2025')}
                        value={form.previousTraining}
                        onChange={update('previousTraining')}
                      />
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-top">
                    <button type="submit" className="btn btn-primary btn-sm px-4" disabled={saving}>
                      {saving ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                          {t('common.saving', 'Saving…')}
                        </>
                      ) : (
                        tx('Save Academic Details', 'حفظ البيانات الأكاديمية')
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 3: Account & Security */}
              {activeTab === 'account' && (
                <div>
                  <h5 className="fw-bold text-dark mb-3">{tx('Account Security & Credentials', 'أمان الحساب وبيانات الاعتماد')}</h5>

                  <div className="p-3 bg-light rounded mb-4 border">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <h6 className="fw-bold text-dark mb-1">{tx('Email Verification', 'تأكيد البريد الإلكتروني')}</h6>
                        <p className="text-muted small mb-0">{user.email}</p>
                      </div>
                      <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-2">
                        <i className="fa-solid fa-circle-check me-1"></i> {tx('Verified', 'موثق')}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-light rounded mb-4 border">
                    <h6 className="fw-bold text-dark mb-1">{tx('Password Management', 'إدارة كلمة المرور')}</h6>
                    <p className="text-muted small mb-3">
                      {tx('Password updates require email confirmation token validation.', 'يتطلب تحديث كلمة المرور التحقق عبر البريد الإلكتروني.')}
                    </p>
                    <Link to="/forgot-password" className="btn btn-outline-primary btn-sm">
                      <i className="fa-solid fa-key me-1"></i> {tx('Request Password Reset', 'طلب إعادة تعيين كلمة المرور')}
                    </Link>
                  </div>

                  <div className="p-3 bg-light-subtle rounded border border-danger-subtle">
                    <h6 className="fw-bold text-danger-egsa mb-1">{tx('Sign Out of Session', 'إنهاء الجلسة الحالية')}</h6>
                    <p className="text-muted small mb-3">
                      {tx('Terminates your current authenticated session on this workstation.', 'يُنهي جلستك المسجلة الحالية على هذا الجهاز.')}
                    </p>
                    <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleLogout}>
                      <i className="fa-solid fa-arrow-right-from-bracket me-1"></i> {tx('Logout of Portal', 'تسجيل الخروج من البوابة')}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Right Sidebar Profile Card */}
        <div className="col-lg-4">
          <div className="egsa-card p-4 text-center mb-4">
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center text-white fw-bold display-6 mb-3 shadow-sm"
              style={{
                width: '90px',
                height: '90px',
                background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
              }}
            >
              {user.fullName
                ?.split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')
                .toUpperCase() || 'S'}
            </div>
            <h5 className="fw-bold text-dark mb-1">{user.fullName}</h5>
            <p className="text-muted small mb-2">{user.email}</p>
            <span className="badge bg-secondary-egsa px-3 py-1">
              {tx('Space Academy Cadet', 'متدرب بأكاديمية الفضاء')}
            </span>

            <hr className="my-3" />

            <div className="text-start small text-muted d-flex flex-column gap-2">
              <div className="d-flex justify-content-between">
                <span>{tx('Profile Status:', 'حالة الملف:')}</span>
                <strong className={profile.profileCompleted ? 'text-success' : 'text-warning'}>
                  {profile.profileCompleted ? tx('Complete', 'مكتمل') : tx('Pending Update', 'بانتظار الاستكمال')}
                </strong>
              </div>
              <div className="d-flex justify-content-between">
                <span>{tx('Current Goal:', 'الهدف الحالي:')}</span>
                <strong className="text-dark">{profile.learningGoal?.title || tx('Not Selected', 'غير محدد')}</strong>
              </div>
              <div className="d-flex justify-content-between">
                <span>{tx('Completed Courses:', 'البرامج المكتملة:')}</span>
                <strong className="text-dark">{profile.completedCourses?.length || 0}</strong>
              </div>
            </div>

            <Link to="/student/goal" className="btn btn-outline-primary btn-sm w-100 mt-3">
              <i className="fa-solid fa-bullseye me-1"></i> {tx('Update Specialization Goal', 'تحديث هدف التخصص')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
