import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import Modal from '../../components/common/Modal';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import adminService from '../../services/api/adminService';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISION_LABELS } from '../../constants/divisions';
import { SESSION_STATUS } from '../../constants/statuses';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './SessionMonitoringPage.module.css';

export default function SessionMonitoringPage() {
  const { user } = useAuth();
  const { tx, lang, fmtDate, fmtDateTime, fmtNumber } = useI18n();
  const params = useParams();
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;

  // Active division from URL or state
  const routeDivision = params.division;
  const [selectedDivision, setSelectedDivision] = useState(routeDivision || 'all');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deliveryModeFilter, setDeliveryModeFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Auto-refresh state
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(new Date());

  // Data & loading states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [sessionData, setSessionData] = useState({
    sessions: [],
    stats: { total: 0, scheduled: 0, inProgress: 0, completed: 0, cancelled: 0 },
    pagination: { total: 0, page: 1, limit: 50, pages: 1 },
  });

  // Selected session for details modal
  const [activeSession, setActiveSession] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [overrideStatus, setOverrideStatus] = useState('');
  const [overrideLocation, setOverrideLocation] = useState('');
  const [overrideMeetingUrl, setOverrideMeetingUrl] = useState('');
  const [actionMessage, setActionMessage] = useState(null);

  const timerRef = useRef(null);

  const fetchSessions = useCallback(
    async (isBackground = false) => {
      try {
        if (!isBackground) setLoading(true);
        else setRefreshing(true);
        setError(null);

        const divisionParam = routeDivision || (selectedDivision !== 'all' ? selectedDivision : null);
        const queryParams = {
          search: searchTerm || undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          deliveryMode: deliveryModeFilter !== 'ALL' ? deliveryModeFilter : undefined,
          limit: 100,
        };

        const result = await adminService.listSessions(divisionParam, queryParams);
        setSessionData(result || { sessions: [], stats: {}, pagination: {} });
        setLastRefreshedAt(new Date());
      } catch (err) {
        console.error('Failed to load session monitoring data:', err);
        setError(err.response?.data?.message || err.message || tx('Unable to retrieve live session records.', 'تعذر استرجاع سجلات الجلسات المباشرة.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [routeDivision, selectedDivision, statusFilter, deliveryModeFilter, searchTerm, tx]
  );

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Set up 10-second polling interval for live session status tracking
  useEffect(() => {
    if (!autoRefresh) return;
    timerRef.current = setInterval(() => {
      fetchSessions(true);
    }, 10000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [autoRefresh, fetchSessions]);

  const handleOpenDetails = (session) => {
    setActiveSession(session);
    setOverrideStatus(session.status);
    setOverrideLocation(session.location || '');
    setOverrideMeetingUrl(session.meetingUrl || '');
    setActionMessage(null);
  };

  const handleSaveSessionOverride = async (e) => {
    e.preventDefault();
    if (!activeSession) return;
    try {
      setIsUpdatingStatus(true);
      setActionMessage(null);
      await adminService.updateSessionStatus(activeSession.cohortId, activeSession._id, {
        status: overrideStatus,
        location: overrideLocation,
        meetingUrl: overrideMeetingUrl,
      });
      setActionMessage({ type: 'success', text: tx('Session status updated successfully.', 'تم تحديث حالة الجلسة بنجاح.') });
      setTimeout(() => {
        setActiveSession(null);
        fetchSessions(true);
      }, 700);
    } catch (err) {
      console.error('Failed to update session:', err);
      setActionMessage({
        type: 'error',
        text: err.response?.data?.message || tx('Failed to update session status.', 'تعذر تحديث حالة الجلسة.'),
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const columns = [
    {
      header: tx('Session', 'الجلسة'),
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--esa-navy-950, #09111f)' }}>
            {row.status === 'IN_PROGRESS' && <span className={styles.runningPulse} title={tx('Live Now', 'مباشر الآن')} />}
            {row.title}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--esa-text-secondary, #667085)', marginTop: '2px' }}>
            {tx('Cohort:', 'المجموعة:')} <span style={{ fontWeight: 500 }}>{row.cohortName || tx(`Cohort #${row.cohortNumber}`, `مجموعة #${row.cohortNumber}`)}</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--esa-text-muted, #8a94a6)' }}>
            {row.programTitle}
          </div>
        </div>
      ),
    },
    {
      header: tx('Division', 'القطاع'),
      render: (row) => (
        <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>
          {row.division === 'PRE_UNIVERSITY' ? tx('Pre-University', 'ما قبل الجامعي') : row.division === 'UNIVERSITY' ? tx('University', 'الجامعي') : (DIVISION_LABELS[row.division] || row.division)}
        </span>
      ),
    },
    {
      header: tx('Instructor', 'المدرب'),
      render: (row) => (
        <div>
          <div style={{ fontWeight: 500, fontSize: '0.86rem' }}>
            {row.instructor?.fullName || tx('Not Assigned', 'غير معيّن')}
          </div>
          {row.instructor?.title && (
            <div style={{ fontSize: '0.76rem', color: 'var(--esa-text-secondary, #667085)' }}>
              {row.instructor.title}
            </div>
          )}
        </div>
      ),
    },
    {
      header: tx('Delivery & Venue', 'طريقة التقديم والمكان'),
      render: (row) => {
        const isOnline = row.deliveryMode === 'ONLINE';
        return (
          <div>
            <span
              className={`${styles.deliveryBadge} ${
                isOnline ? styles.onlineBadge : styles.offlineBadge
              }`}
            >
              <i className={`fa-solid ${isOnline ? 'fa-video' : 'fa-building-columns'}`} />
              {isOnline ? tx('ONLINE', 'عن بُعد') : tx('OFFLINE', 'حضوري')}
            </span>
            {isOnline && row.meetingUrl ? (
              <div style={{ marginTop: '4px' }}>
                <a
                  href={row.meetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--esa-cosmos-blue, #3a6985)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    textDecoration: 'none',
                  }}
                >
                  <i className="fa-solid fa-arrow-up-right-from-square" />
                  {tx('Join Room', 'دخول الغرفة')}
                </a>
              </div>
            ) : row.location ? (
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '3px' }}>
                <i className="fa-solid fa-location-dot me-1" />
                {row.location}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      header: tx('Timeline & Duration', 'التوقيت والمدة'),
      render: (row) => {
        const scheduledDate = row.date ? fmtDate(row.date) : tx('TBD', 'يُحدد لاحقاً');
        const durationText = row.actualDurationMinutes
          ? tx(`${row.actualDurationMinutes} mins`, `${row.actualDurationMinutes} دقيقة`)
          : row.durationMinutes
          ? tx(`${row.durationMinutes} mins (sched)`, `${row.durationMinutes} د (مجدول)`)
          : '—';

        return (
          <div style={{ fontSize: '0.82rem' }}>
            <div style={{ fontWeight: 500 }}>
              <i className="fa-regular fa-calendar me-1" />
              {scheduledDate}
            </div>
            <div style={{ color: 'var(--esa-text-secondary, #667085)', marginTop: '2px' }}>
              {row.startTime ? `${row.startTime} - ${row.endTime || tx('end', 'النهاية')}` : tx('Time unscheduled', 'الوقت غير مجدول')}
            </div>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
              {tx('Duration:', 'المدة:')} <span style={{ fontWeight: 600 }}>{durationText}</span>
            </div>
          </div>
        );
      },
    },
    {
      header: tx('Attendance', 'الحضور'),
      render: (row) => {
        if (!row.attendance) return <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>—</span>;
        const { presentCount = 0, totalStudents = 0, attendanceRate = 0 } = row.attendance;
        return (
          <div className={styles.attendanceCell}>
            <div className={styles.attendanceText}>
              {presentCount} / {totalStudents} ({attendanceRate}%)
            </div>
            <div className={styles.attendanceProgress}>
              <div
                className={styles.attendanceFill}
                style={{
                  width: `${Math.min(100, attendanceRate)}%`,
                  background: attendanceRate > 75 ? 'var(--esa-success, #1c7c4d)' : 'var(--esa-warning, #a3660c)',
                }}
              />
            </div>
          </div>
        );
      },
    },
    {
      header: tx('Status', 'الحالة'),
      render: (row) => <StatusBadge status={row.status || SESSION_STATUS.SCHEDULED} />,
    },
    {
      header: tx('Actions', 'الإجراءات'),
      render: (row) => (
        <button
          type="button"
          className={styles.actionButton}
          onClick={() => handleOpenDetails(row)}
          title={tx('Inspect session logs & override status', 'فحص سجلات الجلسة وتعديل الحالة')}
        >
          <i className="fa-solid fa-sliders me-1" />
          {tx('Manage', 'إدارة')}
        </button>
      ),
    },
  ];

  const stats = sessionData.stats || {};

  return (
    <div className={styles.container}>
      <PageHeader
        title={tx('Live Session Monitoring', 'مراقبة الجلسات المباشرة')}
        subtitle={tx('Real-time academy session operational dashboard, tracking instructor transitions, attendance, and delivery mode.', 'لوحة تشغيلية لحظية لجلسات الأكاديمية، لمتابعة انتقالات المدربين ونسب الحضور ونمط التقديم.')}
        actions={
          <div className={styles.headerActionsWrap}>
            <label className={styles.autoRefreshToggle} title={tx('Poll backend every 10 seconds', 'تحديث تلقائي كل 10 ثوانٍ')}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              {tx('Auto-Refresh (10s)', 'تحديث تلقائي (10 ث)')}
            </label>
            <button
              type="button"
              className={styles.refreshButton}
              onClick={() => fetchSessions(false)}
              disabled={refreshing}
            >
              <i
                className={`fa-solid fa-arrows-rotate ${refreshing ? 'fa-spin' : ''}`}
                aria-hidden="true"
              />
              {refreshing ? tx('Updating...', 'جارٍ التحديث...') : tx('Refresh', 'تحديث')}
            </button>
          </div>
        }
      />

      {/* Operational Summary Cards */}
      <div className={styles.statsGrid}>
        <StatCard
          icon="fa-tower-broadcast"
          title={tx('In Progress', 'قيد التنفيذ')}
          value={fmtNumber(stats.inProgress || 0)}
          subtitle={tx('Currently live sessions', 'الجلسات المباشرة حالياً')}
          tone={stats.inProgress > 0 ? 'success' : 'default'}
        />
        <StatCard
          icon="fa-calendar-day"
          title={tx('Scheduled', 'مجدولة')}
          value={fmtNumber(stats.scheduled || 0)}
          subtitle={tx('Upcoming academic sessions', 'الجلسات الأكاديمية القادمة')}
          tone="info"
        />
        <StatCard
          icon="fa-circle-check"
          title={tx('Completed', 'مكتملة')}
          value={fmtNumber(stats.completed || 0)}
          subtitle={tx('Concluded training periods', 'الجلسات التدريبية المنتهية')}
          tone="default"
        />
        <StatCard
          icon="fa-layer-group"
          title={tx('Total Monitored', 'إجمالي المراقَبة')}
          value={fmtNumber(stats.total || 0)}
          subtitle={tx(`Updated: ${lastRefreshedAt.toLocaleTimeString()}`, `آخر تحديث: ${lastRefreshedAt.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US')}`)}
          tone="default"
        />
      </div>

      {/* Filter and Search Bar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <SearchBar
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={tx('Search by session title, cohort, instructor, or room...', 'ابحث بعنوان الجلسة أو المجموعة أو المدرب أو القاعة...')}
          />
        </div>

        <div className={styles.filterControls}>
          {isSuperAdmin && !routeDivision && (
            <select
              className={styles.selectInput}
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
            >
              <option value="all">{tx('All Divisions', 'جميع القطاعات')}</option>
              <option value="PRE_UNIVERSITY">{tx('Pre-University Division', 'قطاع ما قبل الجامعي')}</option>
              <option value="UNIVERSITY">{tx('University Division', 'القطاع الجامعي')}</option>
            </select>
          )}

          <select
            className={styles.selectInput}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">{tx('All Statuses', 'جميع الحالات')}</option>
            <option value="IN_PROGRESS">{tx('In Progress (Live)', 'جارية (مباشر)')}</option>
            <option value="SCHEDULED">{tx('Scheduled', 'مجدولة')}</option>
            <option value="COMPLETED">{tx('Completed', 'مكتملة')}</option>
            <option value="CANCELLED">{tx('Cancelled', 'ملغاة')}</option>
          </select>

          <select
            className={styles.selectInput}
            value={deliveryModeFilter}
            onChange={(e) => setDeliveryModeFilter(e.target.value)}
          >
            <option value="ALL">{tx('All Delivery Modes', 'جميع أنماط التقديم')}</option>
            <option value="ONLINE">{tx('Online (Virtual)', 'عن بُعد (أونلاين)')}</option>
            <option value="OFFLINE">{tx('Offline (On-Premises)', 'حضوري (بالمقر)')}</option>
          </select>
        </div>
      </div>

      {/* Main Sessions Data Table */}
      {loading ? (
        <LoadingState message={tx('Loading academy session monitoring stream...', 'جارٍ تحميل بيانات مراقبة جلسات الأكاديمية...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchSessions(false)} />
      ) : sessionData.sessions.length === 0 ? (
        <EmptyState
          icon="fa-tower-broadcast"
          title={tx('No Sessions Found', 'لم يتم العثور على جلسات')}
          message={tx('No active or scheduled sessions match your current filter criteria.', 'لا توجد جلسات نشطة أو مجدولة تطابق معايير التصفية الحالية.')}
        />
      ) : (
        <DataTable
          columns={columns}
          data={sessionData.sessions}
          keyField="_id"
        />
      )}

      {/* Session Details & Administration Override Modal */}
      {activeSession && (
        <Modal
          title={tx(`Session Details — ${activeSession.title}`, `تفاصيل الجلسة — ${activeSession.title}`)}
          isOpen={Boolean(activeSession)}
          onClose={() => setActiveSession(null)}
        >
          <form onSubmit={handleSaveSessionOverride} className={styles.modalContent}>
            {actionMessage && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  backgroundColor:
                    actionMessage.type === 'success' ? '#dcfce7' : '#fee2e2',
                  color:
                    actionMessage.type === 'success' ? '#166534' : '#991b1b',
                }}
              >
                {actionMessage.text}
              </div>
            )}

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>{tx('Program:', 'البرنامج:')}</span>
              <span className={styles.detailValue}>{activeSession.programTitle}</span>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>{tx('Cohort:', 'المجموعة:')}</span>
              <span className={styles.detailValue}>
                {activeSession.cohortName || tx(`Cohort #${activeSession.cohortNumber}`, `مجموعة #${activeSession.cohortNumber}`)}
              </span>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>{tx('Instructor:', 'المدرب:')}</span>
              <span className={styles.detailValue}>
                {activeSession.instructor?.fullName || tx('Unassigned', 'غير معيّن')}
              </span>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>{tx('Started At:', 'بدأت في:')}</span>
              <span className={styles.detailValue}>
                {activeSession.startedAt
                  ? fmtDateTime(activeSession.startedAt)
                  : tx('Not started yet', 'لم تبدأ بعد')}
              </span>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>{tx('Ended At:', 'انتهت في:')}</span>
              <span className={styles.detailValue}>
                {activeSession.endedAt
                  ? fmtDateTime(activeSession.endedAt)
                  : tx('Not ended yet', 'لم تنتهِ بعد')}
              </span>
            </div>

            <div style={{ marginTop: '0.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '4px' }}>
                {tx('Lifecycle Status Override', 'تعديل حالة الجلسة')}
              </label>
              <div className={styles.statusRadioGroup}>
                {['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((st) => (
                  <label key={st} className={styles.statusOption}>
                    <input
                      type="radio"
                      name="statusOverride"
                      value={st}
                      checked={overrideStatus === st}
                      onChange={(e) => setOverrideStatus(e.target.value)}
                    />
                    <StatusBadge status={st} />
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '4px' }}>
                {tx('Delivery Location / Classroom', 'مكان التقديم / القاعة')}
              </label>
              <input
                type="text"
                className={styles.selectInput}
                style={{ width: '100%' }}
                value={overrideLocation}
                onChange={(e) => setOverrideLocation(e.target.value)}
                placeholder={tx('e.g. Lab 4B, Space Technology Center', 'مثال: معمل 4B، مركز تكنولوجيا الفضاء')}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '4px' }}>
                {tx('Online Meeting URL', 'رابط الاجتماع الإلكتروني')}
              </label>
              <input
                type="url"
                className={styles.selectInput}
                style={{ width: '100%' }}
                value={overrideMeetingUrl}
                onChange={(e) => setOverrideMeetingUrl(e.target.value)}
                placeholder="https://meet.space.gov.eg/room-xyz"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
              <button
                type="button"
                className={styles.refreshButton}
                onClick={() => setActiveSession(null)}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className={styles.refreshButton}
                style={{
                  background: 'var(--esa-cosmos-blue, #3a6985)',
                  color: '#ffffff',
                  borderColor: 'var(--esa-cosmos-blue, #3a6985)',
                }}
                disabled={isUpdatingStatus}
              >
                {isUpdatingStatus ? tx('Saving...', 'جارٍ الحفظ...') : tx('Save Changes', 'حفظ التغييرات')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
