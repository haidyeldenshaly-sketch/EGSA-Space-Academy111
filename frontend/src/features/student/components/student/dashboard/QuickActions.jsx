import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../../shared/i18n/I18nContext.jsx';

/**
 * Refined Quick Actions Grid for Egyptian Space Agency Dashboard.
 * Displays state-aware action tiles with Font Awesome icons, titles, and descriptions.
 */
export default function QuickActions({
  hasActiveEnrollment = false,
  hasActiveApplication = false,
  hasPendingPayment = false,
  hasPendingReadiness = false,
  currentApplicationId,
  readinessCourseId,
}) {
  const { tx } = useI18n();
  const actions = [];

  // 1. High priority state-based actions
  if (hasPendingPayment) {
    actions.push({
      id: 'pay',
      title: tx('Make Tuition Payment', 'سداد رسوم البرنامج'),
      description: tx('Select logistics package and complete payment', 'اختر باقة الحضور وأكمل السداد'),
      icon: 'fa-credit-card',
      link: '/student/payments',
      priority: true,
      badge: tx('Required', 'مطلوب'),
    });
  }

  if (hasPendingReadiness) {
    actions.push({
      id: 'readiness',
      title: tx('Complete Readiness Test', 'إتمام اختبار الجاهزية'),
      description: tx('Fulfill prerequisite technical diagnostic', 'أكمل التقييم الفني المبدئي المطلوب'),
      icon: 'fa-pen-to-square',
      link: `/student/readiness/start?courseId=${readinessCourseId}`,
      priority: true,
      badge: tx('Action Needed', 'إجراء مطلوب'),
    });
  }

  if (hasActiveEnrollment) {
    actions.push({
      id: 'training',
      title: tx('My Enrolled Training', 'تدريبي المسجل'),
      description: tx('Access active coursework, syllabus, and dates', 'استعرض المحتوى والمنهج والمواعيد النشطة'),
      icon: 'fa-graduation-cap',
      link: '/student/training',
    });
    actions.push({
      id: 'attendance',
      title: tx('Attendance Records', 'سجل الحضور'),
      description: tx('Audit session presence & qualification status', 'تابع حضور الجلسات وحالة الاستيفاء'),
      icon: 'fa-calendar-check',
      link: '/student/attendance',
    });
    actions.push({
      id: 'assessments',
      title: tx('Assessments & Labs', 'التكليفات والمعامل'),
      description: tx('Review technical quizzes and capstone submissions', 'استعرض الاختبارات وتسليمات المشاريع'),
      icon: 'fa-list-check',
      link: '/student/assessments',
    });
    actions.push({
      id: 'evaluation',
      title: tx('Course Evaluation', 'تقييم البرنامج'),
      description: tx('Submit mandatory feedback for certificate release', 'أكمل التقييم لإتاحة إصدار الشهادة'),
      icon: 'fa-star-half-stroke',
      link: '/student/evaluation',
    });
  }

  // 2. Foundation Actions always relevant
  actions.push({
    id: 'programs',
    title: tx('Explore Space Programs', 'استكشاف البرامج الفضائية'),
    description: tx('Browse EGSA aerospace & satellite engineering curriculum', 'تصفح مناهج هندسة الفضاء والأقمار الصناعية'),
    icon: 'fa-compass',
    link: '/student/programs',
  });

  if (hasActiveApplication && !hasPendingPayment && !hasPendingReadiness) {
    actions.push({
      id: 'applications',
      title: tx('Track Application Status', 'متابعة حالة الطلب'),
      description: tx('Monitor review progress and admissions milestones', 'تابع تقدم مراجعة طلب الالتحاق'),
      icon: 'fa-file-lines',
      link: currentApplicationId
        ? `/student/applications/${currentApplicationId}`
        : '/student/training?tab=applications',
    });
  }

  actions.push({
    id: 'payments',
    title: tx('Course Payments', 'مدفوعات البرامج'),
    description: tx('Review tuition invoices, receipts, and payment records', 'راجع الفواتير وإيصالات وسجلات السداد'),
    icon: 'fa-credit-card',
    link: '/student/payments',
  });

  actions.push({
    id: 'certificate',
    title: tx('Official Certificates', 'الشهادات الرسمية'),
    description: tx('Request, confirm, and download EGSA credentials', 'اطلب وأكد وحمّل شهاداتك المعتمدة'),
    icon: 'fa-award',
    link: '/student/certificate',
  });

  actions.push({
    id: 'media',
    title: tx('Training Media & Materials', 'مركز التعلم والمواد'),
    description: tx('Access lectures, presentations, and technical documentation', 'تصفح المحاضرات والعروض والوثائق الفنية'),
    icon: 'fa-photo-film',
    link: '/student/media',
  });

  // Limit to top 6 most relevant to avoid visual clutter
  const displayedActions = actions.slice(0, 6);

  return (
    <div className="egsa-institutional-card mb-4" aria-labelledby="quick-actions-heading">
      <div className="card-header-clean">
        <div className="d-flex align-items-center gap-2">
          <span className="card-header-icon-pill">
            <i className="fa-solid fa-bolt-lightning text-primary-egsa"></i>
          </span>
          <div>
            <span className="card-overline">{tx('Portal Navigation', 'التنقل السريع')}</span>
            <h2 id="quick-actions-heading" className="card-heading-title">{tx('Quick Operational Actions', 'إجراءات سريعة')}</h2>
          </div>
        </div>
      </div>

      <div className="quick-actions-grid">
        {displayedActions.map((act) => (
          <Link
            key={act.id}
            to={act.link}
            className={`quick-action-tile ${act.priority ? 'tile-priority' : ''}`}
            title={act.title}
          >
            <div className="tile-icon-box">
              <i className={`fa-solid ${act.icon}`}></i>
            </div>
            <div className="tile-text-box">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                <span className="tile-title">{act.title}</span>
                {act.badge && <span className="tile-priority-badge">{act.badge}</span>}
              </div>
              <p className="tile-desc">{act.description}</p>
            </div>
            <div className="tile-arrow">
              <i className="fa-solid fa-chevron-right"></i>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
