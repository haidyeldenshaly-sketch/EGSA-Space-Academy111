import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../../shared/i18n/I18nContext.jsx';

/**
 * Premium Institutional Statistics Grid for Egyptian Space Agency Dashboard.
 * Displays only authentic backend metrics: Enrolled Courses, Applications, Attendance Rate, Roadmap Progress, Certificates.
 */
export default function DashboardStats({
  enrollmentsCount = 0,
  applicationsCount = 0,
  activeApplicationsCount = 0,
  attendanceData,
  progressPct = 0,
  learningPath,
  certificatesCount = 0,
}) {
  const { tx } = useI18n();
  const attendanceRate = attendanceData?.overallPercentage;
  const isAttendanceQualified = attendanceRate != null && attendanceRate >= 85;

  const stats = [
    {
      id: 'enrolled',
      label: tx('Enrolled Programs', 'البرامج المسجلة'),
      value: enrollmentsCount,
      unit: '',
      status: enrollmentsCount > 0 ? tx('Active Training', 'تدريب نشط') : tx('No Active Cycles', 'لا توجد دورات نشطة'),
      statusClass: enrollmentsCount > 0 ? 'status-positive' : 'status-neutral',
      icon: 'fa-graduation-cap',
      link: '/student/training',
    },
    {
      id: 'applications',
      label: tx('Applications', 'طلبات الالتحاق'),
      value: applicationsCount,
      unit: '',
      status:
        activeApplicationsCount > 0
          ? `${activeApplicationsCount} ${tx('in Review', 'قيد المراجعة')}`
          : applicationsCount > 0
          ? tx('History Logged', 'سجل مكتمل')
          : tx('None Submitted', 'لم يُقدم بعد'),
      statusClass: activeApplicationsCount > 0 ? 'status-active' : 'status-neutral',
      icon: 'fa-file-lines',
      link: '/student/training?tab=applications',
    },
    {
      id: 'attendance',
      label: tx('Attendance Rate', 'نسبة الحضور'),
      value: attendanceRate != null ? attendanceRate : '—',
      unit: attendanceRate != null ? '%' : '',
      status:
        attendanceRate != null
          ? isAttendanceQualified
            ? tx('Qualified (≥85%)', 'مستوفى (≥85%)')
            : tx('Below 85% Gate', 'أقل من الحد الأدنى 85%')
          : tx('Awaiting Records', 'بانتظار التسجيل'),
      statusClass:
        attendanceRate != null
          ? isAttendanceQualified
            ? 'status-positive'
            : 'status-warning'
          : 'status-neutral',
      icon: 'fa-calendar-check',
      link: '/student/attendance',
    },
    {
      id: 'roadmap',
      label: tx('Roadmap Progress', 'تقدّم المسار'),
      value: progressPct,
      unit: '%',
      status: learningPath
        ? `${learningPath.completedCount}/${learningPath.totalCourses} ${tx('Modules', 'وحدات')}`
        : tx('Track Pending', 'المسار قيد الإعداد'),
      statusClass: progressPct > 0 ? 'status-positive' : 'status-neutral',
      icon: 'fa-bars-progress',
      link: '/student/learning-path',
    },
    {
      id: 'certificates',
      label: tx('Credentials Issued', 'الشهادات الصادرة'),
      value: certificatesCount,
      unit: '',
      status: certificatesCount > 0 ? tx('Verified Credentials', 'شهادات موثقة') : tx('In Progress', 'قيد التجهيز'),
      statusClass: certificatesCount > 0 ? 'status-gold' : 'status-neutral',
      icon: 'fa-award',
      link: '/student/certificate',
    },
  ];

  return (
    <section className="dashboard-stats-grid mb-4" aria-label={tx('Academic & Training Key Metrics', 'مؤشرات الأداء الأكاديمي والتدريبي')}>
      {stats.map((stat, idx) => (
        <Link
          key={stat.id}
          to={stat.link}
          className="dashboard-stat-card"
          style={{ animationDelay: `${idx * 60}ms` }}
          title={`View ${stat.label}`}
        >
          <div className="stat-card-header">
            <span className="stat-card-label">{stat.label}</span>
            <div className="stat-card-icon-wrap">
              <i className={`fa-solid ${stat.icon}`}></i>
            </div>
          </div>

          <div className="stat-card-body">
            <div className="stat-card-value">
              {stat.value}
              {stat.unit && <span className="stat-card-unit">{stat.unit}</span>}
            </div>
            <div className={`stat-card-status ${stat.statusClass}`}>
              <span className="status-dot-sm"></span>
              <span>{stat.status}</span>
            </div>
          </div>
        </Link>
      ))}
    </section>
  );
}
