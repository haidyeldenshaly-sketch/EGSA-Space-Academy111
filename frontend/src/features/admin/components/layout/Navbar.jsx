import { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import NotificationBell from './NotificationBell';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import LanguageSwitcher from '../../../../shared/i18n/LanguageSwitcher.jsx';
import styles from './Navbar.module.css';

const ROUTE_KEY_MAP = {
  programs: 'programs',
  cohorts: 'cohorts',
  sessions: 'sessions',
  assessments: 'assessments',
  applications: 'applications',
  students: 'students',
  communities: 'communities',
  'gate-access': 'gateAccess',
  instructors: 'instructors',
  payments: 'payments',
  certificates: 'certificates',
  feedback: 'feedback',
  messages: 'messages',
  notifications: 'notifications',
  reports: 'reports',
  'audit-logs': 'auditLogs',
  'website-content': 'websiteContent',
  administrators: 'administrators',
};

const FALLBACK_TITLES = {
  programs: 'Programs & Courses',
  cohorts: 'Cohorts & Delivery',
  sessions: 'Live Session Monitoring',
  assessments: 'Assessments & Exams',
  applications: 'Student Applications',
  students: 'Students Directory',
  communities: 'Cohort Communities',
  gateAccess: 'Student Gate Access Management',
  instructors: 'Faculty Instructors',
  payments: 'Manual Payment Reviews',
  certificates: 'Issued Certificates',
  feedback: 'Student Feedback',
  messages: 'Support & Messaging',
  notifications: 'Broadcast Notifications',
  reports: 'Reports & Analytics',
  auditLogs: 'Security Audit Logs',
  websiteContent: 'Website Content Management',
  administrators: 'Platform Administrators',
};

/**
 * Egyptian Space Agency Academy — Institutional Admin Header
 */
export default function Navbar({
  onToggleMobileMenu,
  isMobileMenuOpen,
  isSidebarCollapsed,
  onToggleSidebarCollapse,
  workspaceSwitcher,
}) {
  const { user, logout } = useAuth();
  const { t, tx, isAr } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const DIVISION_OPTIONS = useMemo(() => [
    {
      key: 'PRE_UNIVERSITY',
      name: t('adminNav.divisions.PRE_UNIVERSITY', 'Pre-University Administration'),
      shortName: t('adminNav.divisions.PRE_UNIVERSITY_SHORT', 'Pre-University'),
      icon: 'fa-school',
      desc: t('adminNav.divisions.PRE_UNIVERSITY_DESC', 'K-12 students & youth space tracks'),
    },
    {
      key: 'UNIVERSITY',
      name: t('adminNav.divisions.UNIVERSITY', 'University Administration'),
      shortName: t('adminNav.divisions.UNIVERSITY_SHORT', 'University'),
      icon: 'fa-graduation-cap',
      desc: t('adminNav.divisions.UNIVERSITY_DESC', 'Undergraduate & space engineering tracks'),
    },
  ], [t]);

  // Division Workspace Switcher dropdown state
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const workspaceRef = useRef(null);

  // Profile Menu state
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const profileBtnRef = useRef(null);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (workspaceRef.current && !workspaceRef.current.contains(event.target)) {
        setIsWorkspaceOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setIsProfileOpen(false);
      }
    };
    if (isWorkspaceOpen || isProfileOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isWorkspaceOpen, isProfileOpen]);

  // Handle escape key to close dropdowns
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isWorkspaceOpen) setIsWorkspaceOpen(false);
        if (isProfileOpen) {
          setIsProfileOpen(false);
          if (profileBtnRef.current) profileBtnRef.current.focus();
        }
      }
    };
    if (isWorkspaceOpen || isProfileOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isWorkspaceOpen, isProfileOpen]);

  // Close dropdowns on route changes
  useEffect(() => {
    setIsWorkspaceOpen(false);
    setIsProfileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const currentDivisionMeta = workspaceSwitcher
    ? DIVISION_OPTIONS.find((d) => d.key === workspaceSwitcher.activeDivision) || {
        key: workspaceSwitcher.activeDivision,
        name: `${workspaceSwitcher.activeDivision} Administration`,
        shortName: workspaceSwitcher.activeDivision,
        icon: 'fa-building-columns',
        desc: '',
      }
    : null;

  // Compute breadcrumbs dynamically from current pathname
  const breadcrumbData = useMemo(() => {
    const path = location.pathname;
    const parts = path.split('/').filter(Boolean);

    // E.g. /admin -> parts: ['admin']
    // E.g. /admin/administrators -> parts: ['admin', 'administrators']
    // E.g. /admin/PRE_UNIVERSITY/programs -> parts: ['admin', 'PRE_UNIVERSITY', 'programs']
    const isGateway = path === '/admin';
    const isAdmins = path === '/admin/administrators';
    const divisionPart = parts[1] === 'PRE_UNIVERSITY' || parts[1] === 'UNIVERSITY' ? parts[1] : null;
    const subRoutePart = divisionPart ? parts[2] : (parts[1] !== 'PRE_UNIVERSITY' && parts[1] !== 'UNIVERSITY' ? parts[1] : null);

    let screenTitle = t('adminNav.items.dashboard', 'Division Dashboard');
    if (isGateway) screenTitle = t('adminNav.items.gateway', 'Administration Gateway');
    else if (isAdmins) screenTitle = t('adminNav.items.administrators', 'Platform Administrators');
    else if (subRoutePart && ROUTE_KEY_MAP[subRoutePart]) {
      const k = ROUTE_KEY_MAP[subRoutePart];
      screenTitle = t(`adminNav.items.${k}`, FALLBACK_TITLES[k] || subRoutePart);
    } else if (subRoutePart) {
      screenTitle = subRoutePart.charAt(0).toUpperCase() + subRoutePart.slice(1);
    }

    return {
      isGateway,
      divisionPart,
      screenTitle,
    };
  }, [location.pathname, t]);

  return (
    <header className={styles.navHeader}>
      <nav className={styles.nav} aria-label={tx('Administration Header', 'ترويسة الإدارة')}>
        {/* Left Area: Toggles & Operational Breadcrumbs */}
        <div className={styles.left}>
          {/* Mobile Navigation Drawer Toggle */}
          {user && onToggleMobileMenu && (
            <button
              type="button"
              className={styles.mobileToggle}
              onClick={onToggleMobileMenu}
              title={isMobileMenuOpen ? tx('Close navigation drawer', 'إغلاق القائمة') : tx('Open navigation drawer', 'فتح القائمة')}
              aria-label={isMobileMenuOpen ? tx('Close navigation drawer', 'إغلاق القائمة') : tx('Open navigation drawer', 'فتح القائمة')}
              aria-expanded={isMobileMenuOpen}
            >
              <i className={`fa-solid ${isMobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`} aria-hidden="true" />
            </button>
          )}

          {/* Desktop Compact Sidebar Rail Toggle */}
          {user && onToggleSidebarCollapse && (
            <button
              type="button"
              className={styles.desktopToggle}
              onClick={onToggleSidebarCollapse}
              title={isSidebarCollapsed ? `${t('adminNav.expand', 'Expand Sidebar')} (Ctrl+B)` : `${t('adminNav.collapse', 'Collapse Sidebar')} (Ctrl+B)`}
              aria-label={isSidebarCollapsed ? t('adminNav.expand', 'Expand Sidebar') : t('adminNav.collapse', 'Collapse Sidebar')}
            >
              <i
                className={`fa-solid ${isSidebarCollapsed ? (isAr ? 'fa-angles-left' : 'fa-angles-right') : 'fa-bars-staggered'}`}
                aria-hidden="true"
              />
            </button>
          )}

          {/* Operational Breadcrumbs Hierarchy */}
          <div className={styles.breadcrumbs} aria-label={tx('Breadcrumb', 'مسار التنقل')}>
            <Link
              to={workspaceSwitcher?.isSuperAdmin ? '/admin' : `/admin/${workspaceSwitcher?.activeDivision || ''}`}
              className={styles.crumbLink}
              title={tx('EGSA Academy Governance', 'إدارة أكاديمية الفضاء المصرية')}
            >
              <i className="fa-solid fa-server me-1 text-muted" aria-hidden="true" />
              <span>{tx('Academy', 'الأكاديمية')}</span>
            </Link>

            {breadcrumbData.divisionPart && (
              <>
                <i className={`fa-solid ${isAr ? 'fa-chevron-left' : 'fa-chevron-right'} ${styles.crumbSeparator}`} aria-hidden="true" />
                <span
                  className={`${styles.crumbBadge} ${
                    breadcrumbData.divisionPart === 'PRE_UNIVERSITY'
                      ? styles.crumbBadgePreUni
                      : styles.crumbBadgeUni
                  }`}
                >
                  <i
                    className={`fa-solid ${
                      breadcrumbData.divisionPart === 'PRE_UNIVERSITY' ? 'fa-school' : 'fa-graduation-cap'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {breadcrumbData.divisionPart === 'PRE_UNIVERSITY'
                      ? t('adminNav.divisions.PRE_UNIVERSITY_SHORT', 'Pre-University')
                      : t('adminNav.divisions.UNIVERSITY_SHORT', 'University')}
                  </span>
                </span>
              </>
            )}

            <i className={`fa-solid ${isAr ? 'fa-chevron-left' : 'fa-chevron-right'} ${styles.crumbSeparator}`} aria-hidden="true" />
            <span className={styles.crumbCurrent} aria-current="page">
              {breadcrumbData.screenTitle}
            </span>
          </div>
        </div>

        {/* Right Area: Workspace Switcher, Language, Notifications, Profile Menu */}
        {user && (
          <div className={styles.right}>
            {/* Division Workspace Switcher (Admin exclusive) */}
            {workspaceSwitcher && (
              <div className={styles.workspaceIndicatorWrap} ref={workspaceRef}>
                {workspaceSwitcher.isGateway ? (
                  <>
                    <span className={styles.workspaceLabel}>{tx('Platform Mode', 'وضع المنصة')}</span>
                    <div
                      className={styles.workspaceStaticGateway}
                      title={tx('Administration Gateway: Super Admin Platform Mode', 'بوابة الإدارة: وضع المشرف العام')}
                    >
                      <i className="fa-solid fa-server text-info" aria-hidden="true" />
                      <span className={styles.workspaceName}>{t('adminNav.items.gateway', 'Administration Gateway')}</span>
                    </div>
                  </>
                ) : currentDivisionMeta ? (
                  <>
                    <span className={styles.workspaceLabel}>{t('adminNav.activeWorkspace', 'Active Workspace')}</span>
                    {workspaceSwitcher.isSuperAdmin ? (
                      <button
                        type="button"
                        id="topbar-division-switcher-btn"
                        className={`${styles.workspaceBtn} ${isWorkspaceOpen ? styles.workspaceBtnActive : ''}`}
                        onClick={() => setIsWorkspaceOpen(!isWorkspaceOpen)}
                        aria-expanded={isWorkspaceOpen}
                        aria-haspopup="true"
                        aria-label={`${t('adminNav.activeWorkspace', 'Current Workspace')}: ${currentDivisionMeta.name}`}
                        title={t('adminNav.switchWorkspace', 'Switch Academy Division Workspace')}
                      >
                        <i className={`fa-solid ${currentDivisionMeta.icon} ${styles.workspaceIcon}`} aria-hidden="true" />
                        <span className={styles.workspaceName}>{currentDivisionMeta.name}</span>
                        <i
                          className={`fa-solid fa-chevron-down ${styles.workspaceChevron} ${
                            isWorkspaceOpen ? styles.workspaceChevronOpen : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <div
                        className={styles.workspaceStatic}
                        title={currentDivisionMeta.name}
                        aria-label={currentDivisionMeta.name}
                      >
                        <i className={`fa-solid ${currentDivisionMeta.icon} ${styles.workspaceIcon}`} aria-hidden="true" />
                        <span className={styles.workspaceName}>{currentDivisionMeta.name}</span>
                      </div>
                    )}

                    {/* Division Switcher Dropdown (Super Admin) */}
                    {workspaceSwitcher.isSuperAdmin && isWorkspaceOpen && (
                      <div
                        className={styles.workspaceDropdown}
                        role="menu"
                        aria-label={t('adminNav.switchWorkspace', 'Select Academy Division')}
                      >
                        <div className={styles.dropdownHeader}>{t('adminNav.switchWorkspace', 'Switch Division Workspace')}</div>
                        {DIVISION_OPTIONS.map((div) => {
                          const isActive = workspaceSwitcher.activeDivision === div.key;
                          return (
                            <button
                              key={div.key}
                              type="button"
                              role="menuitem"
                              id={`btn-topbar-select-${div.key.toLowerCase().replace(/_/g, '-')}`}
                              className={`${styles.dropdownOption} ${isActive ? styles.dropdownOptionActive : ''}`}
                              onClick={() => {
                                workspaceSwitcher.onSelectDivision(div.key);
                                setIsWorkspaceOpen(false);
                              }}
                            >
                              <div className={styles.optionHeader}>
                                <i className={`fa-solid ${div.icon} ${styles.optionIcon} me-2`} aria-hidden="true" />
                                <span className={styles.optionTitle}>{div.name}</span>
                                {isActive && (
                                  <i className="fa-solid fa-check ms-auto text-info" aria-hidden="true" />
                                )}
                              </div>
                              <div className={styles.optionDesc}>{div.desc}</div>
                            </button>
                          );
                        })}

                        <div className={styles.dropdownDivider} aria-hidden="true" />

                        <button
                          type="button"
                          role="menuitem"
                          className={styles.dropdownOptionGateway}
                          onClick={() => {
                            setIsWorkspaceOpen(false);
                            if (workspaceSwitcher.onExitToGateway) {
                              workspaceSwitcher.onExitToGateway();
                            } else {
                              navigate('/admin');
                            }
                          }}
                        >
                          <div className={styles.optionHeader}>
                            <i className="fa-solid fa-server me-2" aria-hidden="true" />
                            <span className={styles.optionTitle}>{t('adminNav.items.gateway', 'Administration Gateway')}</span>
                          </div>
                          <div className={styles.optionDesc}>{t('adminNav.exitToGateway', 'Exit workspace to division selection')}</div>
                        </button>
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            )}

            {/* Bilingual Language Switcher */}
            <LanguageSwitcher variant="light" compact />

            {/* Notification Center */}
            <div className={styles.bellWrap}>
              <NotificationBell />
            </div>

            {/* Administrator Profile Account Menu */}
            <div className={styles.profileMenuWrap} ref={profileMenuRef}>
              <button
                ref={profileBtnRef}
                type="button"
                className={`${styles.profileBtn} ${isProfileOpen ? styles.profileBtnActive : ''}`}
                onClick={() => setIsProfileOpen((prev) => !prev)}
                aria-label={tx('User account menu', 'قائمة حساب المسؤول')}
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                id="btn-user-profile-menu"
                title={`${user.fullName} (${user.role.replace(/_/g, ' ')})`}
              >
                <div className={styles.profileAvatarIcon}>
                  {user.fullName ? user.fullName.charAt(0).toUpperCase() : <i className="fa-solid fa-user" />}
                </div>
                <span className={styles.profileLabelName}>{user.fullName || t('adminNav.administrator', 'Admin')}</span>
                <i
                  className={`fa-solid fa-chevron-down ${styles.profileChevron} ${
                    isProfileOpen ? styles.chevronRotated : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isProfileOpen && (
                <div
                  className={styles.profileDropdown}
                  role="menu"
                  aria-label={tx('User Account Menu', 'قائمة حساب المسؤول')}
                  id="dropdown-user-profile"
                >
                  <div className={styles.profileMenuHeader}>
                    <div className={styles.profileMenuName}>{user.fullName}</div>
                    <div className={styles.profileMenuRole}>
                      {t('adminNav.rolePrefix', 'Role')}: <span className={styles.profileRoleBadge}>{user.role.replace(/_/g, ' ')}</span>
                    </div>
                    {user.email && (
                      <div className={styles.profileMenuEmail}>{user.email}</div>
                    )}
                  </div>

                  <div className={styles.dropdownDivider} aria-hidden="true" />

                  <button
                    type="button"
                    role="menuitem"
                    className={styles.profileLogoutItem}
                    onClick={() => {
                      setIsProfileOpen(false);
                      handleLogout();
                    }}
                    id="btn-profile-logout"
                  >
                    <i className="fa-solid fa-right-from-bracket me-2" aria-hidden="true" />
                    <span>{t('adminNav.logout', 'Log out')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
