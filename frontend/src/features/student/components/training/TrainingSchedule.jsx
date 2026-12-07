import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function TrainingSchedule({ attendanceRecord, course }) {
  const { tx, fmtDate, fmtNumber, isAr } = useI18n();
  const sessions = attendanceRecord?.sessions || [];

  const statusLabels = {
    Present: tx('Present', 'حاضر'),
    Late: tx('Late', 'متأخر'),
    Absent: tx('Absent', 'غائب'),
    Excused: tx('Excused', 'بعذر'),
    Upcoming: tx('Upcoming', 'قادمة'),
  };

  if (sessions.length === 0) {
    return (
      <div className="egsa-card p-4 mb-4">
        <h6 className="fw-bold text-dark mb-2 d-flex align-items-center gap-2">
          <i className="fa-regular fa-calendar-days text-primary-egsa"></i>
          {tx('Cohort Training Schedule', 'الجدول التدريبي للدفعة')}
        </h6>
        <p className="text-muted small mb-0">
          {tx(
            'Official session timetable will be confirmed once cohort onboarding is finalized by the Space Academy registrar.',
            'سيتم تأكيد الجدول الزمني الرسمي للجلسات فور الانتهاء من تسجيل الدفعة بواسطة مسجل أكاديمية الفضاء.'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="egsa-card p-4 mb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
          <i className="fa-regular fa-calendar-days text-primary-egsa"></i>
          {tx('Cohort Session Schedule & Agendas', 'جدول جلسات الدفعة والمحاور')}
        </h6>
        <Link to="/student/attendance" className="small text-decoration-none">
          {tx('Full Attendance Logs', 'سجل الحضور الكامل')} <i className={`fa-solid ${isAr ? 'fa-chevron-left' : 'fa-chevron-right'} small`}></i>
        </Link>
      </div>

      <div className="d-flex flex-column gap-2">
        {sessions.map((s) => {
          const isUpcoming = s.status === 'Upcoming';
          const isPast = !isUpcoming;

          const dateFormatted = s.date
            ? fmtDate(s.date, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })
            : tx('Date TBA', 'يُحدد لاحقاً');

          return (
            <div
              key={s.sessionNumber}
              className={`p-3 border rounded d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2 ${
                isUpcoming ? 'bg-light-subtle' : 'bg-white'
              }`}
            >
              <div className="d-flex align-items-start gap-3">
                <span
                  className="badge bg-light text-primary-egsa border rounded-pill mt-1"
                  style={{ minWidth: '70px', textAlign: 'center' }}
                >
                  {tx('Day', 'اليوم')} {fmtNumber(s.sessionNumber)}
                </span>

                <div>
                  <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                    <strong className="text-dark small">{s.title}</strong>
                    {s.focus && (
                      <span className="badge bg-light text-secondary-egsa border" style={{ fontSize: '0.7rem' }}>
                        {s.focus}
                      </span>
                    )}
                  </div>
                  <div className="d-flex flex-wrap gap-3 text-muted small" style={{ fontSize: '0.8rem' }}>
                    <span><i className="fa-regular fa-calendar me-1 text-primary-egsa"></i>{dateFormatted}</span>
                    <span><i className="fa-regular fa-clock me-1 text-primary-egsa"></i>{s.time}</span>
                    <span><i className="fa-solid fa-location-dot me-1 text-primary-egsa"></i>{s.location}</span>
                  </div>
                </div>
              </div>

              <div className="align-self-end align-self-md-center">
                <span
                  className={`badge px-2 py-1 small ${
                    s.status === 'Present'
                      ? 'bg-success-subtle text-success border border-success-subtle'
                      : s.status === 'Late'
                      ? 'bg-warning-subtle text-warning border border-warning-subtle'
                      : s.status === 'Absent'
                      ? 'bg-danger-subtle text-danger border border-danger-subtle'
                      : 'bg-light text-muted border'
                  }`}
                >
                  {s.status === 'Present' && <i className="fa-solid fa-check me-1 small"></i>}
                  {statusLabels[s.status] || s.status}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
