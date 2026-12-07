import { useState, useEffect, useId } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { ROLES } from '../../constants/roles';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './Sidebar.module.css';

/**
 * Egyptian Space Agency Academy — Institutional Admin Sidebar
 */
export default function Sidebar({
  items,
  sections,
  label,
  activeDivision,
  isMobileOpen,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
  onBackToGateway,
  isSuperAdmin = false,
  user,
}) {
  const location = useLocation();
  const idPrefix = useId();
  const { t, tx, isAr } = useI18n();

  // Track open/collapsed state for collapsible sections
  const [openSections, setOpenSections] = useState(() => {
    if (!sections) return {};
    const initial = {};
    sections.forEach((sec) => {
      initial[sec.key || sec.title] = sec.defaultOpen !== false;
    });
    return initial;
  });

  // Handle escape key to close mobile drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isMobileOpen && onCloseMobile) {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  // Prevent background body scrolling when mobile drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isMobileOpen]);

  // Automatically expand the relevant parent group when navigating to a nested route
  useEffect(() => {
    if (!sections || sections.length === 0) return;

    sections.forEach((section) => {
      if (!section.items || section.items.length === 0) return;

      const hasActiveChild = section.items.some((item) => {
        if (item.end) {
          return location.pathname === item.to;
        }
        return location.pathname === item.to || location.pathname.startsWith(item.to + '/');
      });

      if (hasActiveChild) {
        const sKey = section.key || section.title;
        setOpenSections((prev) => ({
          ...prev,
          [sKey]: true,
        }));
      }
    });
  }, [location.pathname, sections]);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleLinkClick = () => {
    // Automatically close mobile drawer when user navigates
    if (isMobileOpen && onCloseMobile) {
      onCloseMobile();
    }
  };

  // Division badge configuration
  const divisionTag = activeDivision === 'PRE_UNIVERSITY'
    ? { label: t('adminNav.divisions.PRE_UNIVERSITY_SHORT', 'Pre-University'), class: styles.badgePreUni, icon: 'fa-school' }
    : activeDivision === 'UNIVERSITY'
    ? { label: t('adminNav.divisions.UNIVERSITY_SHORT', 'University'), class: styles.badgeUni, icon: 'fa-graduation-cap' }
    : isSuperAdmin
    ? { label: t('adminNav.divisions.SUPER_ADMIN', 'Super Admin'), class: styles.badgeSuperAdmin, icon: 'fa-shield-halved' }
    : null;

  return (
    <>
      {/* Mobile Drawer Backdrop Overlay */}
      {isMobileOpen && (
        <div
          className={styles.mobileBackdrop}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${styles.sidebar} ${isCollapsed ? styles.sidebarRail : ''} ${
          isMobileOpen ? styles.sidebarMobileOpen : ''
        }`}
        aria-label={tx('Admin Navigation Sidebar', 'قائمة التنقل للإدارة')}
      >
        {/* 1. Brand Header (Fixed at top) */}
        <div className={styles.brandHeader}>
          <Link
            to={isSuperAdmin ? '/admin' : `/admin/${activeDivision || ''}`}
            className={styles.brandLink}
            onClick={handleLinkClick}
            title={t('brand.academy', 'Egyptian Space Agency Academy')}
          >
            <img
              src="/egsa-logo.png"
              alt="EGSA Logo"
              className={styles.brandLogoImg}
            />
            {!isCollapsed && (
              <div className={styles.brandMeta}>
                <span className={styles.brandTitle}>{tx('EGSA ACADEMY', 'أكاديمية الفضاء')}</span>
                <span className={styles.brandAgency}>{tx('EGYPTIAN SPACE AGENCY', 'وكالة الفضاء المصرية')}</span>
              </div>
            )}
          </Link>

          {/* Mobile Drawer Close Button */}
          {isMobileOpen && (
            <button
              type="button"
              className={styles.mobileCloseBtn}
              onClick={onCloseMobile}
              title={tx('Close Navigation', 'إغلاق القائمة')}
              aria-label={tx('Close Navigation Menu', 'إغلاق القائمة')}
            >
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Workspace Tag Sub-bar */}
        {!isCollapsed && divisionTag && (
          <div className={styles.workspaceTagBar}>
            <span className={`${styles.workspaceBadge} ${divisionTag.class}`}>
              <i className={`fa-solid ${divisionTag.icon}`} aria-hidden="true" />
              <span>{divisionTag.label}</span>
            </span>
            <span className="text-white-50 small" style={{ fontSize: '0.62rem' }}>
              {t('adminNav.workspace', 'WORKSPACE')}
            </span>
          </div>
        )}

        {/* Top Action (Super Admin Gateway return button) */}
        {isSuperAdmin && onBackToGateway && (
          <div className={styles.topActionWrap}>
            <button
              type="button"
              className={styles.gatewayReturnBtn}
              onClick={() => {
                handleLinkClick();
                onBackToGateway();
              }}
              title={t('adminNav.items.gateway', 'Return to Administration Gateway')}
              aria-label={t('adminNav.items.gateway', 'Back to Administration Gateway')}
            >
              <i className="fa-solid fa-server me-1.5" aria-hidden="true" />
              {!isCollapsed && <span>{t('adminNav.items.gateway', 'Administration Gateway')}</span>}
            </button>
          </div>
        )}

        {/* 2. Scrollable Middle Navigation Region */}
        <div className={styles.sectionsContainer}>
          {sections && sections.length > 0 ? (
            sections.map((section, sIdx) => {
              const sKey = section.key || section.title;
              const isOpen = openSections[sKey] !== false;
              const isCollapsible = section.collapsible !== false && section.items && section.items.length > 0;
              const sectionId = `${idPrefix}-sec-${sIdx}`;

              // Highlight group if any child is active
              const containsActive = section.items?.some((item) => {
                if (item.end) return location.pathname === item.to;
                return location.pathname === item.to || location.pathname.startsWith(item.to + '/');
              });

              return (
                <div key={sKey} className={styles.sectionGroup}>
                  {/* Collapsible Section Header */}
                  {!isCollapsed && isCollapsible ? (
                    <button
                      type="button"
                      id={`btn-${sectionId}`}
                      className={`${styles.sectionHeader} ${containsActive ? styles.sectionHeaderHasActive : ''}`}
                      onClick={() => toggleSection(sKey)}
                      aria-expanded={isOpen}
                      aria-controls={sectionId}
                    >
                      <span className={styles.sectionTitleWrap}>
                        {section.icon && (
                          <i className={`fa-solid ${section.icon} ${styles.headerIcon}`} aria-hidden="true" />
                        )}
                        <span>{section.title}</span>
                      </span>
                      <i
                        className={`fa-solid fa-chevron-down ${styles.chevron} ${
                          isOpen ? styles.chevronOpen : styles.chevronClosed
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ) : !isCollapsed && section.title ? (
                    <div className={styles.sectionHeader}>
                      <span className={styles.sectionTitleWrap}>
                        {section.icon && (
                          <i className={`fa-solid ${section.icon} ${styles.headerIcon}`} aria-hidden="true" />
                        )}
                        <span>{section.title}</span>
                      </span>
                    </div>
                  ) : (
                    <div className={styles.railDivider} title={section.title} />
                  )}

                  {/* Section Links */}
                  {section.items && section.items.length > 0 && (
                    <div
                      id={sectionId}
                      role="region"
                      aria-labelledby={`btn-${sectionId}`}
                      className={`${styles.sectionBody} ${
                        !isOpen && !isCollapsed ? styles.sectionBodyCollapsed : ''
                      }`}
                    >
                      <div className={styles.sectionInner}>
                        {section.items.map((item) => (
                          <NavLink
                            key={`${sKey}-${item.to}`}
                            to={item.to}
                            end={item.end}
                            title={isCollapsed ? item.label : undefined}
                            onClick={handleLinkClick}
                            className={({ isActive }) =>
                              `${styles.link} ${isCollapsible && !isCollapsed ? styles.subLink : ''} ${
                                isActive ? styles.linkActive : ''
                              } ${isCollapsed ? styles.linkRail : ''}`
                            }
                          >
                            <span className={styles.linkIconWrap}>
                              <i className={`fa-solid ${item.icon} ${styles.linkIcon}`} aria-hidden="true" />
                            </span>
                            {!isCollapsed && <span className={styles.linkLabel}>{item.label}</span>}
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            items &&
            items.map((item) => (
              <NavLink
                key={`${item.label}-${item.to}`}
                to={item.to}
                end={item.end}
                onClick={handleLinkClick}
                className={({ isActive }) => `${styles.link} ${isActive ? styles.linkActive : ''}`}
                title={isCollapsed ? item.label : undefined}
              >
                <span className={styles.linkIconWrap}>
                  <i className={`fa-solid ${item.icon} ${styles.linkIcon}`} aria-hidden="true" />
                </span>
                {!isCollapsed && <span className={styles.linkLabel}>{item.label}</span>}
              </NavLink>
            ))
          )}
        </div>

        {/* 3. Bottom Utility Area (Fixed at bottom) */}
        <div className={styles.bottomUtility}>
          {user && !isCollapsed && (
            <div className={styles.userSnippet}>
              <div className={styles.userAvatar}>
                {user.fullName ? user.fullName.charAt(0).toUpperCase() : <i className="fa-solid fa-user-shield" />}
              </div>
              <div className={styles.userInfo}>
                <span className={styles.userName}>{user.fullName || t('adminNav.administrator', 'Administrator')}</span>
                <span className={styles.userRole}>
                  {(user.role || 'ADMIN').replace(/_/g, ' ')}
                </span>
              </div>
            </div>
          )}

          {/* Desktop Rail Expand / Collapse Toggle Button */}
          {onToggleCollapse && (
            <button
              type="button"
              className={styles.collapseToggleBtn}
              onClick={onToggleCollapse}
              title={isCollapsed ? `${t('adminNav.expand', 'Expand Sidebar')} (Ctrl+B)` : `${t('adminNav.collapse', 'Collapse Sidebar')} (Ctrl+B)`}
              aria-label={isCollapsed ? t('adminNav.expand', 'Expand Sidebar') : t('adminNav.collapse', 'Collapse Sidebar')}
            >
              <i
                className={`fa-solid ${
                  isCollapsed
                    ? (isAr ? 'fa-angles-left' : 'fa-angles-right')
                    : (isAr ? 'fa-angles-right' : 'fa-angles-left')
                }`}
                aria-hidden="true"
              />
              {!isCollapsed && <span>{t('adminNav.collapse', 'Collapse Sidebar')}</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
