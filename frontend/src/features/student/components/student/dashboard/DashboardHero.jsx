import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../../shared/i18n/I18nContext.jsx';

/**
 * Institutional Dashboard Hero for Egyptian Space Agency Platform
 * Displays authenticated student welcome, active academic status,
 * current enrolled or applied program context, and direct primary/secondary actions.
 */
export default function DashboardHero({
  user,
  profile,
  currentApplication,
  upcomingEnrollments = [],
  urgentGate,
}) {
  const { tx, t } = useI18n();
  const studentName = user?.fullName || profile?.user?.fullName || t('common.student', 'Student');
  const firstName = studentName.split(' ')[0] || t('common.student', 'Student');

  // Determine current academic status
  let statusBadge = {
    label: tx('Academic Candidate', 'مرشح أكاديمي'),
    colorClass: 'status-candidate',
    icon: 'fa-user-check',
  };

  if (upcomingEnrollments.length > 0) {
    statusBadge = {
      label: tx('Active Enrolled Student', 'متدرب مسجل ونشط'),
      colorClass: 'status-enrolled',
      icon: 'fa-user-graduate',
    };
  } else if (urgentGate) {
    statusBadge = {
      label: urgentGate.badge || tx('Action Required', 'إجراء مطلوب'),
      colorClass: 'status-action-required',
      icon: 'fa-circle-exclamation',
    };
  } else if (currentApplication) {
    statusBadge = {
      label: `${tx('Application:', 'الطلب:')} ${currentApplication.status}`,
      colorClass: 'status-review',
      icon: 'fa-clipboard-list',
    };
  }

  // Derive current primary context (active course or pending application)
  const activeEnrollment = upcomingEnrollments[0];
  const activeProgramTitle =
    activeEnrollment?.course?.title || currentApplication?.course?.title || null;
  const activeCohortName =
    activeEnrollment?.cohort?.name || currentApplication?.cohort?.name || null;

  return (
    <section className="egsa-dashboard-hero mb-4" aria-labelledby="hero-welcome-title">
      <div className="hero-content-wrapper">
        <div className="hero-main-column">
          {/* Institutional Status Badge & Telemetry Bar */}
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <span className={`hero-status-pill ${statusBadge.colorClass}`}>
              <i className={`fa-solid ${statusBadge.icon} me-1`}></i>
              {statusBadge.label}
            </span>

            <span className="hero-institutional-tag">
              <i className="fa-solid fa-building-columns me-1 text-accent-egsa"></i>
              {tx('Egyptian Space Agency · National Academy', 'وكالة الفضاء المصرية · الأكاديمية الوطنية')}
            </span>

            {profile?.learningGoal?.title && (
              <span className="hero-specialization-tag d-none d-md-inline-flex">
                <i className="fa-solid fa-bullseye me-1"></i>
                {tx('Track:', 'المسار:')} {profile.learningGoal.title}
              </span>
            )}
          </div>

          {/* Heading & Welcome */}
          <h1 id="hero-welcome-title" className="hero-title">
            {tx('Welcome back,', 'أهلاً بعودتك،')} <span className="hero-title-name">{firstName}</span>.
          </h1>
          <p className="hero-subtitle">
            {activeProgramTitle ? (
              <>
                {tx('Active program:', 'البرنامج النشط:')} <strong className="text-white">{activeProgramTitle}</strong>
                {activeCohortName && <span className="text-white-50"> ({activeCohortName})</span>}.{' '}
                {tx('Continue your space technology training trajectory.', 'واصل مسيرتك التدريبية في تكنولوجيا الفضاء.')}
              </>
            ) : (
              tx('Welcome to the Egyptian Space Agency portal. Manage your academic journey, active applications, and specialized space technology coursework.', 'مرحباً بك في بوابة وكالة الفضاء المصرية. تابع مسيرتك الأكاديمية وطلبات الالتحاق وبرامجك التدريبية المتخصصة.')
            )}
          </p>

          {/* Action CTAs */}
          <div className="hero-actions-row">
            {urgentGate ? (
              <Link to={urgentGate.actionLink} className="btn hero-btn-primary">
                <i className="fa-solid fa-arrow-right-to-bracket me-2"></i>
                {urgentGate.actionLabel}
              </Link>
            ) : activeEnrollment ? (
              <Link to="/student/training" className="btn hero-btn-primary">
                <i className="fa-solid fa-graduation-cap me-2"></i>
                {tx('Continue Training', 'متابعة التدريب')}
              </Link>
            ) : currentApplication ? (
              <Link
                to={`/student/applications/${currentApplication._id}`}
                className="btn hero-btn-primary"
              >
                <i className="fa-solid fa-file-lines me-2"></i>
                {tx('View Application Status', 'عرض حالة الطلب')}
              </Link>
            ) : (
              <Link to="/student/programs" className="btn hero-btn-primary">
                <i className="fa-solid fa-compass me-2"></i>
                {tx('Explore Programs', 'استكشاف البرامج')}
              </Link>
            )}

            {/* Secondary Action */}
            {activeEnrollment ? (
              <Link to="/student/attendance" className="btn hero-btn-secondary">
                <i className="fa-solid fa-calendar-check me-2"></i>
                {tx('Attendance Records', 'سجل الحضور')}
              </Link>
            ) : (
              <Link to="/student/programs" className="btn hero-btn-secondary">
                <i className="fa-solid fa-compass me-2"></i>
                {tx('Course Catalog', 'دليل البرامج')}
              </Link>
            )}

            {!profile?.learningGoal && (
              <Link to="/student/goal" className="btn hero-btn-accent">
                <i className="fa-solid fa-bullseye me-2"></i>
                {tx('Set Specialization Goal', 'تحديد هدف التخصص')}
              </Link>
            )}
          </div>
        </div>

        {/* Hero Context Widget (Summary Tile) */}
        <div className="hero-side-widget d-none d-lg-flex">
          <div className="hero-widget-card">
            <div className="hero-widget-header">
              <span className="hero-widget-label">{tx('Training Cycle', 'الدورة التدريبية')}</span>
              <span className="hero-widget-status">
                <span className="status-indicator-dot"></span> {t('status.active', 'Active')}
              </span>
            </div>
            <div className="hero-widget-body">
              <div className="hero-widget-metric">
                {upcomingEnrollments.length > 0
                  ? `${upcomingEnrollments.length} ${tx('Enrolled', 'مسجل')}`
                  : currentApplication
                  ? tx('In Review', 'قيد المراجعة')
                  : tx('Open Intake', 'التقديم متاح')}
              </div>
              <div className="hero-widget-desc">
                {upcomingEnrollments.length > 0
                  ? activeCohortName || tx('Academic Cohort', 'الدفعة التدريبية')
                  : currentApplication?.course?.title || tx('Egyptian Space Academy 2026/27', 'أكاديمية الفضاء المصرية ٢٠٢٦/٢٠٢٧')}
              </div>
            </div>
            <div className="hero-widget-footer">
              <i className="fa-solid fa-satellite text-accent-egsa me-2"></i>
              <span>{tx('EGSA Operational HQ', 'المقر الرئيسي للوكالة')}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
