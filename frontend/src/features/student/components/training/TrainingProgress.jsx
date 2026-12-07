import React from 'react';
import { ProgressBar } from '../StateComponents';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function TrainingProgress({
  enrollment,
  attendanceRecord,
  assessments = [],
}) {
  const { tx, fmtNumber } = useI18n();
  if (!enrollment) return null;

  const isCompleted = enrollment.status === 'Completed';
  const isUpcoming = enrollment.status === 'Confirmed';

  const course = enrollment.course || {};
  const totalModules = course.modules?.length || course.duration || 5;

  // Session attendance dimensions
  const totalSessions = attendanceRecord?.totalSessions || totalModules;
  const presentSessions = attendanceRecord?.presentSessions || 0;
  const lateSessions = attendanceRecord?.lateSessions || 0;
  const attendedSessions = presentSessions + lateSessions;
  const completedSessionsCount = attendanceRecord?.sessions?.filter((s) => s.status !== 'Upcoming').length || 0;
  const remainingSessions = Math.max(totalSessions - completedSessionsCount, 0);

  // Assessment dimensions
  const totalAssessments = assessments.length;
  const completedAssessments = assessments.filter((a) => a.status === 'Completed' || a.score != null).length;

  // Real progress computation
  let overallPercent = 0;
  if (isCompleted) {
    overallPercent = 100;
  } else if (isUpcoming) {
    overallPercent = 0;
  } else {
    // Active training: combine attended sessions ratio (60%) and assessment completion ratio (40%)
    const sessionRatio = totalSessions > 0 ? completedSessionsCount / totalSessions : 0;
    const assessmentRatio = totalAssessments > 0 ? completedAssessments / totalAssessments : 0;
    overallPercent = Math.min(Math.round((sessionRatio * 0.6 + assessmentRatio * 0.4) * 100), 95);
  }

  // Attendance rate
  const attendanceRate = attendanceRecord?.percentage ?? (completedSessionsCount > 0 ? 100 : 0);

  return (
    <div className="egsa-card p-4 mb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
          <i className="fa-solid fa-chart-line text-primary-egsa"></i>
          {tx('Training Mission Progress Telemetry', 'مؤشرات تقدم المسار التدريبي')}
        </h6>
        <span className="badge bg-light text-dark border px-3 py-1">
          {tx('Overall:', 'الإجمالي:')} <strong className="text-primary-egsa fs-6">{fmtNumber(overallPercent)}%</strong>
        </span>
      </div>

      <div className="mb-4">
        <ProgressBar percent={overallPercent} height={10} />
      </div>

      {/* 4 Metric Dimension Cards */}
      <div className="row g-3">
        {/* Dimension 1: Curriculum Modules */}
        <div className="col-sm-6 col-lg-3">
          <div className="p-3 border rounded bg-light-subtle h-100">
            <div className="text-muted small mb-1 d-flex align-items-center gap-1">
              <i className="fa-solid fa-layer-group text-primary-egsa"></i>
              {tx('Curriculum Modules', 'وحدات المنهج')}
            </div>
            <div className="fs-5 fw-bold text-dark">
              {fmtNumber(isCompleted ? totalModules : Math.min(completedSessionsCount, totalModules))}{' '}
              <span className="text-muted fs-6 fw-normal">/ {fmtNumber(totalModules)} {tx('Days', 'أيام')}</span>
            </div>
            <small className="text-muted d-block mt-1">
              {remainingSessions > 0 && !isCompleted ? `${fmtNumber(remainingSessions)} ${tx('modules remaining', 'وحدات متبقية')}` : tx('Full syllabus covered', 'تمت تغطية المنهج بالكامل')}
            </small>
          </div>
        </div>

        {/* Dimension 2: Training Sessions */}
        <div className="col-sm-6 col-lg-3">
          <div className="p-3 border rounded bg-light-subtle h-100">
            <div className="text-muted small mb-1 d-flex align-items-center gap-1">
              <i className="fa-regular fa-calendar-check text-secondary-egsa"></i>
              {tx('Training Sessions', 'الجلسات التدريبية')}
            </div>
            <div className="fs-5 fw-bold text-dark">
              {fmtNumber(isCompleted ? totalSessions : completedSessionsCount)}{' '}
              <span className="text-muted fs-6 fw-normal">/ {fmtNumber(totalSessions)} {tx('Sessions', 'جلسات')}</span>
            </div>
            <small className="text-muted d-block mt-1">
              {fmtNumber(attendedSessions)} {tx('logged attendances', 'حضور مسجل')}
            </small>
          </div>
        </div>

        {/* Dimension 3: Attendance Rate */}
        <div className="col-sm-6 col-lg-3">
          <div className="p-3 border rounded bg-light-subtle h-100">
            <div className="text-muted small mb-1 d-flex align-items-center gap-1">
              <i className="fa-solid fa-user-check text-success"></i>
              {tx('Session Attendance', 'حضور الجلسات')}
            </div>
            <div className="fs-5 fw-bold text-dark">
              {fmtNumber(attendanceRate)}%
            </div>
            <small className="text-muted d-block mt-1">
              {completedSessionsCount > 0 ? `${fmtNumber(presentSessions)} ${tx('present', 'حاضر')}، ${fmtNumber(lateSessions)} ${tx('late', 'متأخر')}` : tx('Awaiting first session', 'في انتظار أول جلسة')}
            </small>
          </div>
        </div>

        {/* Dimension 4: Assessments & Quizzes */}
        <div className="col-sm-6 col-lg-3">
          <div className="p-3 border rounded bg-light-subtle h-100">
            <div className="text-muted small mb-1 d-flex align-items-center gap-1">
              <i className="fa-solid fa-list-check text-accent-egsa"></i>
              {tx('Assessments', 'التقييمات')}
            </div>
            <div className="fs-5 fw-bold text-dark">
              {fmtNumber(completedAssessments)}{' '}
              <span className="text-muted fs-6 fw-normal">/ {fmtNumber(totalAssessments)} {tx('Submitted', 'مسلمة')}</span>
            </div>
            <small className="text-muted d-block mt-1">
              {totalAssessments - completedAssessments > 0
                ? `${fmtNumber(totalAssessments - completedAssessments)} ${tx('remaining tasks', 'مهام متبقية')}`
                : tx('All milestones completed', 'تم إكمال جميع المهام')}
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
