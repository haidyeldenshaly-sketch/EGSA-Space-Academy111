import React from 'react';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function TrainingJourney({
  enrollment,
  attendanceRecord,
  assessments = [],
  evaluationStatus,
  isCertified = false,
}) {
  const { tx, fmtNumber } = useI18n();
  if (!enrollment) return null;

  const isCompleted = enrollment.status === 'Completed';
  const isActive = enrollment.status === 'Active';
  const isUpcoming = enrollment.status === 'Confirmed';

  const pastSessionsCount = attendanceRecord?.sessions?.filter((s) => s.status !== 'Upcoming').length || 0;
  const totalSessions = attendanceRecord?.totalSessions || 5;

  const hasAssessmentsStarted = assessments.some((a) => a.status === 'Completed' || a.status === 'Submitted');
  const allAssessmentsDone = assessments.length > 0 && assessments.every((a) => a.status === 'Completed' || a.status === 'Submitted');

  const evalSubmitted = evaluationStatus?.isCompleted;

  const stages = [
    {
      id: 1,
      title: tx('Enrollment Confirmed', 'تأكيد التسجيل'),
      desc: tx('Application approved and seat confirmed', 'تمت الموافقة على الطلب وتأكيد المقعد'),
      status: 'Completed',
    },
    {
      id: 2,
      title: tx('Training Started', 'بدء التدريب'),
      desc: tx('Cohort inducted into EGSA training track', 'انضمام الدفعة إلى المسار التدريبي بالوكالة'),
      status: isActive || isCompleted ? 'Completed' : 'Upcoming',
    },
    {
      id: 3,
      title: tx('Curriculum & Labs', 'المنهج والمعامل'),
      desc: `${fmtNumber(pastSessionsCount)} ${tx('of', 'من')} ${fmtNumber(totalSessions)} ${tx('sessions logged', 'جلسات مسجلة')}`,
      status: isCompleted ? 'Completed' : isActive ? 'In Progress' : 'Upcoming',
    },
    {
      id: 4,
      title: tx('Technical Assessments', 'التقييمات التقنية'),
      desc: allAssessmentsDone ? tx('All assessments submitted', 'تم تسليم جميع التقييمات') : hasAssessmentsStarted ? tx('Assessments underway', 'التقييمات قيد التنفيذ') : tx('Scheduled', 'مجدولة'),
      status: isCompleted || allAssessmentsDone ? 'Completed' : hasAssessmentsStarted ? 'In Progress' : 'Upcoming',
    },
    {
      id: 5,
      title: tx('Course Evaluation', 'تقييم الدورة'),
      desc: evalSubmitted ? tx('Feedback submitted', 'تم إرسال التقييم') : tx('Student review and feedback', 'مراجعة الطالب وتقييمه'),
      status: evalSubmitted ? 'Completed' : isCompleted ? 'Action Required' : 'Upcoming',
    },
    {
      id: 6,
      title: tx('EGSA Credential', 'اعتماد الوكالة'),
      desc: isCertified ? tx('Official certificate verified', 'شهادة رسمية موثقة') : tx('Academic board clearance', 'اعتماد المجلس الأكاديمي'),
      status: isCertified ? 'Completed' : 'Upcoming',
    },
  ];

  const statusLabels = {
    Completed: tx('Completed', 'مكتمل'),
    'In Progress': tx('In Progress', 'قيد التنفيذ'),
    'Action Required': tx('Action Required', 'إجراء مطلوب'),
    Upcoming: tx('Upcoming', 'قادم'),
  };

  return (
    <div className="egsa-card p-4 mb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
          <i className="fa-solid fa-timeline text-primary-egsa"></i>
          {tx('Training Mission Lifecycle', 'دورة حياة المسار التدريبي')}
        </h6>
        <span className="badge bg-light text-muted border small">
          {tx('Verified Lifecycle Milestones', 'مراحل المسار المعتمدة')}
        </span>
      </div>

      <div className="row g-2">
        {stages.map((st) => {
          let badgeClass = 'bg-light text-muted border';
          let borderClass = 'border-light-subtle bg-light-subtle';
          let icon = 'fa-circle';

          if (st.status === 'Completed') {
            badgeClass = 'bg-success-subtle text-success border border-success-subtle';
            borderClass = 'border-success-subtle bg-white';
            icon = 'fa-circle-check text-success';
          } else if (st.status === 'In Progress') {
            badgeClass = 'bg-primary text-white';
            borderClass = 'border-primary bg-white shadow-xs';
            icon = 'fa-spinner fa-spin text-primary';
          } else if (st.status === 'Action Required') {
            badgeClass = 'bg-warning text-dark';
            borderClass = 'border-warning bg-white shadow-xs';
            icon = 'fa-triangle-exclamation text-warning';
          }

          return (
            <div key={st.id} className="col-sm-6 col-lg-4">
              <div className={`p-3 border rounded h-100 ${borderClass}`}>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="badge rounded-pill bg-light text-dark border small">
                    {tx('Step', 'المرحلة')} 0{fmtNumber(st.id)}
                  </span>
                  <span className={`badge small ${badgeClass}`}>{statusLabels[st.status] || st.status}</span>
                </div>
                <strong className="text-dark small d-block mb-1">{st.title}</strong>
                <p className="text-muted small mb-0" style={{ fontSize: '0.75rem' }}>
                  {st.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
