import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import adminService from '../../services/api/adminService';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './AdminGatewayPage.module.css';

const DIVISION_META = {
  PRE_UNIVERSITY: {
    icon: 'fa-school',
    path: '/admin/PRE_UNIVERSITY',
    nameAr: 'إدارة مرحلة ما قبل الجامعة',
    badge: 'K-12 & Pre-College',
    badgeAr: 'مرحلة ما قبل الجامعة (K-12)',
    description: 'Pre-college student admissions, secondary education programs, and foundational training delivery.',
    descriptionAr: 'قبول طلاب المدارس وبرامج التعليم الثانوي وتقديم المسارات التأسيسية.',
    accentClass: styles.preUniAccent,
    btnId: 'btn-enter-pre-university',
  },
  UNIVERSITY: {
    icon: 'fa-graduation-cap',
    path: '/admin/UNIVERSITY',
    nameAr: 'إدارة المرحلة الجامعية',
    badge: 'Undergraduate & Professional',
    badgeAr: 'المرحلة الجامعية والمهنية',
    description: 'Undergraduate engineering cohorts, university partnerships, and advanced space systems curricula.',
    descriptionAr: 'الدفعات الهندسية الجامعية، الشراكات الأكاديمية، ومناهج أنظمة الفضاء المتقدمة.',
    accentClass: styles.uniAccent,
    btnId: 'btn-enter-university',
  },
};

/**
 * Super Admin Administration Gateway (/admin)
 * Displays database-derived operational metrics for each academy division
 */
export default function AdminGatewayPage() {
  const { tx, isAr, fmtNumber } = useI18n();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminService.getGatewayOverview();
      setData(result);
    } catch (err) {
      setError(err.message || tx('Failed to load administration gateway', 'تعذر تحميل بوابة الإدارة المركزية'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState message={tx('Loading administration gateway...', 'جارٍ تحميل بوابة الإدارة...')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className={styles.container}>
      {/* Official Academy Header */}
      <header className={styles.heroBanner}>
        <div className={styles.heroLeft}>
          <img
            src="/egsa-logo.png"
            alt={tx('Egyptian Space Agency Academy Official Emblem', 'الشعار الرسمي لأكاديمية الفضاء المصرية')}
            className={styles.heroLogo}
          />
          <div>
            <div className={styles.agencyBadge}>{tx('Egyptian Space Agency Academy', 'أكاديمية الفضاء المصرية')}</div>
            <h1 className={styles.heroTitle}>{tx('Administration Gateway', 'بوابة الإدارة المركزية')}</h1>
            <p className={styles.heroSubtitle}>
              {tx('Select an institutional division workspace to inspect training delivery, students, and curricula.', 'اختر قسم الإدارة المختص لمتابعة البرامج التدريبية والطلاب والمناهج.')}
            </p>
          </div>
        </div>
        <div className={styles.heroActions}>
          <button
            type="button"
            id="btn-gateway-communities"
            className="btn btn-outline-primary btn-sm me-2"
            onClick={() => navigate('/admin/communities')}
            title={tx('Monitor cohort communities, membership, and moderation queues', 'متابعة مجتمعات الدفعات والأعضاء والإشراف')}
          >
            <i className="fa-solid fa-users-rectangle me-1.5" aria-hidden="true"></i>
            {tx('Cohort Communities', 'مجتمعات الدفعات')}
          </button>
          <button
            type="button"
            id="btn-gateway-manage-admins"
            className="btn btn-outline-primary btn-sm"
            onClick={() => navigate('/admin/administrators')}
            title={tx('Configure platform administrators, roles, and granular permissions', 'إدارة مسؤولي المنصة والأدوار والصلاحيات')}
          >
            <i className="fa-solid fa-user-shield me-1.5" aria-hidden="true"></i>
            {tx('Manage Administrators', 'مسؤولو المنصة')}
          </button>
        </div>
      </header>

      {/* Two Primary Division Workspace Panels */}
      <div className={styles.grid}>
        {data.divisions.map((division) => {
          const meta = DIVISION_META[division.key] || {
            icon: 'fa-building-columns',
            path: `/admin/${division.key}`,
            nameAr: division.name,
            badge: tx('Division', 'قسم'),
            badgeAr: 'قسم',
            description: `Administrative operations and training delivery for ${division.name.toLowerCase()}.`,
            descriptionAr: `العمليات الإدارية وتقديم التدريب لقسم ${division.name}.`,
            accentClass: '',
            btnId: `btn-enter-${division.key.toLowerCase().replace(/_/g, '-')}`,
          };
          const divName = isAr ? (meta.nameAr || division.name) : division.name;

          return (
            <div className={`${styles.panel} ${meta.accentClass}`} key={division.key}>
              <div className={styles.panelHeader}>
                <div className={styles.iconWrap} aria-hidden="true">
                  <i className={`fa-solid ${meta.icon}`}></i>
                </div>
                <div className={styles.titleArea}>
                  <div className={styles.titleRow}>
                    <h2 className={styles.divisionTitle}>{divName}</h2>
                    <span className={styles.educationBadge}>{isAr ? meta.badgeAr : meta.badge}</span>
                  </div>
                  <p className={styles.divisionDesc}>{isAr ? meta.descriptionAr : meta.description}</p>
                </div>
              </div>

              {/* High-Contrast Live Statistics */}
              <div className={styles.metricsRow}>
                <div className={styles.metricItem}>
                  <span className={styles.metricLabel}>{tx('Students', 'المتدربون')}</span>
                  <span className={styles.metricValue}>{fmtNumber(division.studentCount ?? 0)}</span>
                </div>
                <div className={styles.metricItem}>
                  <span className={styles.metricLabel}>{tx('Active Programs', 'البرامج النشطة')}</span>
                  <span className={styles.metricValue}>{fmtNumber(division.activePrograms ?? 0)}</span>
                </div>
                <div className={styles.metricItem}>
                  <span className={styles.metricLabel}>{tx('Pending Applications', 'طلبات قيد المراجعة')}</span>
                  <span className={styles.metricValue}>{fmtNumber(division.pendingApplications ?? 0)}</span>
                </div>
                <div className={styles.metricItem}>
                  <span className={styles.metricLabel}>{tx('Active Cohorts', 'الدفعات النشطة')}</span>
                  <span className={styles.metricValue}>{fmtNumber(division.activeCohorts ?? 0)}</span>
                </div>
              </div>

              {/* Panel Action Button */}
              <div className={styles.panelFooter}>
                <button
                  type="button"
                  id={meta.btnId}
                  className={styles.entryButton}
                  onClick={() => navigate(meta.path)}
                  aria-label={`${tx('Enter', 'دخول')} ${divName}`}
                >
                  <span>{isAr ? `الدخول إلى ${divName}` : `Enter ${division.name} Workspace`}</span>
                  <i className={`fa-solid ${isAr ? 'fa-arrow-left' : 'fa-arrow-right'}`} aria-hidden="true"></i>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
