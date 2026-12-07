import React from 'react';
import { Link } from 'react-router-dom';
import TrainingStatus from './TrainingStatus';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function StudentTrainingHero({
  enrollment,
  allEnrollments = [],
  selectedIndex = 0,
  onSelectIndex,
}) {
  const { tx, fmtDate, fmtNumber } = useI18n();
  if (!enrollment) return null;

  const course = enrollment.course || {};
  const cohort = enrollment.cohort || {};

  const statusMap = {
    Active: tx('Active', 'نشط'),
    Confirmed: tx('Confirmed', 'مؤكد'),
    Completed: tx('Completed', 'مكتمل'),
    Pending: tx('Pending', 'قيد الانتظار'),
    Cancelled: tx('Cancelled', 'ملغي'),
    Withdrawn: tx('Withdrawn', 'منسحب'),
  };

  const startDateStr = cohort.startDate
    ? fmtDate(cohort.startDate, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : course.startDate
    ? fmtDate(course.startDate, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : tx('To be announced', 'سيتم الإعلان لاحقاً');

  const endDateStr = cohort.endDate
    ? fmtDate(cohort.endDate, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : course.courseEndDate
    ? fmtDate(course.courseEndDate, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div className="egsa-card p-4 p-md-5 mb-4 border-start border-4 border-primary-egsa bg-gradient-light shadow-sm">
      {/* Top telemetry & Multi-Course Switcher */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-3 pb-3 border-bottom">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="badge bg-primary-egsa px-2 py-1 small">
            <i className="fa-solid fa-satellite me-1"></i> {tx('EGSA Space Academy', 'أكاديمية الفضاء المصرية')}
          </span>
          <span className="badge bg-light text-primary-egsa border border-primary-subtle small fw-semibold">
            {course.category || tx('Specialized Track', 'مسار متخصص')}
          </span>
          <span className="badge bg-secondary-egsa text-white small">
            {course.level || tx('Core Skills', 'مهارات أساسية')}
          </span>
          {course.titleAr && (
            <span className="badge bg-light text-dark border small" dir="rtl">
              {course.titleAr}
            </span>
          )}
        </div>

        {/* Multi-Course Switcher (if enrolled in > 1 program) */}
        {allEnrollments.length > 1 && (
          <div className="d-flex align-items-center gap-2">
            <span className="small text-muted fw-semibold">{tx('Enrolled Program:', 'البرنامج المسجل:')}</span>
            <select
              className="form-select form-select-sm"
              style={{ minWidth: '220px', maxWidth: '320px' }}
              value={selectedIndex}
              onChange={(e) => onSelectIndex && onSelectIndex(Number(e.target.value))}
            >
              {allEnrollments.map((enr, idx) => (
                <option key={enr._id} value={idx}>
                  {enr.course?.title || `${tx('Program #', 'برنامج رقم ')}${fmtNumber(idx + 1)}`} ({statusMap[enr.status] || enr.status})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Title, Subtitle & Status */}
      <div className="row g-4 align-items-center justify-content-between">
        <div className="col-lg-8">
          <div className="d-flex align-items-center gap-3 flex-wrap mb-2">
            <small className="text-muted fw-bold text-uppercase" style={{ letterSpacing: '0.08em' }}>
              {tx('Training Mission Control', 'مركز متابعة المهمة التدريبية')}
            </small>
            <TrainingStatus status={enrollment.status} />
          </div>

          <h2 className="fw-bold text-dark mb-2">{course.title}</h2>

          {course.tagline && (
            <p className="text-secondary-egsa fw-semibold mb-2 fs-6">
              <i className="fa-solid fa-crosshairs me-1 text-primary-egsa"></i> {course.tagline}
            </p>
          )}

          {course.subtitle && (
            <p className="text-muted small mb-3">
              {course.subtitle}
            </p>
          )}

          {/* Operational Meta Chips */}
          <div className="d-flex flex-wrap gap-2 pt-1">
            <div className="p-2 px-3 border rounded bg-white small d-flex align-items-center gap-2 shadow-xs">
              <i className="fa-solid fa-users text-primary-egsa"></i>
              <div>
                <span className="text-muted d-block" style={{ fontSize: '0.75rem' }}>{tx('Cohort', 'الدفعة')}</span>
                <strong className="text-dark">{cohort.name || tx('Official Academy Cohort', 'الدفعة الرسمية للأكاديمية')}</strong>
              </div>
            </div>

            <div className="p-2 px-3 border rounded bg-white small d-flex align-items-center gap-2 shadow-xs">
              <i className="fa-regular fa-calendar-check text-primary-egsa"></i>
              <div>
                <span className="text-muted d-block" style={{ fontSize: '0.75rem' }}>{tx('Timeline', 'الجدول الزمني')}</span>
                <strong className="text-dark">
                  {startDateStr}
                  {endDateStr ? ` – ${endDateStr}` : ''}
                </strong>
              </div>
            </div>

            <div className="p-2 px-3 border rounded bg-white small d-flex align-items-center gap-2 shadow-xs">
              <i className="fa-regular fa-clock text-primary-egsa"></i>
              <div>
                <span className="text-muted d-block" style={{ fontSize: '0.75rem' }}>{tx('Daily Schedule', 'الجدول اليومي')}</span>
                <strong className="text-dark">
                  {course.hoursPerDay || (course.duration ? `${fmtNumber(course.duration)} ${course.durationUnit || tx('Days', 'أيام')}` : tx('Schedule Confirmed', 'تم تأكيد الجدول'))}
                </strong>
              </div>
            </div>

            <div className="p-2 px-3 border rounded bg-white small d-flex align-items-center gap-2 shadow-xs">
              <i className="fa-solid fa-location-dot text-primary-egsa"></i>
              <div>
                <span className="text-muted d-block" style={{ fontSize: '0.75rem' }}>{tx('Delivery & Location', 'نظام الحضور والمقر')}</span>
                <strong className="text-dark">
                  {course.deliveryMode || tx('Onsite', 'حضوري')} · {course.location || tx('EGSA Cairo', 'مقر وكالة الفضاء المصرية - القاهرة')}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Primary Actions */}
        <div className="col-lg-4 text-lg-end">
          <div className="d-flex flex-column flex-sm-row flex-lg-column gap-2 justify-content-lg-end">
            {course._id && (
              <Link
                to={`/student/courses/${course._id}`}
                className="btn btn-outline-primary btn-sm px-3"
              >
                <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> {tx('Full Course Specification', 'المواصفات الكاملة للدورة')}
              </Link>
            )}
            <Link
              to="/student/attendance"
              className="btn btn-primary btn-sm px-3"
            >
              <i className="fa-solid fa-clipboard-user me-1"></i> {tx('Session Check-In & Log', 'تسجيل الحضور وسجل الجلسات')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
