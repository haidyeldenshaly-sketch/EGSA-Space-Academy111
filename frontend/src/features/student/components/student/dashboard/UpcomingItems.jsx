import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../../shared/i18n/I18nContext.jsx';

/**
 * Upcoming Items / Schedule Section for Egyptian Space Agency Dashboard.
 * Displays only authentic scheduled sessions, upcoming assessments, or action deadlines.
 */
export default function UpcomingItems({
  upcomingSessions = [],
  upcomingAssessments = [],
  urgentGate,
}) {
  const { tx, fmtDate, t } = useI18n();
  const items = [];

  // Urgent gate deadline item if active
  if (urgentGate) {
    items.push({
      id: 'gate-urgent',
      type: tx('Urgent Deadline', 'موعد عاجل'),
      typeClass: 'type-urgent',
      icon: 'fa-triangle-exclamation',
      title: urgentGate.title,
      dateLabel: urgentGate.deadline || tx('Pending Action', 'إجراء معلق'),
      status: tx('Required', 'مطلوب'),
      statusClass: 'status-danger',
      actionLabel: urgentGate.actionLabel,
      actionLink: urgentGate.actionLink,
    });
  }

  // Real upcoming training sessions
  upcomingSessions.forEach((sess) => {
    items.push({
      id: `session-${sess._id}`,
      type: tx('Training Session', 'جلسة تدريبية'),
      typeClass: 'type-session',
      icon: 'fa-chalkboard-user',
      title: sess.title || `${tx('Session', 'جلسة')} ${sess.sessionNumber}`,
      subtitle: `${sess.course?.title || tx('Course', 'برنامج')}${sess.cohort?.name ? ` · ${sess.cohort.name}` : ''}`,
      date: sess.date,
      dateLabel: fmtDate(sess.date, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      timeLabel: `${sess.startTime || '10:00 AM'} - ${sess.endTime || '03:00 PM'}`,
      status: sess.status || t('status.scheduled', 'Scheduled'),
      statusClass: 'status-info',
      actionLabel: tx('Details', 'التفاصيل'),
      actionLink: '/student/training',
    });
  });

  // Real upcoming assessments
  upcomingAssessments.forEach((ass) => {
    const dueDate = ass.dueDate || ass.assessmentDate;
    items.push({
      id: `assessment-${ass._id}`,
      type: ass.type || tx('Assessment', 'تقييم'),
      typeClass: 'type-assessment',
      icon: 'fa-flask-vial',
      title: ass.title,
      subtitle: `${ass.course?.title || tx('Program', 'برنامج')}${ass.maxScore ? ` · ${tx('Max Score:', 'الدرجة العظمى:')} ${ass.maxScore}` : ''}`,
      date: dueDate,
      dateLabel: dueDate
        ? fmtDate(dueDate, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })
        : t('status.scheduled', 'Scheduled'),
      status: ass.status || t('status.active', 'Active'),
      statusClass: 'status-warning',
      actionLabel: tx('View Assessment', 'عرض التقييم'),
      actionLink: '/student/assessments',
    });
  });

  return (
    <div className="egsa-institutional-card mb-4" aria-labelledby="upcoming-heading">
      <div className="card-header-clean">
        <div className="d-flex align-items-center gap-2">
          <span className="card-header-icon-pill">
            <i className="fa-solid fa-calendar-days text-primary-egsa"></i>
          </span>
          <div>
            <span className="card-overline">{tx('Schedule & Milestones', 'الجدول والمهام')}</span>
            <h2 id="upcoming-heading" className="card-heading-title">{tx('Upcoming Sessions & Deadlines', 'الجلسات والمواعيد القادمة')}</h2>
          </div>
        </div>

        <Link to="/student/training" className="clean-action-link">
          {tx('Full Schedule', 'الجدول الكامل')} <i className="fa-solid fa-arrow-right ms-1"></i>
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="empty-training-state py-4 text-center">
          <div className="empty-state-icon-circle-sm">
            <i className="fa-solid fa-calendar-check text-muted"></i>
          </div>
          <p className="empty-state-description mb-0">
            {tx('No upcoming sessions or deadlines scheduled at this time. All academic requirements are current.', 'لا توجد جلسات أو مواعيد تسليم قادمة في الوقت الحالي.')}
          </p>
        </div>
      ) : (
        <>
          <div className="upcoming-items-list">
            {items.slice(0, 3).map((item) => (
              <div key={item.id} className="upcoming-item-row">
                <div className="item-icon-box">
                  <i className={`fa-solid ${item.icon}`}></i>
                </div>

                <div className="item-main-content">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <span className={`item-type-badge ${item.typeClass}`}>{item.type}</span>
                    <span className="item-date-text">
                      <i className="fa-regular fa-clock me-1"></i>
                      {item.dateLabel}
                      {item.timeLabel && ` · ${item.timeLabel}`}
                    </span>
                  </div>
                  <h3 className="item-title mb-0">{item.title}</h3>
                  {item.subtitle && <p className="item-subtitle text-muted mb-0">{item.subtitle}</p>}
                </div>

                <div className="item-action-area">
                  <Link to={item.actionLink} className="btn btn-outline-primary btn-sm px-3">
                    {item.actionLabel} <i className="fa-solid fa-chevron-right ms-1 small"></i>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {items.length > 3 && (
            <div className="card-bottom-action pt-3 mt-3 border-top text-center">
              <Link
                to="/student/training"
                className="btn btn-light btn-sm w-100 fw-semibold text-primary d-inline-flex align-items-center justify-content-center gap-2"
              >
                <span>{tx(`View All Sessions & Deadlines (${items.length})`, `عرض جميع الجلسات والمواعيد (${items.length})`)}</span>
                <i className="fa-solid fa-arrow-right small"></i>
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
