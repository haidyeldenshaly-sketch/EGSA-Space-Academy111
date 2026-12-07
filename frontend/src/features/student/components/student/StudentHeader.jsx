import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import LanguageSwitcher from '../../../../shared/i18n/LanguageSwitcher.jsx';

const ROUTE_KEY_MAP = {
  '/student/dashboard': 'dashboard',
  '/student/programs': 'programs',
  '/student/courses': 'courses',
  '/student/applications': 'applications',
  '/student/training': 'training',
  '/student/my-training': 'training',
  '/student/enrollments': 'training',
  '/student/attendance': 'attendance',
  '/student/assessments': 'assessments',
  '/student/readiness/start': 'readiness',
  '/student/progress': 'progress',
  '/student/goal': 'goal',
  '/student/learning-path': 'learningPath',
  '/student/evaluation': 'evaluation',
  '/student/community': 'community',
  '/student/payments': 'payments',
  '/student/learning-hub': 'learningHub',
  '/student/media': 'learningHub',
  '/student/certificate': 'certificate',
  '/student/certificates': 'certificate',
  '/student/contact-admin': 'contactAdmin',
  '/student/contact': 'contactAdmin',
  '/student/contact-instructor': 'contactInstructor',
  '/student/notifications': 'notifications',
  '/student/profile': 'profile',
};

export default function StudentHeader({
  onToggleMobileSidebar,
  onToggleCollapseDesktop,
  isCollapsed,
  unreadCount = 0,
  user,
}) {
  const location = useLocation();
  const { t, tx } = useI18n();
  const currentPath = location.pathname;

  // Derive route title and breadcrumb
  let routeKey = ROUTE_KEY_MAP[currentPath];
  if (!routeKey) {
    if (currentPath.startsWith('/student/courses/') || currentPath.startsWith('/student/programs/')) {
      routeKey = currentPath.endsWith('/fit') ? 'courseFit' : 'courseDetails';
    } else if (currentPath.startsWith('/student/applications/')) {
      routeKey = 'applicationDetails';
    } else if (currentPath.startsWith('/student/readiness/')) {
      routeKey = 'readiness';
    } else if (currentPath.startsWith('/student/community')) {
      routeKey = 'community';
    } else {
      routeKey = 'portal';
    }
  }
  const routeMeta = {
    title: t(`studentNav.routes.${routeKey}.title`, 'Student Portal'),
    breadcrumb: t(`studentNav.routes.${routeKey}.breadcrumb`, 'Portal'),
  };

  const getInitials = (name) => {
    if (!name) return 'S';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  };

  return (
    <header className="student-top-header">
      <div className="d-flex align-items-center gap-3">
        {/* Mobile sidebar toggle button */}
        <button
          type="button"
          className="btn btn-light d-lg-none p-2 rounded-circle"
          onClick={onToggleMobileSidebar}
          aria-label={tx('Open navigation menu', 'فتح قائمة التنقل')}
        >
          <i className="fa-solid fa-bars fa-lg text-primary-egsa"></i>
        </button>

        {/* Desktop collapse toggle */}
        <button
          type="button"
          className="btn btn-light d-none d-lg-flex p-2 rounded-circle border-0 text-muted"
          onClick={onToggleCollapseDesktop}
          title={isCollapsed ? t('studentNav.expand', 'Expand sidebar') : t('studentNav.collapse', 'Collapse sidebar')}
          aria-label={tx('Toggle sidebar width', 'تبديل عرض القائمة الجانبية')}
        >
          <i className={`fa-solid ${isCollapsed ? 'fa-indent' : 'fa-outdent'}`}></i>
        </button>

        {/* Breadcrumb & Title */}
        <div className="header-breadcrumbs">
          <nav aria-label="breadcrumb" className="d-none d-sm-block">
            <ol className="breadcrumb mb-0 small">
              <li className="breadcrumb-item">
                <Link to="/student/dashboard" className="text-decoration-none text-muted">
                  <i className="fa-solid fa-house-chimney me-1 small"></i>{t('common.portal', 'Portal')}
                </Link>
              </li>
              <li className="breadcrumb-item active text-dark fw-semibold" aria-current="page">
                {routeMeta.breadcrumb}
              </li>
            </ol>
          </nav>
          <h1 className="h6 h5-sm fw-bold mb-0 text-dark header-page-title">{routeMeta.title}</h1>
        </div>
      </div>

      {/* Right Shortcuts: Language, Search, Notifications, Profile */}
      <div className="d-flex align-items-center gap-2 gap-sm-3">
        {/* Academic cycle badge */}
        <div className="d-none d-xl-flex align-items-center gap-2 telemetry-chip px-2 py-1">
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: 'var(--color-secondary)',
              display: 'inline-block',
            }}
          />
          <span>{t('studentNav.cycleChip', 'ACADEMIC CYCLE 2026/27 · ACTIVE')}</span>
        </div>

        {/* Quick link to Explore Programs */}
        <Link
          to="/student/programs"
          className="btn btn-outline-primary btn-sm d-none d-md-inline-flex align-items-center gap-1"
        >
          <i className="fa-solid fa-compass"></i>
          <span>{t('studentNav.items.programs', 'Explore Programs')}</span>
        </Link>

        {/* Bilingual Language Switcher */}
        <LanguageSwitcher variant="light" compact />

        {/* Notifications Shortcut */}
        <Link
          to="/student/notifications"
          className="position-relative btn btn-light rounded-circle p-2"
          title={t('studentNav.items.notifications', 'Notifications')}
          aria-label={tx('View notifications', 'عرض الإشعارات')}
        >
          <i className="fa-regular fa-bell fa-lg text-primary-egsa"></i>
          {unreadCount > 0 && (
            <span
              className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger border border-white"
              style={{ fontSize: '0.65rem' }}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
              <span className="visually-hidden">{tx('unread notifications', 'إشعارات غير مقروءة')}</span>
            </span>
          )}
        </Link>

        {/* Student Profile Shortcut */}
        <Link
          to="/student/profile"
          className="d-flex align-items-center gap-2 text-decoration-none p-1 ps-2 pe-2 rounded-pill profile-shortcut-btn"
          title={tx('View My Profile', 'عرض ملفي الشخصي')}
        >
          <div
            className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold small"
            style={{
              width: '32px',
              height: '32px',
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
            }}
          >
            {getInitials(user?.fullName)}
          </div>
          <span className="small fw-semibold text-dark d-none d-sm-inline">
            {user?.fullName?.split(' ')[0] || t('common.student', 'Student')}
          </span>
          <i className="fa-solid fa-chevron-down small text-muted d-none d-sm-inline" style={{ fontSize: '0.7rem' }}></i>
        </Link>
      </div>
    </header>
  );
}
