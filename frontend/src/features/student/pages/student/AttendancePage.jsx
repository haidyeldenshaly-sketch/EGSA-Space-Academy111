import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { attendanceService } from '../../services/studentPortalServices';
import { LoadingState, ErrorState, EmptyState, StatusBadge, PageHeader, ProgressBar } from '../../components/StateComponents.jsx';
import QRCheckInModal from '../../components/training/QRCheckInModal';
import DisputeModal from '../../components/training/DisputeModal';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function AttendancePage() {
  const { tx, fmtDate, t } = useI18n();
  const [data, setData] = useState(null);
  const [disputes, setDisputes] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCourseIdx, setSelectedCourseIdx] = useState(0);

  // Modals state
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [selectedSessionForQR, setSelectedSessionForQR] = useState(null);
  const [isDisputeModalOpen, setIsDisputeModalOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, disputesRes, policyRes] = await Promise.all([
        attendanceService.getStudentAttendance(),
        attendanceService.getMyDisputes().catch(() => []),
        attendanceService.getPolicy().catch(() => null),
      ]);
      setData(summaryRes);
      setDisputes(disputesRes || []);
      setPolicy(policyRes);
    } catch (err) {
      setError(err.message || tx('Failed to load attendance records.', 'تعذر تحميل سجلات الحضور.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQRSuccess = (checkInData) => {
    // Reload full summary to ensure real-time consistency
    loadData();
  };

  if (loading) return <LoadingState label={tx('Synchronizing attendance records with Mission Control…', 'جارٍ مزامنة سجلات الحضور…')} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  if (!data || !data.courses || data.courses.length === 0) {
    return (
      <div>
        <PageHeader
          title={tx('Attendance Records', 'سجلات الحضور والانصراف')}
          subtitle={tx('Track session participation, attendance thresholds, and lab check-ins.', 'متابعة حضور الجلسات ونسب الاستيفاء وتسجيل الحضور المعملي.')}
          breadcrumbs={[
            { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
            { label: tx('Attendance', 'الحضور') },
          ]}
        />
        <EmptyState
          icon="fa-calendar-xmark"
          title={tx('No attendance records available', 'لا توجد سجلات حضور متاحة')}
          message={tx('Attendance tracking is activated once you are enrolled in an active training cohort.', 'يتم تفعيل متابعة الحضور فور تسجيلك في دفعة تدريبية نشطة.')}
          actionLabel={tx('Explore Available Programs', 'استكشاف البرامج المتاحة')}
          actionLink="/student/programs"
        />
      </div>
    );
  }

  const activeCourse = data.courses[selectedCourseIdx] || data.courses[0];
  const warningState = activeCourse.warningState || data.warningState || 'NORMAL';
  const certEligibility = activeCourse.certificateEligibility || data.certificateEligibility || 'ON_TRACK';
  const recovery = activeCourse.recovery || data.recovery || {};
  const attendanceRate = activeCourse.percentage ?? data.overallPercentage ?? 100;
  const minimumAttendance = policy?.minimumAttendancePercentage || activeCourse.policy?.minimumAttendancePercentage || 85;

  // Find active or upcoming session with open window
  const activeSessionWithOpenWindow = activeCourse.sessions?.find((s) => s.isAttendanceWindowOpen);
  const nextScheduledSession = activeCourse.sessions?.find((s) => s.status === 'Upcoming');

  return (
    <div>
      <PageHeader
        title={tx('Attendance Records', 'سجلات الحضور والانصراف')}
        subtitle={tx('Review session participation across all scheduled lectures, engineering labs, and simulation drills.', 'استعرض مشاركتك في جميع المحاضرات والمعامل الهندسية المجدولة.')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('Attendance', 'الحضور') },
        ]}
      />

      {/* GRADUATED ATTENDANCE POLICY WARNING BANNER */}
      {warningState === 'NORMAL' && (
        <div className="egsa-card mb-4 border-start border-4 border-success bg-success-subtle p-3 p-md-4">
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-success p-2 rounded-circle">
                <i className="fa-solid fa-circle-check fs-5 text-white"></i>
              </span>
              <div>
                <h6 className="fw-bold text-dark mb-1">{tx('Attendance is on track', 'معدل الحضور منتظم ومستوفٍ')}</h6>
                <p className="text-muted small mb-0">
                  {tx(`Your attendance complies with the EGSA Space Academy requirement (Minimum ${minimumAttendance}% required).`, `نسبة حضورك مطابقة لمتطلبات أكاديمية الفضاء المصرية (الحد الأدنى المطلوب ${minimumAttendance}%).`)}
                </p>
              </div>
            </div>
            <div className="text-sm-end">
              <span className="badge bg-success px-3 py-2 fw-semibold fs-6">
                {attendanceRate}% {tx('Attendance Rate', 'نسبة الحضور')}
              </span>
              <small className="d-block text-success fw-semibold mt-1">{tx('Status: On Track', 'الحالة: منتظم')}</small>
            </div>
          </div>
        </div>
      )}

      {warningState === 'ATTENTION' && (
        <div className="egsa-card mb-4 border-start border-4 border-warning bg-warning-subtle p-3 p-md-4">
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-warning text-dark p-2 rounded-circle">
                <i className="fa-solid fa-triangle-exclamation fs-5"></i>
              </span>
              <div>
                <h6 className="fw-bold text-dark mb-1">{tx('Attention: Approaching Permitted Absence Limit', 'تنبيه: تقترب من حد الغياب المسموح')}</h6>
                <p className="text-muted small mb-0">
                  {tx('Your attendance is approaching the maximum allowed absence threshold. Continued absences will trigger official academic warnings.', 'نسبة حضورك تقترب من الحد الأقصى المسموح به للغياب، وسيؤدي استمرار الغياب إلى صدور إنذارات أكاديمية.')}
                </p>
              </div>
            </div>
            <div className="text-sm-end">
              <span className="badge bg-warning text-dark px-3 py-2 fw-semibold fs-6">
                {attendanceRate}% {tx('Attendance Rate', 'نسبة الحضور')}
              </span>
              <small className="d-block text-warning-emphasis fw-semibold mt-1">{tx('Status: Attention', 'الحالة: انتباه')}</small>
            </div>
          </div>
        </div>
      )}

      {warningState === 'WARNING' && (
        <div className="egsa-card mb-4 border-start border-4 border-warning-subtle bg-light p-3 p-md-4 shadow-sm" style={{ borderLeftColor: '#f59e0b !important' }}>
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-warning text-dark p-2 rounded-circle">
                <i className="fa-solid fa-bell fs-5"></i>
              </span>
              <div>
                <h6 className="fw-bold text-dark mb-1 text-danger">{tx('Official Attendance Warning Issued', 'صدور إنذار رسمي بنسبة الحضور')}</h6>
                <p className="text-muted small mb-0">
                  {tx('Your current absence rate has exceeded the warning threshold. Continued absence may affect your training and certificate eligibility.', 'تجاوز معدل غيابك الحد المسموح. قد يؤثر استمرار الغياب على أهليتك للحصول على الشهادة.')}
                </p>
                {recovery.canRecover && (
                  <small className="text-primary-egsa fw-semibold d-block mt-1">
                    <i className="fa-solid fa-arrow-trend-up me-1"></i>
                    {tx(`Recovery Path: Attending all remaining sessions can restore your attendance up to ${recovery.maxPossibleFinalRate}%.`, `مسار التعويض: حضور جميع الجلسات المتبقية قد يرفع نسبتك إلى ${recovery.maxPossibleFinalRate}%.`)}
                  </small>
                )}
              </div>
            </div>
            <div className="text-sm-end">
              <span className="badge bg-danger px-3 py-2 fw-semibold fs-6">
                {attendanceRate}% {tx('Attendance Rate', 'نسبة الحضور')}
              </span>
              <small className="d-block text-danger fw-semibold mt-1">{tx('Certificate: At Risk', 'الشهادة: معرضة للخطر')}</small>
            </div>
          </div>
        </div>
      )}

      {warningState === 'FINAL_WARNING' && (
        <div className="egsa-card mb-4 border-start border-4 border-danger bg-danger-subtle p-3 p-md-4">
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-danger text-white p-2 rounded-circle">
                <i className="fa-solid fa-triangle-exclamation fs-5"></i>
              </span>
              <div>
                <h6 className="fw-bold text-danger mb-1">{tx('Final Attendance Warning', 'الإنذار النهائي للحضور')}</h6>
                <p className="text-muted small mb-0">
                  {tx('Your attendance has reached a critical level. Further absence will make you ineligible for the course certificate and require administrative board review.', 'وصل معدل حضورك لمستوى حرج؛ أي غياب إضافي سيؤدي للحرمان من الشهادة.')}
                </p>
                {recovery.canRecover ? (
                  <small className="text-primary-egsa fw-semibold d-block mt-1">
                    <i className="fa-solid fa-circle-exclamation me-1"></i>
                    {tx(`Must attend 100% of remaining sessions to achieve ${recovery.maxPossibleFinalRate}% final rate.`, `يلزم حضور 100% من الجلسات المتبقية للوصول إلى ${recovery.maxPossibleFinalRate}%.`)}
                  </small>
                ) : (
                  <small className="text-danger fw-semibold d-block mt-1">
                    {tx('Immediate academic review required.', 'مطلوب مراجعة أكاديمية فورية.')}
                  </small>
                )}
              </div>
            </div>
            <div className="text-sm-end">
              <span className="badge bg-danger px-3 py-2 fw-semibold fs-6">
                {attendanceRate}% {tx('Attendance Rate', 'نسبة الحضور')}
              </span>
              <small className="d-block text-danger fw-semibold mt-1">{tx('Status: Final Warning', 'الحالة: إنذار نهائي')}</small>
            </div>
          </div>
        </div>
      )}

      {warningState === 'CERTIFICATE_INELIGIBLE' && (
        <div className="egsa-card mb-4 border-start border-4 border-danger bg-light p-3 p-md-4 shadow">
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-danger text-white p-2 rounded-circle">
                <i className="fa-solid fa-circle-xmark fs-5"></i>
              </span>
              <div>
                <h6 className="fw-bold text-danger mb-1">{tx('Certificate Eligibility Affected', 'تأثرت أهلية الحصول على الشهادة')}</h6>
                <p className="text-muted small mb-0">
                  {tx('Your absence rate has exceeded the permitted attendance limit for this course. You are currently not eligible to receive the course certificate based on attendance.', 'تجاوزت نسبة غيابك الحد المسموح به لهذا البرنامج، ولست مؤهلاً حالياً لإصدار الشهادة بناءً على سجل الحضور.')}
                </p>
                <small className="text-muted d-block mt-1">
                  {tx('If you have legitimate extenuating circumstances, submit an official Attendance Dispute / Medical Excuse below for Academic Board review.', 'إذا كان لديك عذر رسمي أو طبي موثق، يمكنك تقديم التماس حضور للمراجعة من الإدارة.')}
                </small>
              </div>
            </div>
            <div className="text-sm-end">
              <span className="badge bg-dark text-white px-3 py-2 fw-semibold fs-6">
                {attendanceRate}% {tx('Attendance Rate', 'نسبة الحضور')}
              </span>
              <span className="badge bg-danger d-block mt-1">{tx('Ineligible for Certificate', 'غير مؤهل للشهادة')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Course Switcher (if student has multiple enrollments) */}
      {data.courses.length > 1 && (
        <div className="mb-4">
          <label className="form-label small text-muted fw-semibold">{tx('Select Training Enrollment:', 'اختر البرنامج المسجل:')}</label>
          <div className="d-flex flex-wrap gap-2">
            {data.courses.map((c, idx) => (
              <button
                key={c.enrollmentId || idx}
                className={`btn btn-sm rounded-pill px-3 ${selectedCourseIdx === idx ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => setSelectedCourseIdx(idx)}
              >
                {c.courseTitle || c.programName || c.title || c.name || `${tx('Training Cohort #', 'الدفعة #')}${idx + 1}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE / UPCOMING SESSION ACTION CARD */}
      <div className="egsa-card p-4 mb-4 bg-gradient-light border-primary-subtle shadow-sm">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
              <span className="badge bg-primary-egsa">
                <i className="fa-solid fa-satellite-dish me-1"></i> {tx('Session Check-in Station', 'محطة تسجيل الحضور')}
              </span>
              {activeSessionWithOpenWindow ? (
                <span className="badge bg-success text-white">
                  <i className="fa-solid fa-circle-dot me-1"></i> {tx('Attendance Window Open', 'نافذة الحضور مفتوحة')}
                </span>
              ) : (
                <span className="badge bg-light text-muted border">
                  {tx('Next Scheduled:', 'الجلسة القادمة:')} {nextScheduledSession ? `${tx('Session #', 'جلسة #')}${nextScheduledSession.sessionNumber}` : tx('All Sessions Concluded', 'اكتملت جميع الجلسات')}
                </span>
              )}
            </div>
            <h5 className="fw-bold text-dark mb-1">
              {activeSessionWithOpenWindow
                ? `${tx('Session #', 'جلسة #')}${activeSessionWithOpenWindow.sessionNumber}: ${activeSessionWithOpenWindow.title}`
                : nextScheduledSession
                ? `${tx('Session #', 'جلسة #')}${nextScheduledSession.sessionNumber}: ${nextScheduledSession.title}`
                : activeCourse.courseTitle}
            </h5>
            <p className="text-muted small mb-0">
              {activeSessionWithOpenWindow ? (
                <span>
                  {tx('Attendance window is currently open until', 'نافذة تسجيل الحضور مفتوحة الآن حتى')}{' '}
                  <strong>{new Date(activeSessionWithOpenWindow.attendanceWindow?.closesAt || Date.now()).toLocaleTimeString()}</strong>.
                </span>
              ) : nextScheduledSession?.attendanceWindow?.opensAt ? (
                <span>
                  {tx('Attendance window opens at', 'تفتح نافذة الحضور الساعة')}{' '}
                  <strong>{new Date(nextScheduledSession.attendanceWindow.opensAt).toLocaleTimeString()}</strong> — {fmtDate(nextScheduledSession.date)}.
                </span>
              ) : (
                <span>{tx('Scan the session QR code displayed by your proctor or instructor during class.', 'امسح رمز الاستجابة السريعة (QR) المعروض من قِبل المدرب أثناء الجلسة.')}</span>
              )}
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              className="btn btn-primary px-3 fw-semibold text-nowrap"
              onClick={() => {
                setSelectedSessionForQR(activeSessionWithOpenWindow || nextScheduledSession || activeCourse.sessions?.[0]);
                setIsQRModalOpen(true);
              }}
            >
              <i className="fa-solid fa-qrcode me-2"></i> {tx('Mark Attendance', 'تسجيل الحضور')}
            </button>
            <button
              className="btn btn-outline-secondary px-3 text-nowrap"
              onClick={() => setIsDisputeModalOpen(true)}
            >
              <i className="fa-solid fa-circle-question me-1"></i> {tx('Report Issue / Excuse', 'تقديم عذر / مراجعة')}
            </button>
          </div>
        </div>
      </div>

      {/* METRIC OVERVIEW CARDS (Calculated from Backend) */}
      <div className="egsa-grid-stats-6 mb-4">
        <div className="egsa-card p-3 text-center h-100 d-flex flex-column justify-content-between">
          <span className="text-muted small d-block mb-1">{tx('Attendance Rate', 'نسبة الحضور')}</span>
          <h3 className={`fw-bold mb-0 ${attendanceRate >= minimumAttendance ? 'text-primary-egsa' : 'text-danger'}`}>
            {attendanceRate}%
          </h3>
          <small className="text-muted">{tx('Target:', 'المستهدف:')} ≥{minimumAttendance}%</small>
        </div>

        <div className="egsa-card p-3 text-center h-100 d-flex flex-column justify-content-between">
          <span className="text-muted small d-block mb-1">{tx('Present', 'حاضر')}</span>
          <h4 className="fw-bold text-success mb-0">
            <i className="fa-solid fa-check small me-1"></i>
            {activeCourse.presentSessions ?? activeCourse.presentCount ?? 0}
          </h4>
          <small className="text-muted">{tx('Full credit', 'احتساب كامل')}</small>
        </div>

        <div className="egsa-card p-3 text-center h-100 d-flex flex-column justify-content-between">
          <span className="text-muted small d-block mb-1">{tx('Late Arrivals', 'حضور متأخر')}</span>
          <h4 className="fw-bold text-warning mb-0">
            <i className="fa-solid fa-clock small me-1"></i>
            {activeCourse.lateSessions ?? activeCourse.lateCount ?? 0}
          </h4>
          <small className="text-muted">{tx('0.75x weight', 'بوزن 0.75')}</small>
        </div>

        <div className="egsa-card p-3 text-center h-100 d-flex flex-column justify-content-between">
          <span className="text-muted small d-block mb-1">{tx('Excused', 'بعذر')}</span>
          <h4 className="fw-bold text-info mb-0">
            <i className="fa-solid fa-notes-medical small me-1"></i>
            {activeCourse.excusedSessions ?? activeCourse.excusedCount ?? 0}
          </h4>
          <small className="text-muted">{tx('Approved', 'معتمد')}</small>
        </div>

        <div className="egsa-card p-3 text-center h-100 d-flex flex-column justify-content-between">
          <span className="text-muted small d-block mb-1">{tx('Absences', 'غياب')}</span>
          <h4 className="fw-bold text-danger mb-0">
            <i className="fa-solid fa-xmark small me-1"></i>
            {activeCourse.absentSessions ?? activeCourse.absentCount ?? 0}
          </h4>
          <small className="text-muted">{tx('Unexcused', 'بدون عذر')}</small>
        </div>

        <div className="egsa-card p-3 text-center h-100 d-flex flex-column justify-content-between">
          <span className="text-muted small d-block mb-1">{tx('Total Sessions', 'إجمالي الجلسات')}</span>
          <h4 className="fw-bold text-dark mb-0">{activeCourse.totalSessions || 0}</h4>
          <small className="text-muted">
            {activeCourse.completedSessions || 0} {tx('concluded', 'منتهية')}
          </small>
        </div>
      </div>

      {/* SESSION LOG TABLE & RESPONSIVE CARDS */}
      <div className="egsa-card p-4 mb-4">
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 mb-3">
          <div>
            <h5 className="fw-bold text-dark mb-0">{activeCourse.courseTitle}</h5>
            <small className="text-muted">
              {activeCourse.cohortName} · {tx('Instructor:', 'المدرب:')} {activeCourse.instructor || tx('EGSA Faculty', 'هيئة تدريس الوكالة')}
            </small>
          </div>
          <div style={{ minWidth: '160px' }}>
            <ProgressBar percent={attendanceRate} showLabel />
          </div>
        </div>

        {/* Desktop Table View (Hidden on mobile <768px) */}
        <div className="table-responsive d-none d-md-block">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr className="small text-muted">
                <th>#</th>
                <th>{tx('Session Topic', 'موضوع الجلسة')}</th>
                <th>{tx('Date & Schedule', 'التاريخ والموعد')}</th>
                <th>{tx('Location / Mode', 'المقر / النظام')}</th>
                <th>{tx('Status', 'الحالة')}</th>
                <th>{tx('Check-in Details', 'تفاصيل التسجيل')}</th>
                <th>{tx('Action', 'الإجراء')}</th>
              </tr>
            </thead>
            <tbody>
              {activeCourse.sessions?.map((session) => (
                <tr key={session.sessionNumber || session._id}>
                  <td className="fw-bold text-muted">{session.sessionNumber}</td>
                  <td>
                    <div className="fw-semibold text-dark">{session.title}</div>
                    <small className="text-muted">{session.focus || tx('Core Engineering', 'مسار هندسي أساسي')}</small>
                  </td>
                  <td>
                    <div className="small text-dark">
                      {session.date ? fmtDate(session.date) : t('status.scheduled', 'Scheduled')}
                    </div>
                    <small className="text-muted">{session.time}</small>
                  </td>
                  <td>
                    <span className="badge bg-light text-dark border small me-1">
                      {session.deliveryMode || tx('Onsite', 'حضوري')}
                    </span>
                    <small className="text-muted d-block">{session.location}</small>
                  </td>
                  <td>
                    <StatusBadge status={session.status} />
                  </td>
                  <td className="small">
                    {session.checkInTime ? (
                      <div>
                        <div className="text-dark">
                          <i className="fa-regular fa-clock me-1 text-muted"></i>
                          {new Date(session.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <span className="badge bg-light text-muted border" style={{ fontSize: '10px' }}>
                          {session.checkInMethod || tx('QR Scan', 'مسح QR')}
                        </span>
                      </div>
                    ) : session.isAttendanceWindowOpen ? (
                      <span className="badge bg-success-subtle text-success border border-success-subtle">
                        {tx('Window Open Now', 'متاح للتسجيل الآن')}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {session.isAttendanceWindowOpen ? (
                      <button
                        className="btn btn-sm btn-primary py-1 px-2 text-nowrap"
                        onClick={() => {
                          setSelectedSessionForQR(session);
                          setIsQRModalOpen(true);
                        }}
                      >
                        <i className="fa-solid fa-qrcode me-1"></i> {tx('Scan', 'مسح')}
                      </button>
                    ) : (
                      <button
                        className="btn btn-sm btn-link text-muted p-0 text-decoration-none"
                        onClick={() => setIsDisputeModalOpen(true)}
                        title={tx('Report issue or excuse', 'تقديم عذر أو بلاغ')}
                      >
                        <i className="fa-regular fa-circle-question"></i>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View (Visible on <768px) */}
        <div className="d-md-none d-flex flex-column gap-3">
          {activeCourse.sessions?.map((session) => (
            <div key={session.sessionNumber || session._id} className="p-3 border rounded bg-white shadow-sm">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="badge bg-light text-primary-egsa border fw-bold">
                  {tx('Session #', 'جلسة #')}{session.sessionNumber}
                </span>
                <StatusBadge status={session.status} />
              </div>
              <h6 className="fw-bold text-dark mb-1">{session.title}</h6>
              <div className="small text-muted mb-2">
                <div>
                  <i className="fa-regular fa-calendar me-1"></i>
                  {session.date ? fmtDate(session.date) : t('status.scheduled', 'Scheduled')} · {session.time}
                </div>
                <div>
                  <i className="fa-solid fa-location-dot me-1"></i>
                  {session.location} ({session.deliveryMode || tx('Onsite', 'حضوري')})
                </div>
                {session.checkInTime && (
                  <div className="text-success mt-1">
                    <i className="fa-solid fa-check me-1"></i>
                    {tx('Checked in at', 'تم التسجيل في')} {new Date(session.checkInTime).toLocaleTimeString()} ({session.checkInMethod || 'QR'})
                  </div>
                )}
              </div>
              {session.isAttendanceWindowOpen && (
                <button
                  className="btn btn-primary btn-sm w-100 mt-2"
                  onClick={() => {
                    setSelectedSessionForQR(session);
                    setIsQRModalOpen(true);
                  }}
                >
                  <i className="fa-solid fa-qrcode me-1"></i> {tx('Mark Attendance Now', 'تسجيل الحضور الآن')}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* DISPUTES / EXCUSE REQUESTS HISTORY */}
      {disputes.length > 0 && (
        <div className="egsa-card p-4 mb-4">
          <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
            <i className="fa-solid fa-clipboard-question text-primary-egsa"></i>
            {tx('Attendance Review & Excuse History', 'سجل الأعذار ومراجعات الحضور')}
          </h6>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr className="text-muted">
                  <th>{tx('Filed Date', 'تاريخ التقديم')}</th>
                  <th>{tx('Session', 'الجلسة')}</th>
                  <th>{tx('Type', 'النوع')}</th>
                  <th>{tx('Reason', 'السبب')}</th>
                  <th>{tx('Status', 'الحالة')}</th>
                  <th>{tx('Reviewer Remarks', 'ملاحظات المراجع')}</th>
                </tr>
              </thead>
              <tbody>
                {disputes.map((d) => (
                  <tr key={d._id}>
                    <td>{fmtDate(d.createdAt)}</td>
                    <td className="fw-semibold">{d.session?.title || tx('Session', 'جلسة')}</td>
                    <td>{d.type.replace('_', ' ')}</td>
                    <td className="text-muted">{d.reason}</td>
                    <td>
                      <StatusBadge status={d.status} showIcon={false} />
                    </td>
                    <td className="text-muted">{d.reviewerNotes || tx('Under academic review', 'قيد المراجعة الأكاديمية')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CENTRALIZED INSTITUTIONAL ATTENDANCE POLICY */}
      <div className="egsa-card p-4">
        <h6 className="fw-bold text-dark mb-2 d-flex align-items-center gap-2">
          <i className="fa-solid fa-scale-balanced text-primary-egsa"></i>
          {tx('EGSA Space Academy Attendance Policy & Governance', 'سياسة وضوابط الحضور بأكاديمية الفضاء المصرية')}
        </h6>
        <p className="text-muted small mb-3">
          {tx('This policy is established by the EGSA Academic Affairs Board. Configured thresholds are centrally enforced by Mission Control:', 'تعتمد هذه السياسة من مجلس الشؤون الأكاديمية بالوكالة وتُطبق مركزياً:')}
        </p>

        <div className="row g-3 small">
          <div className="col-md-3">
            <div className="p-3 bg-light rounded border h-100">
              <strong className="text-dark d-block mb-1">
                <i className="fa-solid fa-graduation-cap text-primary-egsa me-1"></i> {tx('Minimum Attendance', 'الحد الأدنى للحضور')}
              </strong>
              <span className="fs-5 fw-bold text-primary-egsa">{minimumAttendance}%</span>
              <p className="text-muted mt-1 mb-0" style={{ fontSize: '11px' }}>
                {tx('Required for official certification clearance and academic endorsement.', 'مطلوب لاستيفاء شروط إصدار الشهادة والاعتماد الأكاديمي.')}
              </p>
            </div>
          </div>

          <div className="col-md-3">
            <div className="p-3 bg-light rounded border h-100">
              <strong className="text-dark d-block mb-1">
                <i className="fa-solid fa-bell text-warning me-1"></i> {tx('Graduated Warnings', 'الإنذارات المتدرجة')}
              </strong>
              <span className="text-dark fw-semibold">{tx('10% Attention / 15% Warning', '10% تنبيه / 15% إنذار')}</span>
              <p className="text-muted mt-1 mb-0" style={{ fontSize: '11px' }}>
                {tx('Automated student alert dispatched upon reaching absence thresholds.', 'تُنبه المنصة المتدرب تلقائياً عند الاقتراب من حدود الغياب.')}
              </p>
            </div>
          </div>

          <div className="col-md-3">
            <div className="p-3 bg-light rounded border h-100">
              <strong className="text-dark d-block mb-1">
                <i className="fa-solid fa-clock text-accent-egsa me-1"></i> {tx('Late Arrival Policy', 'سياسة الحضور المتأخر')}
              </strong>
              <span className="text-dark fw-semibold">{tx('0.75x Session Credit', 'احتساب 0.75 من الجلسة')}</span>
              <p className="text-muted mt-1 mb-0" style={{ fontSize: '11px' }}>
                {tx('Arrivals within 15 minutes of start are logged as Late with weighted credit.', 'يُسجل الحضور خلال 15 دقيقة من بدء الجلسة كحضور متأخر بوزن نسبي.')}
              </p>
            </div>
          </div>

          <div className="col-md-3">
            <div className="p-3 bg-light rounded border h-100">
              <strong className="text-dark d-block mb-1">
                <i className="fa-solid fa-shield-halved text-success me-1"></i> {tx('QR Attendance Security', 'أمان الحضور عبر QR')}
              </strong>
              <span className="text-dark fw-semibold">{tx('Dynamic Time-limited QR', 'رمز ديناميكي محدد المدة')}</span>
              <p className="text-muted mt-1 mb-0" style={{ fontSize: '11px' }}>
                {tx('Tokens expire automatically. Duplicate and unauthorized proxy check-ins are rejected.', 'تنتهي صلاحية الرمز تلقائياً وتُرفض محاولات التسجيل المكررة.')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* QR Check-in Modal */}
      <QRCheckInModal
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        onSuccess={handleQRSuccess}
        initialSession={selectedSessionForQR}
      />

      {/* Attendance Dispute Modal */}
      <DisputeModal
        isOpen={isDisputeModalOpen}
        onClose={() => setIsDisputeModalOpen(false)}
        sessions={activeCourse.sessions || []}
        enrollmentId={activeCourse.enrollmentId}
        onSuccess={loadData}
      />
    </div>
  );
}
