import { Link, useParams } from 'react-router-dom';
import { DIVISION_LABELS } from '../../constants/divisions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './PageHeader.module.css';

export default function PageHeader({ title, subtitle, actions, breadcrumbs, division: propDivision }) {
  const params = useParams();
  const { t, tx, isAr } = useI18n();

  // Determine division context from prop or URL
  const currentDivision = propDivision || params.division;

  const divLabel =
    currentDivision === 'PRE_UNIVERSITY'
      ? t('adminNav.divisions.PRE_UNIVERSITY', 'Pre-University Administration')
      : currentDivision === 'UNIVERSITY'
      ? t('adminNav.divisions.UNIVERSITY', 'University Administration')
      : DIVISION_LABELS[currentDivision] || currentDivision;

  // Auto-generate breadcrumbs if not explicitly provided and we are in a division context
  const effectiveBreadcrumbs =
    breadcrumbs !== undefined
      ? breadcrumbs
      : currentDivision
      ? [
          { label: tx('Academy', 'الأكاديمية'), to: '/admin' },
          { label: divLabel, to: `/admin/${currentDivision}` },
          { label: title },
        ]
      : null;

  return (
    <div className={styles.header}>
      <div className={styles.titleArea}>
        {effectiveBreadcrumbs && effectiveBreadcrumbs.length > 0 && (
          <nav className={styles.breadcrumb} aria-label={tx('Breadcrumb', 'مسار التنقل')}>
            {effectiveBreadcrumbs.map((crumb, idx) => {
              const isLast = idx === effectiveBreadcrumbs.length - 1;
              return (
                <span key={idx} className={styles.crumbItem}>
                  {idx > 0 && (
                    <i className={`fa-solid ${isAr ? 'fa-chevron-left' : 'fa-chevron-right'} ${styles.crumbSeparator}`} aria-hidden="true"></i>
                  )}
                  {crumb.to && !isLast ? (
                    <Link to={crumb.to} className={styles.crumbLink}>
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={styles.crumbCurrent} aria-current={isLast ? 'page' : undefined}>
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
        )}

        <div className={styles.titleRow}>
          {currentDivision && (
            <span
              className={`${styles.divisionBadge} ${
                currentDivision === 'PRE_UNIVERSITY' ? styles.badgePreUni : styles.badgeUni
              }`}
            >
              <i
                className={`fa-solid ${
                  currentDivision === 'PRE_UNIVERSITY' ? 'fa-school' : 'fa-graduation-cap'
                } me-1`}
                aria-hidden="true"
              ></i>
              {currentDivision === 'PRE_UNIVERSITY'
                ? t('adminNav.divisions.PRE_UNIVERSITY_SHORT', 'PRE-UNIVERSITY')
                : t('adminNav.divisions.UNIVERSITY_SHORT', 'UNIVERSITY')}
            </span>
          )}
          <h1 className={styles.title}>{title}</h1>
        </div>

        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </div>

      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
