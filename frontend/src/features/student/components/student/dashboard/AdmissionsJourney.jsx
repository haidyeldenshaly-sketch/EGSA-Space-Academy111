import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../../shared/i18n/I18nContext.jsx';

/**
 * Admissions Journey Section for Egyptian Space Agency Dashboard.
 * Displays the real admissions pipeline lifecycle for the student's active application.
 */
export default function AdmissionsJourney({ application }) {
  const { tx, fmtDate, fmtNumber, isAr } = useI18n();
  const arrowIcon = isAr ? 'fa-arrow-left' : 'fa-arrow-right';

  const statusText = (s) => {
    const map = {
      Submitted: tx('Submitted', 'تم التقديم'),
      'Under Review': tx('Under Review', 'قيد المراجعة'),
      'Manual Review': tx('Manual Review', 'مراجعة يدوية'),
      'Readiness Required': tx('Readiness Required', 'يتطلب تقييم الجاهزية'),
      Accepted: tx('Accepted', 'مقبول'),
      'Eligible - Payment Pending': tx('Eligible - Payment Pending', 'مؤهل - بانتظار الدفع'),
      Waitlisted: tx('Waitlisted', 'قائمة الانتظار'),
      Confirmed: tx('Confirmed', 'مؤكد'),
      Enrolled: tx('Enrolled', 'مسجل'),
      Rejected: tx('Rejected', 'مرفوض'),
    };
    return map[s] || s;
  };

  if (!application) {
    return (
      <div className="egsa-institutional-card mb-4" aria-labelledby="admissions-heading">
        <div className="card-header-clean">
          <div className="d-flex align-items-center gap-2">
            <span className="card-header-icon-pill">
              <i className="fa-solid fa-clipboard-check text-secondary-egsa"></i>
            </span>
            <div>
              <span className="card-overline">{tx('Admissions & Enrollment', 'القبول والتسجيل')}</span>
              <h2 id="admissions-heading" className="card-heading-title">{tx('Admissions Pipeline Journey', 'مسار إجراءات القبول')}</h2>
            </div>
          </div>
          <Link to="/student/programs" className="clean-action-link">
            {tx('Explore Programs', 'استكشاف البرامج')} <i className={`fa-solid ${arrowIcon} ms-1`}></i>
          </Link>
        </div>
        <div className="empty-training-state py-4 text-center">
          <div className="empty-state-icon-circle">
            <i className="fa-solid fa-file-signature"></i>
          </div>
          <h3 className="empty-state-title">{tx('No Active Application in Pipeline', 'لا توجد طلبات نشطة حالياً')}</h3>
          <p className="empty-state-description">
            {tx(
              'You currently have no applications undergoing admissions review. Select a specialized space technology program to initiate your admissions trajectory.',
              'ليس لديك أي طلبات قيد المراجعة حالياً. اختر برنامجاً متخصصاً في تكنولوجيا الفضاء لبدء مسار التقديم.'
            )}
          </p>
          <Link to="/student/programs" className="btn btn-outline-primary btn-sm px-3 mt-2">
            <i className="fa-solid fa-compass me-1"></i> {tx('View Available Programs', 'عرض البرامج المتاحة')}
          </Link>
        </div>
      </div>
    );
  }

  const { status, referenceNumber, course, cohort, createdAt } = application;
  const courseTitle = course?.title || tx('Space Academy Course', 'مساق أكاديمية الفضاء');
  const cohortName = cohort?.name || tx('Upcoming Cohort', 'الدفعة القادمة');

  // Map 5 formal admissions pipeline milestones
  // 1. Application Submitted
  // 2. Readiness / Eligibility
  // 3. Review & Seat Allocation
  // 4. Payment & Tuition
  // 5. Enrolled in Cohort

  const isRejected = status === 'Rejected';
  const isWaitlisted = status === 'Waitlisted';

  // Derive step states based on actual backend status
  const getStepStatus = (stepIndex) => {
    if (isRejected) {
      return stepIndex === 0 ? 'completed' : 'blocked';
    }

    switch (stepIndex) {
      case 0: // Application Submitted
        return 'completed';

      case 1: // Readiness / Eligibility
        if (status === 'Readiness Required') return 'active';
        if (
          ['Accepted', 'Eligible - Payment Pending', 'Confirmed', 'Enrolled'].includes(status)
        )
          return 'completed';
        if (['Submitted', 'Under Review'].includes(status)) return 'in_progress';
        return 'upcoming';

      case 2: // Review & Seat Allocation
        if (['Under Review', 'Manual Review'].includes(status)) return 'active';
        if (['Accepted', 'Eligible - Payment Pending', 'Confirmed', 'Enrolled'].includes(status))
          return 'completed';
        return 'upcoming';

      case 3: // Payment & Tuition
        if (['Accepted', 'Eligible - Payment Pending'].includes(status)) return 'active';
        if (['Confirmed', 'Enrolled'].includes(status)) return 'completed';
        return 'upcoming';

      case 4: // Enrolled in Cohort
        if (['Confirmed', 'Enrolled'].includes(status)) return 'completed';
        return 'upcoming';

      default:
        return 'upcoming';
    }
  };

  const steps = [
    { label: tx('Application Submitted', 'تم تقديم الطلب'), sublabel: tx('Form & Documents', 'النموذج والمستندات') },
    { label: tx('Readiness & Eligibility', 'الجاهزية والأهلية'), sublabel: tx('Diagnostic Gate', 'التقييم المبدئي') },
    { label: tx('Seat Allocation', 'تخصيص المقعد'), sublabel: tx('Committee Review', 'مراجعة اللجنة') },
    { label: tx('Payment & Settle', 'الدفع والسداد'), sublabel: tx('Tuition Confirmation', 'تأكيد الرسوم') },
    { label: tx('Cohort Enrollment', 'التسجيل بالدفعة'), sublabel: tx('Active Admission', 'قبول نشط') },
  ];

  return (
    <div className="egsa-institutional-card mb-4" aria-labelledby="admissions-heading">
      <div className="card-header-clean">
        <div className="d-flex align-items-center gap-2">
          <span className="card-header-icon-pill">
            <i className="fa-solid fa-clipboard-check text-secondary-egsa"></i>
          </span>
          <div>
            <span className="card-overline">{tx('Admissions Trajectory', 'مسار القبول')}</span>
            <h2 id="admissions-heading" className="card-heading-title">{tx('Application Pipeline Status', 'حالة مسار الطلب')}</h2>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <span className="application-ref-tag">
            {referenceNumber || 'EGSA-APP'}
          </span>
          <Link
            to={`/student/applications/${application._id}`}
            className="clean-action-link"
          >
            {tx('Full Details', 'التفاصيل الكاملة')} <i className={`fa-solid ${arrowIcon} ms-1`}></i>
          </Link>
        </div>
      </div>

      {/* Program Summary Strip */}
      <div className="application-strip-summary">
        <div>
          <span className="strip-label">{tx('Program Applied:', 'البرنامج المتقدم إليه:')}</span>
          <span className="strip-value">{courseTitle}</span>
          <span className="strip-cohort">({cohortName})</span>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="text-muted small">
            {tx('Submitted:', 'تاريخ التقديم:')} {fmtDate(createdAt)}
          </span>
          <span className={`status-badge-institutional status-${status.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}>
            {statusText(status)}
          </span>
        </div>
      </div>

      {/* 5-Step Visual Stepper */}
      <div className="pipeline-stepper-container">
        <div className="pipeline-steps-wrapper">
          {steps.map((step, idx) => {
            const stepState = getStepStatus(idx);
            return (
              <div key={idx} className={`pipeline-step-node state-${stepState}`}>
                <div className="pipeline-node-indicator">
                  {stepState === 'completed' ? (
                    <i className="fa-solid fa-check"></i>
                  ) : stepState === 'active' ? (
                    <i className={`fa-solid ${isAr ? 'fa-arrow-left-long' : 'fa-arrow-right-long'}`}></i>
                  ) : stepState === 'blocked' ? (
                    <i className="fa-solid fa-xmark"></i>
                  ) : (
                    <span>{fmtNumber(idx + 1)}</span>
                  )}
                </div>
                <div className="pipeline-node-info">
                  <span className="pipeline-node-label">{step.label}</span>
                  <span className="pipeline-node-sublabel d-none d-md-block">
                    {stepState === 'completed'
                      ? tx('Fulfilled', 'مكتمل')
                      : stepState === 'active'
                      ? tx('Current Action', 'الإجراء الحالي')
                      : stepState === 'blocked'
                      ? tx('Halted', 'متوقف')
                      : tx('Upcoming', 'قادم')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Next Action Callout based on status */}
      <div className="pipeline-action-callout">
        {status === 'Readiness Required' ? (
          <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3">
            <div>
              <div className="callout-title text-warning">
                <i className="fa-solid fa-pen-to-square me-2"></i>
                {tx('Prerequisite Technical Assessment Required', 'التقييم التقني المسبق مطلوب')}
              </div>
              <div className="callout-desc">
                {tx(
                  'Complete the 10-question technical diagnostic for this program to qualify for committee review.',
                  'أكمل الاختبار التشخيصي التقني المكون من 10 أسئلة لهذا البرنامج للتأهل لمراجعة اللجنة.'
                )}
              </div>
            </div>
            <Link
              to={`/student/readiness/start?courseId=${course?._id}`}
              className="btn btn-warning btn-sm px-3 fw-bold text-dark flex-shrink-0"
            >
              {tx('Start Readiness Assessment', 'بدء تقييم الجاهزية')} <i className={`fa-solid ${arrowIcon} ms-1`}></i>
            </Link>
          </div>
        ) : status === 'Accepted' || status === 'Eligible - Payment Pending' ? (
          <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3">
            <div>
              <div className="callout-title text-success">
                <i className="fa-solid fa-circle-check me-2"></i>
                {tx('Admissions Accepted — Settle Tuition & Confirm Seat', 'تم قبول الطلب — سدد الرسوم وأكد المقعد')}
              </div>
              <div className="callout-desc">
                {tx(
                  'Your application has been accepted. Select your logistics package and complete payment to finalize cohort enrollment.',
                  'تم قبول طلبك. اختر باقتك وأكمل السداد لإتمام التسجيل بالدفعة.'
                )}
              </div>
            </div>
            <Link
              to="/student/payments"
              className="btn btn-accent btn-sm px-3 fw-bold flex-shrink-0"
            >
              <i className="fa-solid fa-credit-card me-1"></i> {tx('Proceed to Payment', 'المتابعة للدفع')}
            </Link>
          </div>
        ) : isRejected ? (
          <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3">
            <div>
              <div className="callout-title text-danger">
                <i className="fa-solid fa-circle-xmark me-2"></i>
                {tx('Application Status: Not Accepted for Current Cycle', 'حالة الطلب: غير مقبول للدورة الحالية')}
              </div>
              <div className="callout-desc">
                {application.rejectionReason ||
                  tx(
                    'The program capacity has reached its limit or admissions criteria were not met. You are invited to explore alternative tracks.',
                    'وصل البرنامج إلى حده الأقصى من السعة أو لم تستوفِ معايير القبول. ندعوك لاستكشاف المسارات البديلة.'
                  )}
              </div>
            </div>
            <Link to="/student/programs" className="btn btn-outline-primary btn-sm flex-shrink-0">
              {tx('Browse Other Programs', 'تصفح برامج أخرى')}
            </Link>
          </div>
        ) : (
          <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3">
            <div>
              <div className="callout-title text-primary-egsa">
                <i className="fa-solid fa-clock-rotate-left me-2"></i>
                {tx('Application Under Active Committee Review', 'الطلب قيد المراجعة النشطة للجنة')}
              </div>
              <div className="callout-desc">
                {tx(
                  'The Egyptian Space Agency admissions board is evaluating submitted academic credentials. No student action is needed at this time.',
                  'تقوم لجنة القبول في وكالة الفضاء المصرية بتقييم المؤهلات المقدمة. لا يلزم اتخاذ أي إجراء منك في الوقت الحالي.'
                )}
              </div>
            </div>
            <Link
              to={`/student/applications/${application._id}`}
              className="btn btn-outline-primary btn-sm flex-shrink-0"
            >
              {tx('View Application Details', 'عرض تفاصيل الطلب')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
