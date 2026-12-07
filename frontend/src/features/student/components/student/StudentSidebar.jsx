import { NavLink, useLocation } from 'react-router-dom';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import './studentSidebar.css';

// Grouped navigation per prompt specification
const SIDEBAR_SECTIONS = [
  {
    categoryEn: 'Overview',
    categoryAr: 'نظرة عامة',
    items: [
      {
        nameEn: 'Dashboard',
        nameAr: 'لوحة التحكم',
        path: '/student/dashboard',
        icon: 'fa-gauge-high',
      },
    ],
  },
  {
    categoryEn: 'Learning & Missions',
    categoryAr: 'التعلم والمهام',
    items: [
      {
        nameEn: 'Explore Programs',
        nameAr: 'استكشاف البرامج',
        path: '/student/programs',
        icon: 'fa-compass',
        matchPrefixes: ['/student/programs', '/student/courses'],
      },
      {
        nameEn: 'My Training',
        nameAr: 'تدريبي',
        path: '/student/training',
        icon: 'fa-graduation-cap',
        matchPrefixes: ['/student/training', '/student/enrollments', '/student/my-training', '/student/applications'],
      },
      {
        nameEn: 'Attendance',
        nameAr: 'الحضور',
        path: '/student/attendance',
        icon: 'fa-calendar-check',
      },
      {
        nameEn: 'Assessments',
        nameAr: 'التقييمات والاختبارات',
        path: '/student/assessments',
        icon: 'fa-list-check',
        matchPrefixes: ['/student/assessments'],
      },
      {
        nameEn: 'My Progress',
        nameAr: 'تقدمي الدراسي',
        path: '/student/progress',
        icon: 'fa-chart-line',
        matchPrefixes: ['/student/progress', '/student/learning-path', '/student/goal'],
      },
      {
        nameEn: 'Evaluation',
        nameAr: 'التقييم والآراء',
        path: '/student/evaluation',
        icon: 'fa-star-half-stroke',
      },
    ],
  },
  {
    categoryEn: 'EGSA Student Community',
    categoryAr: 'مجتمع طلاب الأكاديمية',
    items: [
      {
        nameEn: 'Community',
        nameAr: 'المجتمع',
        path: '/student/community',
        icon: 'fa-users-rectangle',
        matchPrefixes: ['/student/community'],
      },
    ],
  },
  {
    categoryEn: 'Records & Account',
    categoryAr: 'السجلات والحساب',
    items: [
      {
        nameEn: 'Payments',
        nameAr: 'المدفوعات',
        path: '/student/payments',
        icon: 'fa-credit-card',
      },
      {
        nameEn: 'Learning Hub',
        nameAr: 'مركز التعلم',
        path: '/student/learning-hub',
        icon: 'fa-book-open',
        matchPrefixes: ['/student/learning-hub', '/student/media'],
      },
      {
        nameEn: 'Certificate',
        nameAr: 'الشهادات',
        path: '/student/certificate',
        icon: 'fa-award',
        matchPrefixes: ['/student/certificate', '/student/certificates'],
      },
      {
        nameEn: 'Contact Admin',
        nameAr: 'التواصل مع الإدارة',
        path: '/student/contact-admin',
        icon: 'fa-headset',
        matchPrefixes: ['/student/contact-admin', '/student/contact'],
      },
      {
        nameEn: 'Contact My Instructor',
        nameAr: 'التواصل مع المحاضر',
        path: '/student/contact-instructor',
        icon: 'fa-chalkboard-user',
        matchPrefixes: ['/student/contact-instructor'],
      },
      {
        nameEn: 'Notifications',
        nameAr: 'الإشعارات',
        path: '/student/notifications',
        icon: 'fa-bell',
        hasBadge: true,
      },
      {
        nameEn: 'My Profile',
        nameAr: 'ملفي الشخصي',
        path: '/student/profile',
        icon: 'fa-circle-user',
      },
    ],
  },
];

export default function StudentSidebar({
  isCollapsed = false,
  setIsCollapsed,
  isMobileOpen = false,
  setIsMobileOpen,
  unreadCount = 0,
  user,
  onLogout,
}) {
  const { tx, isAr, fmtNumber } = useI18n();
  const location = useLocation();

  const isItemActive = (item, defaultActive) => {
    if (defaultActive) return true;
    if (item.matchPrefixes && Array.isArray(item.matchPrefixes)) {
      return item.matchPrefixes.some((prefix) => location.pathname.startsWith(prefix));
    }
    return location.pathname === item.path;
  };

  const handleNavClick = () => {
    // Close mobile drawer when a link is clicked
    if (isMobileOpen && setIsMobileOpen) {
      setIsMobileOpen(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'S';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('');
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="sidebar-backdrop d-lg-none"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent Sidebar */}
      <aside
        className={`student-sidebar ${isCollapsed ? 'collapsed' : ''} ${
          isMobileOpen ? 'mobile-open' : ''
        }`}
        aria-label={tx('Student Portal Navigation', 'تنقل بوابة الطالب')}
      >
        {/* Brand Header */}
        <a href="/" className="sidebar-brand" onClick={handleNavClick} title={tx('Space Agency Home', 'الصفحة الرئيسية لوكالة الفضاء')}>
          <div className="sidebar-brand-text">
            <img
              src="/egsa-logo.png"
              alt={tx('Egyptian Space Agency Academy Logo', 'شعار أكاديمية وكالة الفضاء المصرية')}
              className="sidebar-brand-logo me-2"
              style={{ width: 34, height: 34, objectFit: 'contain' }}
            />
            {!isCollapsed && <span className="fw-bold">{tx('EGSA Academy', 'أكاديمية وكالة الفضاء')}</span>}
          </div>
          {isMobileOpen && (
            <button
              className="btn btn-sm btn-link text-muted d-lg-none p-0"
              onClick={(e) => {
                e.preventDefault();
                setIsMobileOpen(false);
              }}
              aria-label={tx('Close menu', 'إغلاق القائمة')}
            >
              <i className="fa-solid fa-xmark fa-lg"></i>
            </button>
          )}
        </a>

        {/* Student Identity Card */}
        <div className="sidebar-user">
          <div className="sidebar-user-avatar" title={user?.fullName || tx('Student', 'طالب')}>
            {getInitials(user?.fullName)}
          </div>
          {!isCollapsed && (
            <div className="sidebar-user-info">
              <div className="sidebar-user-name" title={user?.fullName}>
                {user?.fullName || tx('Academy Student', 'طالب الأكاديمية')}
              </div>
              <div className="sidebar-user-role">{tx('Space Academy Student', 'طالب أكاديمية الفضاء')}</div>
            </div>
          )}
        </div>

        {/* Navigation list */}
        <div className="sidebar-nav-container">
          {SIDEBAR_SECTIONS.map((section, sIdx) => (
            <div key={section.categoryEn} className="sidebar-nav-group">
              {!isCollapsed ? (
                <div className="sidebar-section-title">{tx(section.categoryEn, section.categoryAr)}</div>
              ) : (
                sIdx > 0 && <div className="sidebar-section-divider" />
              )}
              <ul className="sidebar-menu">
                {section.items.map((item) => {
                  const label = tx(item.nameEn, item.nameAr);
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        onClick={handleNavClick}
                        className={({ isActive }) =>
                          `sidebar-link ${isItemActive(item, isActive) ? 'active' : ''}`
                        }
                        title={isCollapsed ? label : undefined}
                      >
                        <span className="sidebar-link-icon">
                          <i className={`fa-solid ${item.icon}`}></i>
                        </span>
                        <span className="sidebar-link-text">{label}</span>
                        {item.hasBadge && unreadCount > 0 && (
                          <span className="sidebar-badge">{unreadCount > 99 ? '99+' : fmtNumber(unreadCount)}</span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Sidebar Footer with Collapse & Logout */}
        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-collapse-btn d-none d-lg-flex"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? tx('Expand Sidebar', 'توسيع القائمة الجانبية') : tx('Collapse Sidebar', 'طي القائمة الجانبية')}
            aria-label={isCollapsed ? tx('Expand Sidebar', 'توسيع القائمة الجانبية') : tx('Collapse Sidebar', 'طي القائمة الجانبية')}
          >
            <i
              className={`fa-solid ${
                isAr
                  ? isCollapsed
                    ? 'fa-angles-left'
                    : 'fa-angles-right'
                  : isCollapsed
                  ? 'fa-angles-right'
                  : 'fa-angles-left'
              } me-1`}
            ></i>
            {!isCollapsed && <span>{tx('Collapse Sidebar', 'طي القائمة الجانبية')}</span>}
          </button>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={() => {
              if (onLogout) onLogout();
            }}
            title={tx('Log out of EGSA Portal', 'تسجيل الخروج من بوابة الأكاديمية')}
          >
            <span className="sidebar-link-icon text-danger-egsa">
              <i className="fa-solid fa-arrow-right-from-bracket"></i>
            </span>
            <span className="sidebar-logout-text">{tx('Logout', 'تسجيل الخروج')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
