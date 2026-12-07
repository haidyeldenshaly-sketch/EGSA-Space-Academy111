import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import adminService from '../../services/api/adminService';
import { DIVISION_LABELS } from '../../constants/divisions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './DivisionOverviewPage.module.css';

/**
 * Maps audit actions to distinct visual icons
 */
function getActionIcon(action) {
  if (!action) return 'fa-clock-rotate-left';
  if (action.includes('STUDENT')) return 'fa-user-graduate';
  if (action.includes('PROGRAM')) return 'fa-book-open';
  if (action.includes('COHORT')) return 'fa-people-group';
  if (action.includes('SESSION')) return 'fa-tower-broadcast';
  if (action.includes('ATTENDANCE')) return 'fa-clipboard-user';
  if (action.includes('APPLICATION') || action.includes('READINESS')) return 'fa-file-lines';
  if (action.includes('CERTIFICATE')) return 'fa-certificate';
  if (action.includes('INVOICE') || action.includes('PAYMENT')) return 'fa-receipt';
  if (action.includes('INSTRUCTOR')) return 'fa-chalkboard-user';
  if (action.includes('NOTIFICATION') || action.includes('MESSAGE') || action.includes('REMINDER')) return 'fa-bell';
  if (action.includes('ADMIN')) return 'fa-user-shield';
  return 'fa-shield-halved';
}

/**
 * Formats ISO date into human-readable date & time
 */
function formatSessionDate(dateStr, startTime, lang = 'en') {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  const formattedDate = d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return startTime ? `${formattedDate} · ${startTime}` : formattedDate;
}

/**
 * Human-readable relative time formatting (e.g., '10m ago', '2h ago')
 */
function formatRelativeTime(dateStr, tx, lang = 'en') {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const diffSec = Math.floor((now - d) / 1000);
  if (diffSec < 60) return tx('Just now', 'الآن');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return tx(`${diffMin}m ago`, `منذ ${diffMin} د`);
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return tx(`${diffHours}h ago`, `منذ ${diffHours} س`);
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return tx(`${diffDays}d ago`, `منذ ${diffDays} ي`);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' });
}

export default function DivisionOverviewPage() {
  const { division } = useParams();
  const { tx, lang, isAr, fmtNumber, fmtDateTime } = useI18n();
  const normDivision = (division || '').replace(/-/g, '_').toUpperCase();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const result = await adminService.getDivisionOverview(normDivision);
      setStats(result);
    } catch (err) {
      setError(err.message || tx('Failed to load division overview', 'تعذر تحميل نظرة عامة على القطاع'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [normDivision, tx]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <LoadingState message={tx('Loading division overview...', 'جارٍ تحميل نظرة عامة على القطاع...')} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => load(false)} />;
  }

  const divisionName = normDivision === 'UNIVERSITY'
    ? tx('University', 'القطاع الجامعي')
    : normDivision === 'PRE_UNIVERSITY'
      ? tx('Pre-University', 'قطاع ما قبل الجامعي')
      : (DIVISION_LABELS[normDivision] || normDivision);
  const isUni = normDivision === 'UNIVERSITY';
  const arrowIcon = isAr ? 'fa-arrow-left' : 'fa-arrow-right';
  const upcomingSessions = stats?.upcomingSessions || [];
  const recentActivity = stats?.recentActivity || [];
  const recentApplications = stats?.recentApplications || [];
  const appBreakdown = stats?.applicationBreakdown || {};

  return (
    <div className={styles.dashboardContainer}>
      {/* 1. Page Introduction Header (Open, Spacious Canvas Header) */}
      <header className={styles.pageHeader}>
        <div className={styles.headerInfo}>
          <div className={styles.categoryBreadcrumb}>
            <span className={styles.orgTag}>{tx('Egyptian Space Agency Academy', 'أكاديمية وكالة الفضاء المصرية')}</span>
            <span className={styles.bulletSeparator}>·</span>
            <span className={`${styles.divisionBadge} ${isUni ? styles.badgeUni : styles.badgePreUni}`}>
              <i className={`fa-solid ${isUni ? 'fa-graduation-cap' : 'fa-school'}`} aria-hidden="true"></i>
              {divisionName}
            </span>
            <span className={styles.bulletSeparator}>·</span>
            <span className={styles.liveIndicator}>
              <span className={styles.liveDot}></span>
              {tx('Live Synced', 'متزامن مباشرة')}
            </span>
          </div>

          <h1 className={styles.pageTitle}>{tx(`${divisionName} Command Overview`, `لوحة قيادة ${divisionName}`)}</h1>
          <p className={styles.pageDescription}>
            {tx('Operational oversight of students, active curricula, live sessions, and the admissions pipeline.', 'إشراف تشغيلي على الطلاب والمناهج النشطة والجلسات المباشرة ومسار القبول.')}
          </p>
        </div>

        <div className={styles.headerControls}>
          <button
            type="button"
            className={styles.syncBtn}
            onClick={() => load(true)}
            disabled={refreshing}
            title={tx('Sync latest live database metrics', 'مزامنة أحدث مقاييس قاعدة البيانات المباشرة')}
            aria-label={tx('Refresh Dashboard Data', 'تحديث بيانات لوحة التحكم')}
          >
            <i className={`fa-solid fa-rotate-right ${refreshing ? 'fa-spin' : ''}`} aria-hidden="true"></i>
            <span>{refreshing ? tx('Syncing...', 'جارٍ المزامنة...') : tx('Sync', 'مزامنة')}</span>
          </button>
          <Link
            to={`/admin/${normDivision}/sessions`}
            className="btn btn-outline-primary btn-sm"
            title={tx('View all scheduled and live sessions', 'عرض جميع الجلسات المجدولة والمباشرة')}
          >
            <i className="fa-solid fa-tower-broadcast me-1.5" aria-hidden="true"></i>
            {tx('Live Sessions', 'الجلسات المباشرة')}
          </Link>
          <Link
            to={`/admin/${normDivision}/applications`}
            className="btn btn-primary btn-sm"
            title={tx('Review student applications', 'مراجعة طلبات الالتحاق')}
          >
            <i className="fa-solid fa-file-lines me-1.5" aria-hidden="true"></i>
            {tx('Applications', 'الطلبات')}
          </Link>
        </div>
      </header>

      {/* 2. Primary Operational Pillars (4 High-Hierarchy Metrics with Integrated Context) */}
      <section className={styles.kpiGrid} aria-label={tx('Key Operational Metrics', 'المؤشرات التشغيلية الرئيسية')}>
        {/* Metric 1: Students */}
        <Link to={`/admin/${normDivision}/students`} className={`${styles.kpiCard} ${styles.kpiCardTeal}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Enrolled Trainees', 'المتدربون المسجلون')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconTeal}`}>
              <i className="fa-solid fa-user-graduate" aria-hidden="true"></i>
            </div>
          </div>
          <div className={styles.kpiValue}>{fmtNumber(stats?.studentCount ?? 0)}</div>
          <div className={styles.kpiContext}>
            <i className="fa-solid fa-circle-check text-muted" aria-hidden="true"></i>
            <span>{tx('Active division cadets', 'متدربو القطاع النشطون')}</span>
          </div>
        </Link>

        {/* Metric 2: Curricula */}
        <Link to={`/admin/${normDivision}/programs`} className={`${styles.kpiCard} ${styles.kpiCardGold}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Active Curricula', 'البرامج النشطة')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconGold}`}>
              <i className="fa-solid fa-book-open" aria-hidden="true"></i>
            </div>
          </div>
          <div className={styles.kpiValue}>{fmtNumber(stats?.activePrograms ?? 0)}</div>
          <div className={styles.kpiContext}>
            <i className="fa-solid fa-certificate text-muted" aria-hidden="true"></i>
            <span>{tx(`${stats?.issuedCertificatesCount ?? 0} certificates issued`, `${fmtNumber(stats?.issuedCertificatesCount ?? 0)} شهادة صادرة`)}</span>
          </div>
        </Link>

        {/* Metric 3: Cohorts & Sessions */}
        <Link to={`/admin/${normDivision}/cohorts`} className={`${styles.kpiCard} ${styles.kpiCardBlue}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Active Cohorts', 'المجموعات النشطة')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconBlue}`}>
              <i className="fa-solid fa-people-group" aria-hidden="true"></i>
            </div>
          </div>
          <div className={styles.kpiValue}>{fmtNumber(stats?.activeCohorts ?? 0)}</div>
          <div className={styles.kpiContext}>
            <i className="fa-solid fa-calendar-days text-muted" aria-hidden="true"></i>
            <span>{tx(`${stats?.upcomingSessionsCount ?? 0} upcoming · ${stats?.completedSessionsCount ?? 0} completed`, `${fmtNumber(stats?.upcomingSessionsCount ?? 0)} قادمة · ${fmtNumber(stats?.completedSessionsCount ?? 0)} مكتملة`)}</span>
          </div>
        </Link>

        {/* Metric 4: Admissions Review (Action Priority) */}
        <Link
          to={`/admin/${normDivision}/applications`}
          className={`${styles.kpiCard} ${stats?.pendingApplications > 0 ? styles.kpiCardAlert : styles.kpiCardDefault}`}
        >
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Pending Applications', 'الطلبات المعلقة')}</span>
            <div className={`${styles.kpiIconWrap} ${stats?.pendingApplications > 0 ? styles.iconCoral : styles.iconMuted}`}>
              <i className="fa-solid fa-id-card" aria-hidden="true"></i>
            </div>
          </div>
          <div className={styles.kpiValueRow}>
            <span className={styles.kpiValue}>{fmtNumber(stats?.pendingApplications ?? 0)}</span>
            {stats?.pendingApplications > 0 && (
              <span className={styles.actionChip}>{tx('Action Needed', 'يتطلب إجراء')}</span>
            )}
          </div>
          <div className={styles.kpiContext}>
            <i className="fa-solid fa-file-invoice text-muted" aria-hidden="true"></i>
            <span>{tx(`${stats?.totalApplicationsCount ?? 0} total applications`, `${fmtNumber(stats?.totalApplicationsCount ?? 0)} إجمالي الطلبات`)}</span>
          </div>
        </Link>
      </section>

      {/* 3. Streamlined Admissions Pipeline Funnel */}
      <section className={styles.sectionPanel} aria-labelledby="admissions-pipeline-heading">
        <div className={styles.panelHeader}>
          <div className={styles.panelTitleGroup}>
            <i className={`fa-solid fa-bars-progress ${styles.panelIcon}`} aria-hidden="true"></i>
            <div>
              <h2 id="admissions-pipeline-heading" className={styles.panelTitle}>
                {tx('Admissions Pipeline Status', 'حالة مسار القبول')}
              </h2>
              <span className={styles.panelSubtitle}>
                {tx('Real candidate flow across all admissions review stages', 'تدفق المرشحين الفعلي عبر جميع مراحل مراجعة القبول')}
              </span>
            </div>
          </div>
          <Link
            to={`/admin/${normDivision}/applications`}
            className={styles.headerLink}
            title={tx('Open complete applications manager', 'فتح إدارة الطلبات الكاملة')}
          >
            <span>{tx('Manage Applications', 'إدارة الطلبات')}</span>
            <i className={`fa-solid ${arrowIcon}`} aria-hidden="true"></i>
          </Link>
        </div>

        <div className={styles.pipelineTrack}>
          {/* Stage 1: Submitted */}
          <Link to={`/admin/${normDivision}/applications`} className={styles.pipelineStage}>
            <div className={styles.stageTop}>
              <span className={`${styles.stageDot} ${styles.dotSubmitted}`}></span>
              <span className={styles.stageLabel}>{tx('Submitted', 'مُقدَّم')}</span>
            </div>
            <div className={styles.stageCount}>{fmtNumber(appBreakdown.SUBMITTED ?? 0)}</div>
            <div className={styles.stageNote}>{tx('New entries', 'طلبات جديدة')}</div>
          </Link>

          {/* Stage 2: Manual Review */}
          <Link
            to={`/admin/${normDivision}/applications`}
            className={`${styles.pipelineStage} ${(appBreakdown.MANUAL_REVIEW ?? 0) > 0 ? styles.stageHighlighted : ''}`}
          >
            <div className={styles.stageTop}>
              <span className={`${styles.stageDot} ${styles.dotReview}`}></span>
              <span className={styles.stageLabel}>{tx('Manual Review', 'مراجعة يدوية')}</span>
            </div>
            <div className={styles.stageCount}>{fmtNumber(appBreakdown.MANUAL_REVIEW ?? 0)}</div>
            <div className={styles.stageNote}>{tx('Awaiting decision', 'بانتظار القرار')}</div>
          </Link>

          {/* Stage 3: Payment Pending */}
          <Link
            to={`/admin/${normDivision}/applications`}
            className={`${styles.pipelineStage} ${(appBreakdown.ELIGIBLE_PAYMENT_PENDING ?? 0) > 0 ? styles.stageHighlightedBlue : ''}`}
          >
            <div className={styles.stageTop}>
              <span className={`${styles.stageDot} ${styles.dotPayment}`}></span>
              <span className={styles.stageLabel}>{tx('Payment Pending', 'بانتظار الدفع')}</span>
            </div>
            <div className={styles.stageCount}>{fmtNumber(appBreakdown.ELIGIBLE_PAYMENT_PENDING ?? 0)}</div>
            <div className={styles.stageNote}>{tx('Eligible candidates', 'المرشحون المؤهلون')}</div>
          </Link>

          {/* Stage 4: Confirmed */}
          <Link to={`/admin/${normDivision}/applications`} className={styles.pipelineStage}>
            <div className={styles.stageTop}>
              <span className={`${styles.stageDot} ${styles.dotConfirmed}`}></span>
              <span className={styles.stageLabel}>{tx('Confirmed', 'مؤكّد')}</span>
            </div>
            <div className={styles.stageCount}>{fmtNumber(appBreakdown.CONFIRMED ?? 0)}</div>
            <div className={styles.stageNote}>{tx('Enrolled trainees', 'المتدربون المسجلون')}</div>
          </Link>

          {/* Stage 5: Waitlisted */}
          <Link to={`/admin/${normDivision}/applications`} className={styles.pipelineStage}>
            <div className={styles.stageTop}>
              <span className={`${styles.stageDot} ${styles.dotWaitlist}`}></span>
              <span className={styles.stageLabel}>{tx('Waitlisted', 'قائمة الانتظار')}</span>
            </div>
            <div className={styles.stageCount}>{fmtNumber(appBreakdown.WAITLISTED ?? 0)}</div>
            <div className={styles.stageNote}>{tx('Reserve roster', 'القائمة الاحتياطية')}</div>
          </Link>

          {/* Stage 6: Cancelled */}
          <Link to={`/admin/${normDivision}/applications`} className={styles.pipelineStage}>
            <div className={styles.stageTop}>
              <span className={`${styles.stageDot} ${styles.dotCancelled}`}></span>
              <span className={styles.stageLabel}>{tx('Cancelled', 'ملغى')}</span>
            </div>
            <div className={styles.stageCount}>{fmtNumber(appBreakdown.CANCELLED ?? 0)}</div>
            <div className={styles.stageNote}>{tx('Withdrawn / Closed', 'منسحب / مغلق')}</div>
          </Link>
        </div>
      </section>

      {/* 4. Primary Workstations (Academic Sessions Schedule & Administrative Activity) */}
      <div className={styles.workstationsGrid}>
        {/* Left Column: Academic Delivery Schedule */}
        <section className={styles.sectionPanel} aria-labelledby="upcoming-sessions-heading">
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleGroup}>
              <i className={`fa-solid fa-calendar-days ${styles.panelIcon}`} aria-hidden="true"></i>
              <div>
                <h2 id="upcoming-sessions-heading" className={styles.panelTitle}>
                  {tx('Academic Delivery Schedule', 'جدول تقديم الجلسات الأكاديمية')}
                </h2>
                <span className={styles.panelSubtitle}>
                  {tx('Scheduled and active training sessions', 'الجلسات التدريبية المجدولة والنشطة')}
                </span>
              </div>
            </div>
            <Link
              to={`/admin/${normDivision}/sessions`}
              className={styles.headerLink}
              title={tx('Navigate to Session Monitoring Dashboard', 'الانتقال إلى لوحة متابعة الجلسات')}
            >
              <span>{tx(`View all (${stats?.upcomingSessionsCount ?? upcomingSessions.length})`, `عرض الكل (${fmtNumber(stats?.upcomingSessionsCount ?? upcomingSessions.length)})`)}</span>
              <i className={`fa-solid ${arrowIcon}`} aria-hidden="true"></i>
            </Link>
          </div>

          <div className={styles.panelContent}>
            {upcomingSessions.length > 0 ? (
              <div className={styles.sessionRowsList}>
                {upcomingSessions.map((session) => (
                  <div key={session.sessionId || session._id} className={styles.sessionRow}>
                    <div className={styles.sessionMain}>
                      <div className={styles.sessionHeaderRow}>
                        <span className={styles.sessionBadge}>{tx(`Session ${session.sessionNumber}`, `الجلسة ${session.sessionNumber}`)}</span>
                        <h3 className={styles.sessionTopicTitle}>{session.topic}</h3>
                        <StatusBadge status={session.status} />
                      </div>

                      <div className={styles.sessionMetaStrip}>
                        <span className={styles.sessionMetaItem}>
                          <i className="fa-solid fa-graduation-cap text-muted" aria-hidden="true"></i>
                          <span className={styles.programCohortText}>
                            {session.cohortNumber} · {session.programTitle}
                          </span>
                        </span>
                        <span className={styles.sessionMetaItem}>
                          <i className="fa-solid fa-calendar text-muted" aria-hidden="true"></i>
                          <span>{formatSessionDate(session.date, session.startTime, lang)}</span>
                        </span>
                        <span className={styles.sessionMetaItem}>
                          <i className="fa-solid fa-chalkboard-user text-muted" aria-hidden="true"></i>
                          <span>{session.instructorName || tx('Assigned Instructor', 'المدرب المعيّن')}</span>
                        </span>
                        <span className={styles.sessionMetaItem}>
                          <i
                            className={`fa-solid ${session.deliveryMode === 'ONLINE' ? 'fa-video' : 'fa-location-dot'} text-muted`}
                            aria-hidden="true"
                          ></i>
                          <span>{session.deliveryMode}{session.location ? ` (${session.location})` : ''}</span>
                        </span>
                      </div>
                    </div>

                    <div className={styles.sessionActionCol}>
                      <Link
                        to={`/admin/${normDivision}/sessions`}
                        className={styles.monitorBtn}
                        title={tx(`Monitor live academic session ${session.sessionNumber}`, `متابعة الجلسة الأكاديمية المباشرة ${session.sessionNumber}`)}
                      >
                        <span>{tx('Monitor', 'متابعة')}</span>
                        <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.emptyContainer}>
                <EmptyState
                  icon="fa-calendar-days"
                  title={tx('No sessions scheduled', 'لا توجد جلسات مجدولة')}
                  description={tx('There are no upcoming scheduled sessions in this division. Sessions will appear here once scheduled for active cohorts.', 'لا توجد جلسات مجدولة قادمة في هذا القطاع. ستظهر الجلسات هنا بمجرد جدولتها للمجموعات النشطة.')}
                />
                <Link
                  to={`/admin/${normDivision}/cohorts`}
                  className={styles.emptyActionLink}
                  title={tx('Manage training cohorts', 'إدارة المجموعات التدريبية')}
                >
                  <i className="fa-solid fa-people-group me-1.5" aria-hidden="true"></i>
                  <span>{tx('Manage Cohorts & Scheduling', 'إدارة المجموعات والجدولة')}</span>
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Security Audit & Administrative Activity Timeline */}
        <section className={styles.sectionPanel} aria-labelledby="recent-activity-heading">
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleGroup}>
              <i className={`fa-solid fa-clock-rotate-left ${styles.panelIcon}`} aria-hidden="true"></i>
              <div>
                <h2 id="recent-activity-heading" className={styles.panelTitle}>
                  {tx('Administrative Activity', 'النشاط الإداري')}
                </h2>
                <span className={styles.panelSubtitle}>
                  {tx('Institutional audit trail of security & governance events', 'سجل التدقيق المؤسسي لأحداث الأمان والحوكمة')}
                </span>
              </div>
            </div>
            <Link
              to={`/admin/${normDivision}/audit-logs`}
              className={styles.headerLink}
              title={tx('Navigate to Security Audit Logs', 'الانتقال إلى سجلات التدقيق الأمني')}
            >
              <span>{tx('Full audit log', 'سجل التدقيق الكامل')}</span>
              <i className={`fa-solid ${arrowIcon}`} aria-hidden="true"></i>
            </Link>
          </div>

          <div className={styles.panelContent}>
            {recentActivity.length > 0 ? (
              <div className={styles.activityTimeline}>
                {recentActivity.map((activity, idx) => (
                  <div key={activity._id || idx} className={styles.timelineItem}>
                    <div className={styles.timelineTrackCol}>
                      <div className={styles.timelineIconBubble}>
                        <i className={`fa-solid ${getActionIcon(activity.action)}`}></i>
                      </div>
                      {idx < recentActivity.length - 1 && <div className={styles.timelineLine}></div>}
                    </div>

                    <div className={styles.timelineBody}>
                      <div className={styles.timelineHeader}>
                        <span className={styles.timelineAction}>{activity.actionLabel || activity.action}</span>
                        <span className={styles.timelineTime} title={fmtDateTime(activity.timestamp)}>
                          {formatRelativeTime(activity.timestamp, tx, lang)}
                        </span>
                      </div>

                      <div className={styles.timelineActorRow}>
                        <span className={styles.actorName}>{activity.actor?.fullName || tx('System Administrator', 'مسؤول النظام')}</span>
                        {activity.actor?.role && (
                          <span className={styles.actorRoleTag}>{activity.actor.role.replace(/_/g, ' ')}</span>
                        )}
                      </div>

                      {activity.reason && (
                        <div className={styles.timelineReason} title={activity.reason}>
                          {activity.reason}
                        </div>
                      )}

                      {activity.link && (
                        <div className={styles.timelineLinkWrap}>
                          <Link to={activity.link} className={styles.timelineLink}>
                            <span>{tx('Inspect Entity', 'فحص الكيان')}</span>
                            <i className={`fa-solid ${arrowIcon}`} aria-hidden="true"></i>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.emptyContainer}>
                <EmptyState
                  icon="fa-clock-rotate-left"
                  title={tx('No recent activity logged', 'لم يتم تسجيل نشاط حديث')}
                  description={tx('Administrative actions and security events will automatically appear here as operations are performed.', 'ستظهر الإجراءات الإدارية والأحداث الأمنية هنا تلقائياً عند تنفيذ العمليات.')}
                />
                <Link
                  to={`/admin/${normDivision}/audit-logs`}
                  className={styles.emptyActionLink}
                  title={tx('Inspect audit log repository', 'فحص مستودع سجلات التدقيق')}
                >
                  <i className="fa-solid fa-shield-halved me-1.5" aria-hidden="true"></i>
                  <span>{tx('Inspect Security Audit Logs', 'فحص سجلات التدقيق الأمني')}</span>
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 5. Recent Applications Queue Table */}
      <section className={styles.sectionPanel} aria-labelledby="recent-applications-heading">
        <div className={styles.panelHeader}>
          <div className={styles.panelTitleGroup}>
            <i className={`fa-solid fa-user-plus ${styles.panelIcon}`} aria-hidden="true"></i>
            <div>
              <h2 id="recent-applications-heading" className={styles.panelTitle}>
                {tx('Recent Applications Queue', 'قائمة أحدث طلبات الالتحاق')}
              </h2>
              <span className={styles.panelSubtitle}>
                {tx(`Latest applicants seeking admission into ${divisionName} curricula`, `أحدث المتقدمين للالتحاق ببرامج ${divisionName}`)}
              </span>
            </div>
          </div>
          <Link
            to={`/admin/${normDivision}/applications`}
            className={styles.headerLink}
            title={tx('Review all student applications', 'مراجعة جميع طلبات الطلاب')}
          >
            <span>{tx('All Applications', 'جميع الطلبات')}</span>
            <i className={`fa-solid ${arrowIcon}`} aria-hidden="true"></i>
          </Link>
        </div>

        <div className={styles.tableWrap}>
          {recentApplications.length > 0 ? (
            <table className={styles.rosterTable}>
              <thead>
                <tr>
                  <th scope="col">{tx('Applicant', 'المتقدم')}</th>
                  <th scope="col">{tx('Program Track', 'المسار التدريبي')}</th>
                  <th scope="col">{tx('Status', 'الحالة')}</th>
                  <th scope="col">{tx('Submitted', 'تاريخ التقديم')}</th>
                  <th scope="col" className="text-end">{tx('Action', 'إجراء')}</th>
                </tr>
              </thead>
              <tbody>
                {recentApplications.map((app) => (
                  <tr key={app._id}>
                    <td>
                      <div className={styles.applicantName}>{app.studentName}</div>
                      {app.studentEmail && (
                        <div className={styles.applicantEmail}>{app.studentEmail}</div>
                      )}
                    </td>
                    <td>
                      <div className={styles.programTitle} title={app.programTitle}>
                        {app.programTitle}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={app.status} />
                    </td>
                    <td title={app.createdAt ? fmtDateTime(app.createdAt) : ''}>
                      <span className={styles.relativeTime}>{formatRelativeTime(app.createdAt, tx, lang)}</span>
                    </td>
                    <td className="text-end">
                      <Link
                        to={`/admin/${normDivision}/applications`}
                        className="btn btn-outline-primary btn-sm py-1 px-3"
                        title={tx(`Review application from ${app.studentName}`, `مراجعة طلب ${app.studentName}`)}
                      >
                        {tx('Review', 'مراجعة')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className={styles.emptyContainer}>
              <EmptyState
                icon="fa-file-lines"
                title={tx('No applications submitted yet', 'لم يتم تقديم طلبات بعد')}
                description={tx('Student applications will appear here as candidates submit registrations for active curricula.', 'ستظهر طلبات الطلاب هنا عند تقديم المرشحين للتسجيل في البرامج النشطة.')}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
