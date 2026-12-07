import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import Modal from '../../components/common/Modal';
import adminService from '../../services/api/adminService';
import { PERMISSIONS } from '../../constants/permissions';
import { ROLES } from '../../constants/roles';
import { getNotificationConfig } from '../../utils/notificationIcons';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function StudentDetailPage() {
  const { division, id } = useParams();
  const { user } = useAuth();
  const { tx, isAr, fmtDate, fmtNumber } = useI18n();

  const [student, setStudent] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('profile');

  // Status toggle confirmation modal
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    institution: '',
    major: '',
    academicYear: '',
    gpa: '',
    skills: '',
    bio: '',
  });

  // PDF Download State
  const [pdfLoading, setPdfLoading] = useState(false);

  // Permission Checks
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const canManageStudents = isSuperAdmin || user?.permissions?.includes(PERMISSIONS.STUDENTS_MANAGE);
  const canViewFinance = isSuperAdmin || user?.permissions?.includes(PERMISSIONS.FINANCE_VIEW);
  const canViewApplications = isSuperAdmin || user?.permissions?.includes(PERMISSIONS.APPLICATIONS_VIEW);
  const canViewCertificates = isSuperAdmin || user?.permissions?.includes(PERMISSIONS.CERTIFICATES_VIEW);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Load student base profile
      const stdRes = await adminService.getStudent(id);
      const studentData = stdRes?.student || stdRes;
      setStudent(studentData);

      // Load full overview dossier
      try {
        const ovData = await adminService.getStudentOverview(id);
        setOverview(ovData);
      } catch (ovErr) {
        console.warn('Overview dossier fetch non-fatal error:', ovErr);
      }
    } catch (err) {
      setError(err.message || tx('Failed to load student dossier', 'تعذر تحميل ملف الطالب'));
    } finally {
      setLoading(false);
    }
  }, [id, tx]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open Edit Modal with current values
  const handleOpenEdit = () => {
    const u = student?.user || {};
    const sp = student?.studentProfile || {};
    setEditForm({
      fullName: u.fullName || '',
      email: u.email || '',
      phone: student?.phone || u.phone || '',
      institution: student?.institution || sp.institution || sp.university || '',
      major: student?.major || sp.major || sp.fieldOfStudy || '',
      academicYear: student?.academicYear || sp.academicYear || '',
      gpa: student?.gpa || sp.gpa || '',
      skills: Array.isArray(student?.skills) ? student.skills.join(', ') : (sp.skills?.join(', ') || ''),
      bio: student?.bio || sp.bio || '',
    });
    setEditError('');
    setIsEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm.fullName.trim()) {
      setEditError(tx('Full name is required', 'الاسم الكامل مطلوب'));
      return;
    }

    setEditLoading(true);
    setEditError('');
    try {
      const skillsArray = editForm.skills
        ? editForm.skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      await adminService.updateStudent(id, {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        institution: editForm.institution.trim(),
        major: editForm.major.trim(),
        academicYear: editForm.academicYear ? Number(editForm.academicYear) : undefined,
        gpa: editForm.gpa ? Number(editForm.gpa) : undefined,
        skills: skillsArray,
        bio: editForm.bio.trim(),
      });

      setIsEditOpen(false);
      await loadData();
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || tx('Failed to update student profile', 'تعذر تحديث ملف الطالب'));
    } finally {
      setEditLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setPdfLoading(true);
      await adminService.downloadStudentReportPdf(id);
    } catch (err) {
      alert(tx('Failed to download student dossier PDF: ', 'تعذر تحميل ملف PDF للطالب: ') + (err.message || tx('Server error', 'خطأ في الخادم')));
    } finally {
      setPdfLoading(false);
    }
  };

  const handleStatusToggle = async () => {
    if (!student) return;
    setStatusLoading(true);
    try {
      const newStatus = !student.user?.isActive;
      await adminService.updateStudentStatus(student._id, newStatus);
      setIsConfirmOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || tx('Failed to update student status', 'تعذر تحديث حالة الطالب'));
    } finally {
      setStatusLoading(false);
    }
  };

  if (loading) return <LoadingState message={tx('Loading student dossier...', 'جارٍ تحميل ملف الطالب...')} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;
  if (!student) return <ErrorState message={tx('Student record not found', 'سجل الطالب غير موجود')} onRetry={loadData} />;

  const userObj = student.user || {};
  const profileObj = student.studentProfile || {};
  const isActive = userObj.isActive;

  const appCount = overview?.applications?.length || 0;
  const cohortCount = overview?.enrollments?.length || 0;
  const invoiceCount = overview?.invoices?.length || 0;
  const certCount = overview?.certificates?.length || 0;
  const evalCount = overview?.evaluations?.length || 0;
  const feedbackCount = overview?.feedback?.length || 0;
  const divText = student.division === 'UNIVERSITY' ? tx('University', 'الجامعي') : student.division === 'PRE_UNIVERSITY' ? tx('Pre-University', 'ما قبل الجامعي') : (student.division?.replace(/_/g, ' ') || tx('PRE-UNIVERSITY', 'ما قبل الجامعي'));

  return (
    <div className="container-fluid py-2" id="student-overview-page">
      <PageHeader
        title={userObj.fullName || tx('Student Dossier', 'ملف الطالب')}
        subtitle={tx(`ESA Academy Identity — Division: ${divText}`, `هوية أكاديمية وكالة الفضاء — القطاع: ${divText}`)}
        badge={<StatusBadge status={isActive ? 'ACTIVE' : 'INACTIVE'} />}
        actions={
          <div className="d-flex flex-wrap align-items-center gap-2">
            <Link
              to={division ? `/admin/${division}/students` : '/admin/students'}
              className="btn btn-outline-secondary btn-sm"
            >
              <i className={`fa-solid ${isAr ? 'fa-arrow-right' : 'fa-arrow-left'} me-1`} aria-hidden="true"></i>{tx('Back to list', 'العودة للقائمة')}
            </Link>

            {canManageStudents && (
              <button
                type="button"
                id="edit-student-btn"
                className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                onClick={handleOpenEdit}
              >
                <i className="fa-solid fa-user-pen" aria-hidden="true"></i>
                <span>{tx('Edit Student', 'تعديل الطالب')}</span>
              </button>
            )}

            <button
              type="button"
              id="download-student-report-btn"
              className="btn btn-outline-info btn-sm d-inline-flex align-items-center gap-1"
              onClick={handleDownloadPdf}
              disabled={pdfLoading}
            >
              <i className={`fa-solid ${pdfLoading ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true"></i>
              <span>{pdfLoading ? tx('Generating PDF...', 'جارٍ إنشاء PDF...') : tx('Download Student Report PDF', 'تحميل تقرير الطالب PDF')}</span>
            </button>

            {canManageStudents && (
              <button
                type="button"
                className={`btn btn-sm ${isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
                onClick={() => setIsConfirmOpen(true)}
              >
                <i className={`fa-solid ${isActive ? 'fa-user-slash' : 'fa-user-check'} me-1`} aria-hidden="true"></i>
                {isActive ? tx('Deactivate', 'تعطيل') : tx('Activate', 'تفعيل')}
              </button>
            )}
          </div>
        }
      />

      {/* Top Metric Cards */}
      <div className="egsa-grid-stats-6 mb-4">
        <div>
          <div className="egsa-card h-100 p-3 d-flex flex-column justify-content-between">
            <div className="text-muted small fw-semibold text-uppercase">{tx('Applications', 'الطلبات')}</div>
            <div className="fs-3 fw-bold mt-1 text-primary-egsa">{fmtNumber(appCount)}</div>
            <div className="text-muted text-xs mt-1">{tx('Total submitted', 'إجمالي المقدمة')}</div>
          </div>
        </div>
        <div>
          <div className="egsa-card h-100 p-3 d-flex flex-column justify-content-between">
            <div className="text-muted small fw-semibold text-uppercase">{tx('Cohorts', 'المجموعات')}</div>
            <div className="fs-3 fw-bold mt-1 text-info">{fmtNumber(cohortCount)}</div>
            <div className="text-muted text-xs mt-1">{tx('Enrolled training', 'التدريبات المسجلة')}</div>
          </div>
        </div>
        <div>
          <div className="egsa-card h-100 p-3 d-flex flex-column justify-content-between">
            <div className="text-muted small fw-semibold text-uppercase">{tx('Invoices', 'الفواتير')}</div>
            <div className="fs-3 fw-bold mt-1 text-warning">{fmtNumber(invoiceCount)}</div>
            <div className="text-muted text-xs mt-1">{tx('Financial records', 'السجلات المالية')}</div>
          </div>
        </div>
        <div>
          <div className="egsa-card h-100 p-3 d-flex flex-column justify-content-between">
            <div className="text-muted small fw-semibold text-uppercase">{tx('Evaluations', 'التقييمات')}</div>
            <div className="fs-3 fw-bold mt-1 text-secondary-egsa">{fmtNumber(evalCount)}</div>
            <div className="text-muted text-xs mt-1">{tx('Assessment outcomes', 'نتائج الاختبارات')}</div>
          </div>
        </div>
        <div>
          <div className="egsa-card h-100 p-3 d-flex flex-column justify-content-between">
            <div className="text-muted small fw-semibold text-uppercase">{tx('Certificates', 'الشهادات')}</div>
            <div className="fs-3 fw-bold mt-1 text-success">{fmtNumber(certCount)}</div>
            <div className="text-muted text-xs mt-1">{tx('Earned credentials', 'الشهادات المكتسبة')}</div>
          </div>
        </div>
        <div>
          <div className="egsa-card h-100 p-3 d-flex flex-column justify-content-between">
            <div className="text-muted small fw-semibold text-uppercase">{tx('Feedback', 'التقييم والآراء')}</div>
            <div className="fs-3 fw-bold mt-1 text-dark">{fmtNumber(feedbackCount)}</div>
            <div className="text-muted text-xs mt-1">{tx('Submitted ratings', 'التقييمات المرسلة')}</div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <ul className="nav nav-tabs border-secondary mb-4" id="student-dossier-tabs" role="tablist">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'profile' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('profile')}
          >
            <i className="fa-solid fa-id-card me-2"></i>{tx('Profile & Education', 'الملف والتعليم')}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'applications' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('applications')}
          >
            <i className="fa-solid fa-file-signature me-2"></i>{tx('Applications', 'الطلبات')} ({appCount})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'cohorts' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('cohorts')}
          >
            <i className="fa-solid fa-user-graduate me-2"></i>{tx('Cohorts & Training', 'المجموعات والتدريب')} ({cohortCount})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'finance' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('finance')}
          >
            <i className="fa-solid fa-receipt me-2"></i>{tx('Finance & Invoices', 'المالية والفواتير')} ({invoiceCount})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'evaluations' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('evaluations')}
          >
            <i className="fa-solid fa-chart-pie me-2"></i>{tx('Evaluations', 'التقييمات')} ({evalCount})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'certificates' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('certificates')}
          >
            <i className="fa-solid fa-award me-2"></i>{tx('Certificates', 'الشهادات')} ({certCount})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'feedback' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('feedback')}
          >
            <i className="fa-solid fa-comments me-2"></i>{tx('Feedback', 'الآراء')} ({feedbackCount})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'notifications' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('notifications')}
          >
            <i className="fa-solid fa-bell me-2"></i>{tx('Notifications', 'الإشعارات')} ({overview?.notifications?.length || 0})
          </button>
        </li>
      </ul>

      {/* Tab 1: Profile & Education */}
      {activeTab === 'profile' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3 d-flex justify-content-between align-items-center">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Official Student Record', 'السجل الرسمي للطالب')}</span>
            {canManageStudents && (
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleOpenEdit}>
                <i className="fa-solid fa-pen-to-square me-1"></i>{tx('Edit Profile', 'تعديل الملف')}
              </button>
            )}
          </div>
          <div className="card-body p-4">
            <div className="row g-4">
              <div className="col-md-6">
                <h6 className="text-primary fw-bold mb-3 border-bottom border-secondary pb-2">
                  <i className="fa-solid fa-user me-2"></i>{tx('Personal & Contact', 'البيانات الشخصية والتواصل')}
                </h6>
                <dl className="row mb-0 gy-2">
                  <dt className="col-sm-4 text-secondary">{tx('Full Name', 'الاسم الكامل')}</dt>
                  <dd className="col-sm-8 fw-semibold text-white">{userObj.fullName || '—'}</dd>
                  <dt className="col-sm-4 text-secondary">{tx('Email Address', 'البريد الإلكتروني')}</dt>
                  <dd className="col-sm-8 font-monospace">{userObj.email || '—'}</dd>
                  <dt className="col-sm-4 text-secondary">{tx('Phone Number', 'رقم الهاتف')}</dt>
                  <dd className="col-sm-8">{student.phone || userObj.phone || '—'}</dd>
                  <dt className="col-sm-4 text-secondary">{tx('Division', 'القطاع')}</dt>
                  <dd className="col-sm-8">
                    <span className="badge bg-secondary-subtle text-light border border-secondary">
                      {divText}
                    </span>
                  </dd>
                  <dt className="col-sm-4 text-secondary">{tx('Account Status', 'حالة الحساب')}</dt>
                  <dd className="col-sm-8"><StatusBadge status={isActive ? 'ACTIVE' : 'INACTIVE'} /></dd>
                  <dt className="col-sm-4 text-secondary">{tx('Member Since', 'عضو منذ')}</dt>
                  <dd className="col-sm-8 text-muted">
                    {userObj.createdAt ? fmtDate(userObj.createdAt) : '—'}
                  </dd>
                </dl>
              </div>

              <div className="col-md-6">
                <h6 className="text-info fw-bold mb-3 border-bottom border-secondary pb-2">
                  <i className="fa-solid fa-graduation-cap me-2"></i>{tx('Academic & Background', 'الخلفية الأكاديمية')}
                </h6>
                <dl className="row mb-0 gy-2">
                  <dt className="col-sm-4 text-secondary">{tx('Institution', 'المؤسسة')}</dt>
                  <dd className="col-sm-8 fw-semibold text-white">
                    {student.institution || profileObj.institution || profileObj.university || '—'}
                  </dd>
                  <dt className="col-sm-4 text-secondary">{tx('Major / Field', 'التخصص / المجال')}</dt>
                  <dd className="col-sm-8">{student.major || profileObj.major || profileObj.fieldOfStudy || '—'}</dd>
                  <dt className="col-sm-4 text-secondary">{tx('Academic Year', 'السنة الدراسية')}</dt>
                  <dd className="col-sm-8">{student.academicYear || profileObj.academicYear || '—'}</dd>
                  <dt className="col-sm-4 text-secondary">{tx('Cumulative GPA', 'المعدل التراكمي')}</dt>
                  <dd className="col-sm-8 fw-semibold text-light">{student.gpa || profileObj.gpa || '—'}</dd>
                  <dt className="col-sm-4 text-secondary">{tx('Skills & Focus', 'المهارات والتركيز')}</dt>
                  <dd className="col-sm-8">
                    {student.skills && student.skills.length > 0 ? (
                      <div className="d-flex flex-wrap gap-1">
                        {student.skills.map((s, idx) => (
                          <span key={idx} className="badge bg-dark-eval border border-secondary text-info text-xs">
                            {s}
                          </span>
                        ))}
                      </div>
                    ) : (
                      '—'
                    )}
                  </dd>
                  <dt className="col-sm-4 text-secondary">{tx('National ID', 'الرقم القومي')}</dt>
                  <dd className="col-sm-8 font-monospace">{student.nationalId || '—'}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Applications */}
      {activeTab === 'applications' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Application History', 'سجل طلبات الالتحاق')}</span>
          </div>
          <div className="card-body p-0">
            {overview?.applications && overview.applications.length > 0 ? (
              <div className="table-responsive">
                <table className="table table-dark table-hover mb-0 align-middle">
                  <thead className="table-dark text-secondary text-xs text-uppercase">
                    <tr>
                      <th className="ps-4">{tx('Program', 'البرنامج')}</th>
                      <th>{tx('Division', 'القطاع')}</th>
                      <th>{tx('Applied Date', 'تاريخ التقديم')}</th>
                      <th>{tx('Status', 'الحالة')}</th>
                      <th>{tx('Readiness Score', 'درجة الجاهزية')}</th>
                      <th className="text-end pe-4">{tx('Decision', 'القرار')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.applications.map((app) => (
                      <tr key={app._id}>
                        <td className="ps-4 fw-semibold text-white">{app.program?.title || tx('Program', 'برنامج')}</td>
                        <td>
                          <span className="badge bg-secondary-subtle text-light border border-secondary text-xs">
                            {app.division?.replace(/_/g, ' ') || tx('PRE-UNIVERSITY', 'ما قبل الجامعي')}
                          </span>
                        </td>
                        <td className="text-muted text-xs">
                          {app.submittedAt ? fmtDate(app.submittedAt) : '—'}
                        </td>
                        <td><StatusBadge status={app.status} /></td>
                        <td>
                          {app.readinessScore !== undefined ? (
                            <span className="fw-bold text-info">{app.readinessScore}%</span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="text-end pe-4">
                          <span className="badge bg-dark-eval border border-secondary text-xs">
                            {app.decision || tx('PENDING', 'قيد الانتظار')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">{tx('No applications recorded for this student.', 'لا توجد طلبات مسجلة لهذا الطالب.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Cohorts & Training */}
      {activeTab === 'cohorts' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Training & Cohorts Enrolled', 'التدريبات والمجموعات المسجلة')}</span>
          </div>
          <div className="card-body p-0">
            {overview?.enrollments && overview.enrollments.length > 0 ? (
              <div className="table-responsive">
                <table className="table table-dark table-hover mb-0 align-middle">
                  <thead className="table-dark text-secondary text-xs text-uppercase">
                    <tr>
                      <th className="ps-4">{tx('Program', 'البرنامج')}</th>
                      <th>{tx('Cohort Identifier', 'معرف المجموعة')}</th>
                      <th>{tx('Instructor', 'المدرب')}</th>
                      <th>{tx('Dates', 'التواريخ')}</th>
                      <th>{tx('Enrollment Status', 'حالة التسجيل')}</th>
                      <th className="text-end pe-4">{tx('Enrolled At', 'تاريخ التسجيل')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.enrollments.map((enr) => (
                      <tr key={enr._id}>
                        <td className="ps-4 fw-semibold text-white">{enr.program?.title || tx('Program', 'برنامج')}</td>
                        <td>
                          <span className="badge bg-dark-eval border border-secondary text-info text-xs">
                            {enr.cohort?.cohortNumber || tx('Active Cohort', 'مجموعة نشطة')}
                          </span>
                        </td>
                        <td>{enr.cohort?.instructor?.fullName || tx('Assigned Instructor', 'المدرب المعيّن')}</td>
                        <td className="text-muted text-xs">
                          {enr.cohort?.startDate ? fmtDate(enr.cohort.startDate) : '—'} –{' '}
                          {enr.cohort?.endDate ? fmtDate(enr.cohort.endDate) : '—'}
                        </td>
                        <td><StatusBadge status={enr.status} /></td>
                        <td className="text-end pe-4 text-muted text-xs">
                          {enr.enrolledAt ? fmtDate(enr.enrolledAt) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">{tx('No cohort enrollments recorded for this student.', 'لا توجد تسجيلات مجموعات لهذا الطالب.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Finance & Invoices */}
      {activeTab === 'finance' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Invoices & Financial Ledger', 'الفواتير والسجل المالي')}</span>
          </div>
          <div className="card-body p-0">
            {overview?.invoices && overview.invoices.length > 0 ? (
              <div className="table-responsive">
                <table className="table table-dark table-hover mb-0 align-middle">
                  <thead className="table-dark text-secondary text-xs text-uppercase">
                    <tr>
                      <th className="ps-4">{tx('Invoice #', 'رقم الفاتورة')}</th>
                      <th>{tx('Program', 'البرنامج')}</th>
                      <th>{tx('Amount', 'المبلغ')}</th>
                      <th>{tx('Paid', 'المدفوع')}</th>
                      <th>{tx('Balance', 'المتبقي')}</th>
                      <th>{tx('Status', 'الحالة')}</th>
                      <th className="text-end pe-4">{tx('Due Date', 'تاريخ الاستحقاق')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.invoices.map((inv) => (
                      <tr key={inv._id}>
                        <td className="ps-4 font-monospace text-primary">{inv.invoiceNumber}</td>
                        <td className="fw-semibold text-white">{inv.program?.title || tx('Program', 'برنامج')}</td>
                        <td>{fmtNumber(inv.amount)} {tx('EGP', 'ج.م')}</td>
                        <td className="text-success">{fmtNumber(inv.paidAmount || 0)} {tx('EGP', 'ج.م')}</td>
                        <td className="text-danger">{fmtNumber((inv.amount || 0) - (inv.paidAmount || 0))} {tx('EGP', 'ج.م')}</td>
                        <td><StatusBadge status={inv.status} /></td>
                        <td className="text-end pe-4 text-muted text-xs">
                          {inv.dueAt ? fmtDate(inv.dueAt) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">{tx('No invoices found for this student.', 'لا توجد فواتير لهذا الطالب.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Evaluations */}
      {activeTab === 'evaluations' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Assessment Outcomes & Learning Gain', 'نتائج التقييم والتحصيل العلمي')}</span>
          </div>
          <div className="card-body p-0">
            {overview?.evaluations && overview.evaluations.length > 0 ? (
              <div className="table-responsive">
                <table className="table table-dark table-hover mb-0 align-middle">
                  <thead className="table-dark text-secondary text-xs text-uppercase">
                    <tr>
                      <th className="ps-4">{tx('Program', 'البرنامج')}</th>
                      <th>{tx('Cohort', 'المجموعة')}</th>
                      <th>{tx('Attendance', 'الحضور')}</th>
                      <th>{tx('Average Score', 'متوسط الدرجة')}</th>
                      <th>{tx('Outcome', 'النتيجة')}</th>
                      <th className="text-end pe-4">{tx('Evaluated Date', 'تاريخ التقييم')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.evaluations.map((ev) => (
                      <tr key={ev._id}>
                        <td className="ps-4 fw-semibold text-white">{ev.program?.title || tx('Program', 'برنامج')}</td>
                        <td>{ev.cohort?.cohortNumber || tx('Cohort', 'مجموعة')}</td>
                        <td className="text-info">{ev.attendanceRate}%</td>
                        <td className="fw-bold text-light">{ev.averageScore}%</td>
                        <td><StatusBadge status={ev.outcome} /></td>
                        <td className="text-end pe-4 text-muted text-xs">
                          {ev.evaluatedAt ? fmtDate(ev.evaluatedAt) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">{tx('No evaluation records found for this student.', 'لا توجد سجلات تقييم لهذا الطالب.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 6: Certificates */}
      {activeTab === 'certificates' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Issued Digital Credentials', 'الشهادات الرقمية الصادرة')}</span>
          </div>
          <div className="card-body p-0">
            {overview?.certificates && overview.certificates.length > 0 ? (
              <div className="table-responsive">
                <table className="table table-dark table-hover mb-0 align-middle">
                  <thead className="table-dark text-secondary text-xs text-uppercase">
                    <tr>
                      <th className="ps-4">{tx('Serial Number', 'الرقم التسلسلي')}</th>
                      <th>{tx('Program', 'البرنامج')}</th>
                      <th>{tx('Status', 'الحالة')}</th>
                      <th>{tx('Issued At', 'تاريخ الإصدار')}</th>
                      <th>{tx('Verification Token', 'رمز التحقق')}</th>
                      <th className="text-end pe-4">{tx('Actions', 'الإجراءات')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.certificates.map((cert) => (
                      <tr key={cert._id}>
                        <td className="ps-4 font-monospace text-warning fw-bold">{cert.serialNumber}</td>
                        <td className="fw-semibold text-white">{cert.program?.title || tx('Program', 'برنامج')}</td>
                        <td><StatusBadge status={cert.status} /></td>
                        <td className="text-muted text-xs">
                          {cert.issuedAt ? fmtDate(cert.issuedAt) : '—'}
                        </td>
                        <td className="font-monospace text-xs text-muted">
                          {cert.verificationToken ? `${cert.verificationToken.slice(0, 12)}...` : '—'}
                        </td>
                        <td className="text-end pe-4">
                          <a
                            href={`/api/admin/certificates/${cert._id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline-info btn-xs py-1 px-2 text-xs"
                          >
                            <i className="fa-solid fa-file-pdf me-1"></i>{tx('View PDF', 'عرض PDF')}
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">{tx('No certificates issued yet for this student.', 'لم تصدر أي شهادات لهذا الطالب بعد.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 7: Feedback */}
      {activeTab === 'feedback' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Feedback Submissions', 'الآراء والمقترحات المقدمة')}</span>
          </div>
          <div className="card-body p-4">
            {overview?.feedback && overview.feedback.length > 0 ? (
              <div className="d-flex flex-column gap-3">
                {overview.feedback.map((f) => (
                  <div key={f._id} className="border border-secondary-subtle rounded p-3 bg-dark-eval">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-warning text-dark fw-bold">
                          ★ {f.rating} / 5
                        </span>
                        <span className="badge bg-secondary-subtle text-light border border-secondary text-xs">
                          {f.feedbackType}
                        </span>
                        <span className={`badge text-xs ${f.sentiment === 'POSITIVE' ? 'bg-success-subtle text-success' : f.sentiment === 'NEGATIVE' ? 'bg-danger-subtle text-danger' : 'bg-secondary-subtle text-secondary'}`}>
                          {f.sentiment}
                        </span>
                      </div>
                      <span className="text-muted text-xs">
                        {f.submittedAt ? fmtDate(f.submittedAt) : '—'}
                      </span>
                    </div>
                    <p className="mb-2 text-white">{f.comments}</p>
                    {f.strengths && (
                      <p className="mb-1 text-xs text-success">
                        <strong>{tx('Strengths:', 'نقاط القوة:')}</strong> {f.strengths}
                      </p>
                    )}
                    {f.improvements && (
                      <p className="mb-0 text-xs text-warning">
                        <strong>{tx('Suggested Improvements:', 'التحسينات المقترحة:')}</strong> {f.improvements}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-muted">{tx('No feedback submitted by this student.', 'لم يرسل هذا الطالب أي تقييمات أو آراء.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 8: Notifications */}
      {activeTab === 'notifications' && (
        <div className="card bg-dark border-secondary-subtle text-white shadow-sm">
          <div className="card-header bg-dark-eval border-secondary-subtle py-3">
            <span className="fw-semibold text-uppercase text-secondary text-xs">{tx('Delivered Notifications & Notices', 'الإشعارات والتنبيهات المرسلة')}</span>
          </div>
          <div className="card-body p-4">
            {overview?.notifications && overview.notifications.length > 0 ? (
              <div className="d-flex flex-column gap-3">
                {overview.notifications.map((n) => {
                  const cfg = getNotificationConfig(n.type);
                  return (
                    <div key={n._id} className="border border-secondary-subtle rounded p-3 bg-dark-eval d-flex gap-3 align-items-start">
                      <div
                        className="rounded p-2 text-center"
                        style={{ backgroundColor: `${cfg.accentColor}20`, color: cfg.accentColor, minWidth: 36 }}
                      >
                        <i className={`fa-solid ${cfg.icon}`}></i>
                      </div>
                      <div className="flex-grow-1">
                        <div className="d-flex justify-content-between align-items-center">
                          <h6 className="mb-1 text-white fs-6">{n.title}</h6>
                          <span className="text-muted text-xs">
                            {n.createdAt ? fmtDate(n.createdAt) : '—'}
                          </span>
                        </div>
                        <p className="mb-0 text-secondary text-xs">{n.message}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center text-muted">{tx('No notifications sent to this student yet.', 'لم تُرسل إشعارات لهذا الطالب بعد.')}</div>
            )}
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {isEditOpen && (
        <Modal
          title={tx(`Edit Student Profile — ${userObj.fullName || 'Student'}`, `تعديل ملف الطالب — ${userObj.fullName || ''}`)}
          isOpen={isEditOpen}
          onClose={() => !editLoading && setIsEditOpen(false)}
        >
          <form onSubmit={handleSaveEdit}>
            {editError && <div className="alert alert-danger py-2 mb-3 text-sm">{editError}</div>}

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label text-secondary small">{tx('Full Name *', 'الاسم الكامل *')}</label>
                <input
                  type="text"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label text-secondary small">{tx('Email Address', 'البريد الإلكتروني')}</label>
                <input
                  type="email"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label text-secondary small">{tx('Phone Number', 'رقم الهاتف')}</label>
                <input
                  type="text"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label text-secondary small">{tx('Institution / University', 'المؤسسة / الجامعة')}</label>
                <input
                  type="text"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.institution}
                  onChange={(e) => setEditForm({ ...editForm, institution: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label text-secondary small">{tx('Major / Field of Study', 'التخصص / مجال الدراسة')}</label>
                <input
                  type="text"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.major}
                  onChange={(e) => setEditForm({ ...editForm, major: e.target.value })}
                />
              </div>

              <div className="col-md-3">
                <label className="form-label text-secondary small">{tx('Academic Year', 'السنة الدراسية')}</label>
                <input
                  type="number"
                  min="1"
                  max="6"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.academicYear}
                  onChange={(e) => setEditForm({ ...editForm, academicYear: e.target.value })}
                />
              </div>

              <div className="col-md-3">
                <label className="form-label text-secondary small">{tx('Cumulative GPA', 'المعدل التراكمي')}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.gpa}
                  onChange={(e) => setEditForm({ ...editForm, gpa: e.target.value })}
                />
              </div>

              <div className="col-12">
                <label className="form-label text-secondary small">{tx('Skills (comma separated)', 'المهارات (مفصولة بفاصلة)')}</label>
                <input
                  type="text"
                  placeholder="e.g. Python, Orbit Dynamics, ADCS, Electronics"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.skills}
                  onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })}
                />
              </div>

              <div className="col-12">
                <label className="form-label text-secondary small">{tx('Biography & Profile Information', 'السيرة الذاتية ومعلومات الملف')}</label>
                <textarea
                  rows="3"
                  className="form-control form-control-sm bg-dark text-white border-secondary"
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                ></textarea>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-secondary">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setIsEditOpen(false)}
                disabled={editLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                id="save-student-edit-btn"
                className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                disabled={editLoading}
              >
                {editLoading && <i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>}
                <span>{tx('Save Changes', 'حفظ التغييرات')}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Confirmation Modal for Activate/Deactivate */}
      <ConfirmModal
        isOpen={isConfirmOpen}
        title={isActive ? tx('Deactivate Student', 'تعطيل الطالب') : tx('Activate Student', 'تفعيل الطالب')}
        message={isActive ? tx('Are you sure you want to deactivate this student account?', 'هل أنت متأكد أنك تريد تعطيل حساب هذا الطالب؟') : tx('Are you sure you want to activate this student account?', 'هل أنت متأكد أنك تريد تفعيل حساب هذا الطالب؟')}
        confirmText={isActive ? tx('Deactivate', 'تعطيل') : tx('Activate', 'تفعيل')}
        confirmTone={isActive ? 'danger' : 'success'}
        loading={statusLoading}
        onConfirm={handleStatusToggle}
        onClose={() => setIsConfirmOpen(false)}
      />
    </div>
  );
}
