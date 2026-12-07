import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { applicationService } from '../../services/cycleServices';
import { LoadingState, ErrorState, StatusBadge, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export function computeAdmissionsPipeline(application, i18n = {}) {
  if (!application) return [];

  const tx = i18n.tx || ((en) => en);
  const fmtDate = i18n.fmtDate || ((d) => (d ? new Date(d).toLocaleDateString() : '—'));
  const fmtNumber = i18n.fmtNumber || ((n) => Number(n ?? 0).toLocaleString());
  const currencyLabel = tx('EGP', 'ج.م');

  const course = application.course || {};
  const cohort = application.cohort || {};
  const readiness = application.readinessAttempt || null;
  const invoice = application.invoice || null;
  const enrollment = application.enrollment || null;
  const status = application.status || 'Draft';
  const fit = application.fitResultSnapshot || null;

  // 1. Application Submitted Step
  const step1 = {
    key: 'Submitted',
    label: tx('Application Submitted', 'تم تقديم الطلب'),
    state: 'completed',
    statusText: tx('Completed', 'مكتمل'),
    subtitle: `${tx('Application registered ref:', 'مرجع الطلب المسجل:')} ${application.referenceNumber || application._id?.slice(-6)?.toUpperCase()}`,
    date: application.submittedAt || application.createdAt,
    action: null,
  };

  // 2. Readiness / Eligibility Step
  const isDirectPermitted = course.directEnrollmentPermitted !== false;
  const isPrereqBlocked =
    fit?.result === 'Foundation Required' ||
    fit?.result === 'Not Eligible';

  const isFoundationRecommended =
    status === 'Foundation Recommended' ||
    readiness?.outcome === 'FOUNDATION_REQUIRED' ||
    readiness?.outcome === 'FOUNDATION_RECOMMENDED';

  const isReadinessCompleted =
    application.eligibilityStatus === 'Eligible' ||
    (readiness && readiness.status === 'Submitted' && !isFoundationRecommended);

  const isReadinessInProgress =
    application.eligibilityStatus === 'In Progress' ||
    (readiness && readiness.status === 'InProgress');

  let step2;
  if (isPrereqBlocked) {
    step2 = {
      key: 'Readiness',
      label: tx('Readiness / Eligibility', 'الجاهزية / الأهلية'),
      state: 'blocked',
      statusText: tx('Prerequisite Required', 'يتطلب متطلباً مسبقاً'),
      subtitle: tx('Prerequisite academic courses required prior to enrollment', 'يلزم إتمام المساقات الأكاديمية التمهيدية قبل التسجيل'),
      action: {
        label: tx('Review Prerequisite Requirements', 'مراجعة المتطلبات المسبقة'),
        to: `/student/courses/${course._id}/fit`,
        variant: 'outline-warning',
        icon: 'fa-solid fa-triangle-exclamation',
      },
    };
  } else if (isFoundationRecommended) {
    step2 = {
      key: 'Readiness',
      label: tx('Readiness / Eligibility', 'الجاهزية / الأهلية'),
      state: 'warning',
      statusText: isDirectPermitted
        ? tx('Foundation Recommended (Advisory)', 'موصى بمسار تأسيسي (استشاري)')
        : tx('Foundation Required', 'يتطلب مساراً تأسيسياً'),
      subtitle: readiness?.score != null
        ? tx(
            `Readiness score: ${readiness.score}% — Academic prerequisites met. Foundational review advised.`,
            `درجة الجاهزية: ${readiness.score}% — المتطلبات الأكاديمية مستوفاة. يُنصح بالمراجعة التأسيسية.`
          )
        : tx('Foundational review advised prior to specialization.', 'يُنصح بالمراجعة التأسيسية قبل الالتحاق بالتخصص.'),
      action: {
        label: tx('Review Foundation Request', 'مراجعة التوصية التأسيسية'),
        to: `/student/applications/${application._id}/foundation`,
        variant: 'outline-warning',
        icon: 'fa-solid fa-graduation-cap',
      },
    };
  } else if (isReadinessCompleted) {
    step2 = {
      key: 'Readiness',
      label: tx('Readiness / Eligibility', 'الجاهزية / الأهلية'),
      state: 'completed',
      statusText: tx('Completed / Eligible', 'مكتمل / مؤهل'),
      subtitle: readiness?.score != null
        ? tx(
            `Readiness passed: ${readiness.score}% score (${readiness.outcome?.replace(/_/g, ' ') || 'READY'})`,
            `اجتاز الجاهزية: درجة ${readiness.score}%`
          )
        : tx('Eligibility requirements satisfied', 'تم استيفاء متطلبات الأهلية'),
      action: null,
    };
  } else if (isReadinessInProgress) {
    step2 = {
      key: 'Readiness',
      label: tx('Readiness / Eligibility', 'الجاهزية / الأهلية'),
      state: 'current',
      statusText: tx('In Progress', 'قيد التقدم'),
      subtitle: tx('Readiness assessment session in progress', 'جلسة تقييم الجاهزية جارية حالياً'),
      action: {
        label: tx('Continue Readiness Assessment', 'متابعة تقييم الجاهزية'),
        to: `/student/readiness/start?courseId=${course._id}`,
        variant: 'primary',
        icon: 'fa-solid fa-pen-to-square',
      },
    };
  } else {
    // Not started yet
    step2 = {
      key: 'Readiness',
      label: tx('Readiness / Eligibility', 'الجاهزية / الأهلية'),
      state: isDirectPermitted ? 'completed' : 'current',
      statusText: isDirectPermitted ? tx('Optional / Direct Entry', 'اختياري / قبول مباشر') : tx('Action Required', 'إجراء مطلوب'),
      subtitle: isDirectPermitted
        ? tx('Diagnostic assessment is optional. Direct entry permitted.', 'التقييم التشخيصي اختياري. التسجيل المباشر متاح.')
        : tx('Complete readiness pre-test to qualify for seat review', 'أكمل الاختبار المبدئي للجاهزية للتأهل لمراجعة المقعد'),
      action: isDirectPermitted ? null : {
        label: tx('Complete Readiness / Eligibility', 'إكمال الجاهزية / الأهلية'),
        to: `/student/readiness/start?courseId=${course._id}`,
        variant: 'primary',
        icon: 'fa-solid fa-pen-to-square',
      },
    };
  }

  // 3. Review & Seat Allocation Step
  let step3;
  if (isPrereqBlocked) {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'blocked',
      statusText: tx('Not Available', 'غير متاح'),
      subtitle: tx('Seat allocation locked due to prerequisite requirements', 'تم قفل تخصيص المقعد بسبب المتطلبات المسبقة'),
      action: null,
    };
  } else if (status === 'Foundation Recommended') {
    if (isDirectPermitted) {
      step3 = {
        key: 'Review',
        label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
        state: 'current',
        statusText: tx('Direct Admission Available', 'القبول المباشر متاح'),
        subtitle: tx('Direct enrollment permitted. You may proceed directly to seat reservation and tuition payment.', 'التسجيل المباشر مسموح. يمكنك المتابعة مباشرة لحجز المقعد وسداد الرسوم.'),
        action: {
          label: tx('Enroll & Pay Now', 'سجّل وادفع الآن'),
          to: `/student/payments?applicationId=${application._id}`,
          variant: 'primary',
          icon: 'fa-solid fa-credit-card',
        },
      };
    } else {
      step3 = {
        key: 'Review',
        label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
        state: 'blocked',
        statusText: tx('Not Available', 'غير متاح'),
        subtitle: tx('Seat allocation awaiting prerequisite foundation completion', 'تخصيص المقعد بانتظار إكمال المسار التأسيسي'),
        action: null,
      };
    }
  } else if (!isReadinessCompleted && !isDirectPermitted) {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'locked',
      statusText: tx('Upcoming milestone', 'مرحلة قادمة'),
      subtitle: tx('Locked — Complete Readiness / Eligibility first', 'مقفل — أكمل الجاهزية / الأهلية أولاً'),
      action: null,
    };
  } else if (status === 'Rejected') {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'blocked',
      statusText: tx('Application Rejected', 'الطلب مرفوض'),
      subtitle: application.rejectionReason || tx('Application not accepted for this training intake', 'لم يتم قبول الطلب لهذه الدورة التدريبية'),
      action: null,
    };
  } else if (status === 'Waitlisted') {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'warning',
      statusText: tx('Waitlisted', 'قائمة الانتظار'),
      subtitle: tx(
        `Position #${application.waitlistPosition || 1} on waitlist. Awaiting seat availability.`,
        `الترتيب #${fmtNumber(application.waitlistPosition || 1)} في قائمة الانتظار. بانتظار توفر مقعد.`
      ),
      action: null,
    };
  } else if (['Submitted', 'Under Review', 'Manual Review'].includes(status)) {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'current',
      statusText: tx('Under Review', 'قيد المراجعة'),
      subtitle: tx('Academic Committee reviewing application and allocating seats', 'تقوم اللجنة الأكاديمية بمراجعة الطلب وتخصيص المقاعد'),
      action: null,
    };
  } else if (['Accepted', 'Eligible - Payment Pending', 'Confirmed', 'In Progress', 'Completed'].includes(status)) {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'completed',
      statusText: tx('Seat Allocated & Approved', 'تم تخصيص المقعد والقبول'),
      subtitle: `${tx('Approved for cohort:', 'تمت الموافقة للدفعة:')} ${cohort.name || tx('Assigned Cohort', 'الدفعة المخصصة')}`,
      action: null,
    };
  } else {
    step3 = {
      key: 'Review',
      label: tx('Review & Seat Allocation', 'المراجعة وتخصيص المقعد'),
      state: 'locked',
      statusText: tx('Upcoming milestone', 'مرحلة قادمة'),
      subtitle: tx('Awaiting academic evaluation', 'بانتظار التقييم الأكاديمي'),
      action: null,
    };
  }

  // 4. Payment & Confirmation Step
  const isPaid = invoice?.status === 'Paid' || ['Confirmed', 'In Progress', 'Completed'].includes(status);
  let step4;
  if (['Accepted', 'Eligible - Payment Pending'].includes(status)) {
    if (isPaid) {
      step4 = {
        key: 'Payment',
        label: tx('Payment & Confirmation', 'الدفع والتأكيد'),
        state: 'completed',
        statusText: tx('Payment Confirmed', 'تم تأكيد الدفع'),
        subtitle: `${tx('Tuition settled', 'تم سداد الرسوم')} (${fmtNumber(invoice?.amount || 0)} ${invoice?.currency || currencyLabel})`,
        action: null,
      };
    } else {
      step4 = {
        key: 'Payment',
        label: tx('Payment & Confirmation', 'الدفع والتأكيد'),
        state: 'current',
        statusText: tx('Payment Required', 'الدفع مطلوب'),
        subtitle: tx('Seat reserved. Complete payment to confirm official enrollment.', 'تم حجز المقعد. أكمل الدفع لتأكيد التسجيل الرسمي.'),
        action: {
          label: invoice?.status === 'Payment Initiated' ? tx('Continue Payment', 'متابعة الدفع') : tx('Pay Now', 'ادفع الآن'),
          to: `/student/payments?invoiceId=${invoice?._id || (typeof invoice === 'string' ? invoice : '')}&applicationId=${application._id}`,
          variant: 'primary',
          icon: invoice?.status === 'Payment Initiated' ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-credit-card',
        },
      };
    }
  } else if (['Confirmed', 'In Progress', 'Completed'].includes(status) || isPaid) {
    step4 = {
      key: 'Payment',
      label: tx('Payment & Confirmation', 'الدفع والتأكيد'),
      state: 'completed',
      statusText: tx('Payment Confirmed', 'تم تأكيد الدفع'),
      subtitle: `${tx('Tuition settled', 'تم سداد الرسوم')} (${fmtNumber(invoice?.amount || 0)} ${invoice?.currency || currencyLabel})`,
      action: null,
    };
  } else if (status === 'Foundation Recommended' && isDirectPermitted) {
    step4 = {
      key: 'Payment',
      label: tx('Payment & Confirmation', 'الدفع والتأكيد'),
      state: 'upcoming',
      statusText: tx('Available via Direct Enrollment', 'متاح عبر التسجيل المباشر'),
      subtitle: tx('Direct payment open upon seat reservation.', 'الدفع المباشر متاح فور حجز المقعد.'),
      action: null,
    };
  } else {
    step4 = {
      key: 'Payment',
      label: tx('Payment & Confirmation', 'الدفع والتأكيد'),
      state: 'locked',
      statusText: tx('Payment Locked', 'الدفع مقفل'),
      subtitle: tx('Accessible after formal acceptance or direct enrollment selection', 'متاح بعد القبول الرسمي أو اختيار التسجيل المباشر'),
      action: null,
    };
  }

  // 5. Enrolled in Cohort Step
  let step5;
  if (['Confirmed', 'In Progress', 'Completed'].includes(status) || enrollment) {
    step5 = {
      key: 'Enrolled',
      label: tx('Enrolled in Cohort', 'مسجل في الدفعة'),
      state: 'completed',
      statusText: tx('Enrolled in Cohort', 'مسجل في الدفعة'),
      subtitle: `${cohort.name || tx('Training Cohort', 'دفعة التدريب')}${cohort.startDate ? ` • ${tx('Starts', 'يبدأ')} ${fmtDate(cohort.startDate)}` : ''}`,
      action: {
        label: tx('View Training & Schedule', 'عرض التدريب والجدول'),
        to: '/student/training',
        variant: 'secondary',
        icon: 'fa-solid fa-award',
      },
    };
  } else {
    step5 = {
      key: 'Enrolled',
      label: tx('Enrolled in Cohort', 'مسجل في الدفعة'),
      state: 'locked',
      statusText: tx('Upcoming milestone', 'مرحلة قادمة'),
      subtitle: tx('Final enrollment will be confirmed upon payment settlement', 'سيتم تأكيد التسجيل النهائي فور سداد الرسوم'),
      action: null,
    };
  }

  return [step1, step2, step3, step4, step5];
}

export default function ApplicationDetailPage() {
  const { tx, fmtDate, fmtDateTime, fmtNumber, isAr } = useI18n();
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  // Supporting Document state
  const [docFile, setDocFile] = useState(null);
  const [docType, setDocType] = useState('National ID / Passport');
  const [showReplaceDoc, setShowReplaceDoc] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docMessage, setDocMessage] = useState({ text: '', type: '' });
  const [docBlobUrl, setDocBlobUrl] = useState(null);
  const [docViewing, setDocViewing] = useState(false);
  const [docLoadingPreview, setDocLoadingPreview] = useState(false);

  const navigate = useNavigate();

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!docFile) {
      setDocMessage({ text: tx('Please select an image or PDF file to upload.', 'يرجى اختيار ملف صورة أو PDF للرفع.'), type: 'danger' });
      return;
    }
    setUploadingDoc(true);
    setDocMessage({ text: '', type: '' });
    const formData = new FormData();
    formData.append('document', docFile);
    formData.append('documentType', docType);
    try {
      await applicationService.uploadDocument(id, formData);
      setDocMessage({ text: tx('Supporting document uploaded successfully.', 'تم رفع المستند الداعم بنجاح.'), type: 'success' });
      setDocFile(null);
      setShowReplaceDoc(false);
      load();
    } catch (err) {
      setDocMessage({ text: err.response?.data?.message || tx('Failed to upload document.', 'تعذر رفع المستند.'), type: 'danger' });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleOpenDocPreview = async () => {
    setDocViewing(true);
    setDocLoadingPreview(true);
    if (docBlobUrl) {
      URL.revokeObjectURL(docBlobUrl);
      setDocBlobUrl(null);
    }
    try {
      const blob = await applicationService.fetchDocumentBlob(id);
      const url = URL.createObjectURL(blob);
      setDocBlobUrl(url);
    } catch (err) {
      setDocMessage({ text: err.response?.data?.message || tx('Failed to preview document.', 'تعذر معاينة المستند.'), type: 'danger' });
      setDocViewing(false);
    } finally {
      setDocLoadingPreview(false);
    }
  };

  const handleCloseDocPreview = () => {
    if (docBlobUrl) {
      URL.revokeObjectURL(docBlobUrl);
    }
    setDocBlobUrl(null);
    setDocViewing(false);
  };

  const handleDirectEnroll = async () => {
    setEnrolling(true);
    try {
      const res = await applicationService.directEnroll(id);
      const invId = res.invoice?._id || application?.invoice?._id;
      if (invId) {
        navigate(`/student/payments?invoiceId=${invId}&applicationId=${id}`);
      } else {
        navigate(`/student/payments?applicationId=${id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || tx('Failed to process direct enrollment.', 'تعذر معالجة التسجيل المباشر.'));
      setEnrolling(false);
    }
  };

  const load = () => {
    setLoading(true);
    setError('');
    applicationService
      .get(id)
      .then((res) => setApplication(res.data))
      .catch((err) => setError(err.response?.data?.message || tx('Failed to load application.', 'تعذر تحميل الطلب.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleCancelApplication = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      await applicationService.cancel(id);
      setShowCancelModal(false);
      load();
    } catch (err) {
      setCancelError(err.response?.data?.message || tx('Failed to cancel application.', 'تعذر إلغاء الطلب.'));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <LoadingState label={tx('Loading application details…', 'جاري تحميل تفاصيل الطلب...')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!application) return null;

  const currencyLabel = tx('EGP', 'ج.م');
  const proofStatusLabel = (s) => {
    if (s === 'Approved') return tx('Approved', 'مقبول');
    if (s === 'Rejected') return tx('Rejected', 'مرفوض');
    if (s === 'Pending' || s === 'Pending Review') return tx('Pending Review', 'قيد المراجعة');
    return s;
  };

  const course = application.course || {};
  const cohort = application.cohort || {};
  const readiness = application.readinessAttempt || null;
  const fit = application.fitResultSnapshot || null;
  const history = application.statusHistory || [];
  const canCancel = ['Draft', 'Submitted', 'Under Review', 'Manual Review', 'Accepted', 'Eligible - Payment Pending', 'Waitlisted'].includes(application.status);

  return (
    <div>
      <PageHeader
        title={course.title || tx('Application Details', 'تفاصيل الطلب')}
        subtitle={`${tx('Application ID:', 'معرّف الطلب:')} ${application._id}`}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('My Training', 'تدريبي'), to: '/student/training?tab=applications' },
          { label: course.title || tx('Details', 'التفاصيل') },
        ]}
        actions={
          <div className="d-flex gap-2">
            <Link to="/student/training?tab=applications" className="btn btn-outline-secondary btn-sm">
              <i className={`fa-solid ${isAr ? 'fa-arrow-right' : 'fa-arrow-left'} me-1`}></i> {tx('Back to My Training', 'العودة إلى تدريبي')}
            </Link>
            {canCancel && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={() => setShowCancelModal(true)}
              >
                <i className="fa-solid fa-ban me-1"></i> {tx('Cancel Application', 'إلغاء الطلب')}
              </button>
            )}
          </div>
        }
      />

      <div className="row g-4">
        {/* Main Left Column */}
        <div className="col-lg-8">
          {/* Status Header Banner */}
          <div className="egsa-card mb-4 p-4">
            <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 mb-3">
              <div>
                <small className="text-muted text-uppercase fw-bold">{tx('Current Application Status', 'حالة الطلب الحالية')}</small>
                <div className="mt-1">
                  <StatusBadge status={application.status} />
                </div>
              </div>
              <div className="text-sm-end text-muted small">
                <div>{tx('Applied:', 'تاريخ التقديم:')} {fmtDate(application.createdAt)}</div>
                <div>{tx('Last updated:', 'آخر تحديث:')} {fmtDate(application.updatedAt)}</div>
              </div>
            </div>

            {/* Contextual guidance message */}
            <div className="p-3 bg-light rounded border">
              {(application.status === 'Accepted' || application.status === 'Eligible - Payment Pending') && (
                <div>
                  <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 mb-3">
                    <div>
                      <h6 className="fw-bold text-success mb-1">
                        <i className="fa-solid fa-circle-check text-success me-2"></i>
                        {tx('Application Accepted — Complete Payment to Confirm Seat', 'تم قبول الطلب — أكمل الدفع لتأكيد المقعد')}
                      </h6>
                      <p className="text-muted small mb-0">
                        {tx(
                          'Congratulations! Your application has been approved by the EGSA Academic Committee. Please choose your package and complete payment.',
                          'تهانينا! تمت الموافقة على طلبك من قِبل اللجنة الأكاديمية. يرجى اختيار الباقة وإتمام الدفع.'
                        )}
                      </p>
                    </div>
                    <Link to={`/student/payments?applicationId=${application._id}`} className="btn btn-primary btn-sm px-3 mt-2 mt-sm-0">
                      <i className="fa-solid fa-credit-card me-1"></i> {tx('Choose Package & Pay', 'اختر الباقة وادفع')}
                    </Link>
                  </div>

                  {/* Pricing Package Options Preview */}
                  <div className="row g-2 pt-2 border-top">
                    <div className="col-sm-6">
                      <div className="p-2 border rounded bg-white">
                        <div className="small fw-bold text-dark">{tx('Option A: Course Only', 'الخيار أ: المساق فقط')}</div>
                        <div className="fs-6 fw-bold text-primary-egsa">
                          {fmtNumber(course.price || 0)} {course.currency || currencyLabel}
                        </div>
                        <small className="text-muted" style={{ fontSize: '0.75rem' }}>{tx('Self transportation', 'انتقال ذاتي')}</small>
                      </div>
                    </div>
                    <div className="col-sm-6">
                      <div className="p-2 border rounded bg-white">
                        <div className="small fw-bold text-dark">{tx('Option B: Course + Transportation', 'الخيار ب: المساق + الانتقالات')}</div>
                        <div className="fs-6 fw-bold text-success">
                          {fmtNumber((course.price || 0) + (course.transportationPrice != null ? course.transportationPrice : 500))} {course.currency || currencyLabel}
                        </div>
                        <small className="text-muted" style={{ fontSize: '0.75rem' }}>{tx('Includes Agency Shuttle Bus', 'يشمل حافلة الوكالة')}</small>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {application.status === 'Under Review' && (
                <div>
                  <h6 className="fw-bold text-primary-egsa mb-1">
                    <i className="fa-solid fa-clock-rotate-left me-2"></i>
                    {tx('Application Under Review', 'الطلب قيد المراجعة')}
                  </h6>
                  <p className="text-muted small mb-0">
                    {tx(
                      'Your application and eligibility results are currently under review by the EGSA Academic Committee. Decisions and seat allocation are published upon review completion.',
                      'طلبك ونتائج أهليتك قيد المراجعة حالياً لدى اللجنة الأكاديمية. يتم إعلان القرار وتخصيص المقعد فور انتهاء المراجعة.'
                    )}
                  </p>
                </div>
              )}

              {application.status === 'Submitted' && (
                <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
                  <div>
                    <h6 className="fw-bold text-primary-egsa mb-1">
                      <i className="fa-solid fa-file-circle-check me-2"></i>
                      {tx('Application Submitted — Readiness Assessment Required', 'تم تقديم الطلب — تقييم الجاهزية مطلوب')}
                    </h6>
                    <p className="text-muted small mb-0">
                      {tx(
                        'Your application has been registered. Please complete the prerequisite readiness assessment to qualify for seat review.',
                        'تم تسجيل طلبك. يرجى إكمال تقييم الجاهزية المسبق للتأهل لمراجعة المقعد.'
                      )}
                    </p>
                  </div>
                  <Link to={`/student/readiness/start?courseId=${course._id}`} className="btn btn-primary btn-sm px-3 mt-2 mt-sm-0 text-nowrap">
                    <i className="fa-solid fa-pen-to-square me-1"></i> {tx('Start Assessment', 'بدء التقييم')}
                  </Link>
                </div>
              )}

              {application.status === 'Rejected' && (
                <div>
                  <h6 className="fw-bold text-danger mb-1">
                    <i className="fa-solid fa-circle-xmark me-2"></i>
                    {tx('Application Status Update', 'تحديث حالة الطلب')}
                  </h6>
                  <p className="text-muted small mb-2">
                    {tx(
                      'After careful review, we are unable to accept your application for this training intake.',
                      'بعد المراجعة الدقيقة، نعتذر عن عدم إمكانية قبول طلبك لهذه الدورة التدريبية.'
                    )}
                  </p>
                  {application.rejectionReason && (
                    <div className="alert alert-light border small text-dark py-2 px-3 mb-2">
                      <strong>{tx('Reason:', 'السبب:')}</strong> {application.rejectionReason}
                    </div>
                  )}
                  <Link to="/student/programs" className="btn btn-outline-secondary btn-sm">
                    <i className="fa-solid fa-compass me-1"></i> {tx('Explore Available Courses', 'استكشاف المساقات المتاحة')}
                  </Link>
                </div>
              )}

              {application.status === 'Readiness Required' && (
                <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
                  <div>
                    <h6 className="fw-bold text-dark mb-1">
                      <i className="fa-solid fa-pen-to-square text-primary-egsa me-2"></i>
                      {tx('Readiness Assessment Required', 'تقييم الجاهزية مطلوب')}
                    </h6>
                    <p className="text-muted small mb-0">
                      {tx(
                        'Complete the 10-question prerequisite check to verify readiness for this advanced syllabus.',
                        'أكمل اختبار الجاهزية المكون من 10 أسئلة للتحقق من الاستعداد لهذا المنهج المتقدم.'
                      )}
                    </p>
                  </div>
                  <Link to={`/student/readiness/start?courseId=${course._id}`} className="btn btn-primary btn-sm px-3 mt-2 mt-sm-0">
                    {tx('Start Assessment', 'بدء التقييم')}
                  </Link>
                </div>
              )}

              {application.status === 'Foundation Recommended' && (
                <div>
                  <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 mb-2">
                    <div>
                      <h6 className="fw-bold text-dark mb-1">
                        <i className="fa-solid fa-triangle-exclamation text-warning me-2"></i>
                        {tx('Foundation Preparation Recommended', 'يوصى بالإعداد التأسيسي')}
                      </h6>
                      <p className="text-muted small mb-0">
                        {course.directEnrollmentPermitted !== false
                          ? tx(
                              'Your readiness assessment indicates foundational review is advised. Because direct enrollment is permitted, you may proceed with payment or review recommendations.',
                              'يشير تقييم الجاهزية إلى استحسان المراجعة التأسيسية. ونظراً لإتاحة التسجيل المباشر، يمكنك المتابعة للدفع أو مراجعة التوصيات.'
                            )
                          : tx(
                              'Prerequisite analysis indicates foundational concepts are required prior to this specialization.',
                              'يشير تحليل المتطلبات المسبقة إلى ضرورة إتمام مفاهيم تأسيسية قبل هذا التخصص.'
                            )}
                      </p>
                    </div>
                    <div className="d-flex gap-2 flex-wrap mt-2 mt-sm-0">
                      <Link
                        to={`/student/applications/${application._id}/foundation`}
                        className="btn btn-outline-warning btn-sm fw-semibold"
                      >
                        <i className="fa-solid fa-graduation-cap me-1"></i> {tx('Review Foundation Request', 'مراجعة التوصية التأسيسية')}
                      </Link>
                      {course.directEnrollmentPermitted !== false && course.price != null && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm fw-bold px-3"
                          onClick={handleDirectEnroll}
                          disabled={enrolling}
                        >
                          <i className="fa-solid fa-credit-card me-1"></i> {tx('Enroll & Pay Now', 'سجّل وادفع الآن')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {application.status === 'Manual Review' && (
                <div>
                  <h6 className="fw-bold text-primary-egsa mb-1">
                    <i className="fa-solid fa-user-clock me-2"></i>
                    {tx('Academic Board Review in Progress', 'مراجعة المجلس الأكاديمي جارية')}
                  </h6>
                  <p className="text-muted small mb-0">
                    {tx(
                      'Your academic profile and experience are being evaluated by our space systems faculty. Decisions are normally published within 48 business hours.',
                      'يقوم أعضاء هيئة التدريس لأنظمة الفضاء بتقييم ملفك الأكاديمي وخبرتك. تُصدر القرارات عادة خلال 48 ساعة عمل.'
                    )}
                  </p>
                </div>
              )}

              {application.status === 'Confirmed' && (
                <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
                  <div>
                    <h6 className="fw-bold text-secondary-egsa mb-1">
                      <i className="fa-solid fa-award me-2"></i>
                      {tx('Admission Confirmed & Enrolled', 'تم تأكيد القبول والتسجيل')}
                    </h6>
                    <p className="text-muted small mb-0">
                      {tx(
                        'You are officially registered for this cohort. View your schedule, attendance, and training materials in My Training.',
                        'أنت مسجل رسمياً في هذه الدفعة. استعرض جدولك والحضور والمواد التدريبية في قسم تدريبي.'
                      )}
                    </p>
                  </div>
                  <Link to="/student/training" className="btn btn-secondary btn-sm px-3 mt-2 mt-sm-0">
                    {tx('Go to Training', 'الانتقال إلى التدريب')}
                  </Link>
                </div>
              )}

              {application.status === 'Waitlisted' && (
                <div>
                  <h6 className="fw-bold text-warning mb-1">
                    <i className="fa-solid fa-hourglass-half me-2"></i>
                    {tx('Waitlisted — Seat Allocation Pending', 'قائمة الانتظار — بانتظار تخصيص مقعد')}
                  </h6>
                  <p className="text-muted small mb-2">
                    {tx('This training cohort has reached maximum capacity. You are placed in position', 'وصلت هذه الدفعة إلى سعتها القصوى. ترتيبك الحالي هو')}{' '}
                    <strong className="badge bg-warning text-dark fs-6 px-2 py-1">
                      #{fmtNumber(application.waitlistPosition || 1)}
                    </strong>{' '}
                    {tx(
                      'on the waitlist. If an enrolled applicant withdraws or an unpaid seat reservation expires, your application will be automatically promoted and an acceptance invoice will be issued.',
                      'في قائمة الانتظار. وفي حال انسحاب أحد المقبولين أو انتهاء مهلة سداد غير مدفوعة، سيتم تصعيد طلبك تلقائياً وإصدار فاتورة قبول.'
                    )}
                  </p>
                </div>
              )}

              {(application.status === 'Cancelled' || application.status === 'No Show') && (
                <div>
                  <h6 className="fw-bold text-danger-egsa mb-1">
                    <i className="fa-solid fa-ban me-2"></i>
                    {tx('Application Cancelled / Expired', 'الطلب ملغى / منتهي الصلاحية')}
                  </h6>
                  <p className="text-muted small mb-0">
                    {tx(
                      'This reservation has been cancelled. If your payment window lapsed, seats have been returned to the open pool.',
                      'تم إلغاء هذا الحجز. وفي حال انقضاء مهلة الدفع، أُعيدت المقاعد إلى القائمة المتاحة.'
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Supporting Documents & Verification Screenshot Card */}
          <div className="egsa-card mb-4 p-4 shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                  <i className="fa-solid fa-file-shield text-primary-egsa"></i>
                  {tx('Supporting Documents & Verification Screenshot', 'المستندات الداعمة ولقطة شاشة التحقق')}
                </h6>
                <small className="text-muted">
                  {tx('Official verification documents, student ID, transcripts, or requested screenshots.', 'مستندات التحقق الرسمية أو بطاقة الطالب أو بيان الدرجات أو اللقطات المطلوبة.')}
                </small>
              </div>
              {application.supportingDocument?.filename && (
                <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1">
                  <i className="fa-solid fa-check me-1"></i> {tx('Document Attached', 'تم إرفاق مستند')}
                </span>
              )}
            </div>

            {docMessage.text && (
              <div className={`alert alert-${docMessage.type} small py-2 px-3 mb-3 d-flex align-items-center gap-2`}>
                <i className={`fa-solid ${docMessage.type === 'success' ? 'fa-circle-check text-success' : 'fa-circle-exclamation text-danger'}`}></i>
                <span>{docMessage.text}</span>
              </div>
            )}

            {/* Currently Uploaded Document Display */}
            {application.supportingDocument?.filename ? (
              <div className="p-3 bg-light rounded border mb-3">
                <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
                  <div>
                    <div className="fw-bold text-dark d-flex align-items-center gap-2">
                      <i className="fa-solid fa-file-image text-primary-egsa fa-lg"></i>
                      <span>{application.supportingDocument.originalName}</span>
                    </div>
                    <div className="text-muted small mt-1">
                      <span className="badge bg-secondary-subtle text-secondary me-2">
                        {application.supportingDocument.documentType || tx('Verification Screenshot', 'لقطة شاشة التحقق')}
                      </span>
                      <span>
                        {tx('Size:', 'الحجم:')} {application.supportingDocument.size ? `${fmtNumber(Math.round(application.supportingDocument.size / 1024))} ${tx('KB', 'ك.ب')}` : '—'}
                      </span>
                      <span className="mx-2">•</span>
                      <span>
                        {tx('Uploaded:', 'تاريخ الرفع:')} {fmtDateTime(application.supportingDocument.uploadedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm px-3"
                      onClick={handleOpenDocPreview}
                      disabled={docLoadingPreview}
                    >
                      {docLoadingPreview ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                          {tx('Loading...', 'جاري التحميل...')}
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-eye me-1"></i> {tx('View Document', 'عرض المستند')}
                        </>
                      )}
                    </button>
                    {!['Cancelled', 'No Show', 'Rejected'].includes(application.status) && (
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => setShowReplaceDoc(!showReplaceDoc)}
                      >
                        <i className="fa-solid fa-arrows-rotate me-1"></i>
                        {showReplaceDoc ? tx('Cancel', 'إلغاء') : tx('Replace File', 'استبدال الملف')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Notice if application is in terminal state without doc */}
            {['Cancelled', 'No Show', 'Rejected'].includes(application.status) && !application.supportingDocument?.filename && (
              <div className="alert alert-secondary small py-2 px-3 mb-0">
                <i className="fa-solid fa-circle-info me-2 text-secondary"></i>
                {tx('Document upload is closed because this application is closed.', 'تم إغلاق رفع المستندات لأن هذا الطلب مغلق.')}
              </div>
            )}

            {/* Document Upload Form (Available only in active/valid application states) */}
            {!['Cancelled', 'No Show', 'Rejected'].includes(application.status) && (!application.supportingDocument?.filename || showReplaceDoc) && (
              <form onSubmit={handleUploadDoc} className="border rounded p-3 bg-white">
                <h6 className="fw-semibold text-dark small mb-2">
                  <i className="fa-solid fa-upload me-1 text-primary-egsa"></i>
                  {application.supportingDocument?.filename ? tx('Replace Uploaded Document', 'استبدال المستند المرفوع') : tx('Upload Verification Document / Screenshot', 'رفع مستند التحقق / لقطة الشاشة')}
                </h6>
                <p className="text-muted small mb-3">
                  {tx('Upload an image or document (JPEG, PNG, WEBP, or PDF, max 5 MB). This file will be reviewed directly by the admissions administration.', 'ارفع صورة أو مستنداً (JPEG أو PNG أو WEBP أو PDF بحد أقصى 5 ميجابايت). ستتم مراجعة هذا الملف مباشرة من إدارة القبول.')}
                </p>

                <div className="row g-2 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label small fw-bold text-dark mb-1">{tx('Document Category:', 'فئة المستند:')}</label>
                    <select
                      className="form-select form-select-sm"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                    >
                      <option value="National ID / Passport">{tx('National ID / Passport', 'الرقم القومي / جواز السفر')}</option>
                      <option value="Student ID / University Card">{tx('Student ID / University Card', 'البطاقة الجامعية / كارنيه الطالب')}</option>
                      <option value="Academic Degree / Transcript">{tx('Academic Degree / Transcript', 'الشهادة الدراسية / بيان الدرجات')}</option>
                      <option value="Enrollment Certificate">{tx('Enrollment Certificate', 'إثبات قيد')}</option>
                      <option value="Other Supporting Document">{tx('Other Supporting Document', 'مستند داعم آخر')}</option>
                    </select>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-bold text-dark mb-1">{tx('Select File:', 'اختر الملف:')}</label>
                    <input
                      type="file"
                      className="form-control form-control-sm"
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-2">
                  {showReplaceDoc && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => {
                        setShowReplaceDoc(false);
                        setDocFile(null);
                      }}
                      disabled={uploadingDoc}
                    >
                      {tx('Cancel', 'إلغاء')}
                    </button>
                  )}
                  <button
                    type="submit"
                    className="btn btn-success btn-sm px-3 fw-bold"
                    disabled={uploadingDoc || !docFile}
                  >
                    {uploadingDoc ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                        {tx('Uploading...', 'جاري الرفع...')}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-cloud-arrow-up me-1"></i> {tx('Upload & Submit Document', 'رفع وإرسال المستند')}
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Separate Manual Payment Proof Status (if exists) */}
            {application.paymentProof && (
              <div className="mt-3 pt-3 border-top">
                <div className="d-flex justify-content-between align-items-center">
                  <span className="small text-muted">
                    <i className="fa-solid fa-receipt me-1 text-primary-egsa"></i>
                    {tx('Tuition Payment Proof Submission:', 'إيصال إثبات دفع الرسوم:')}
                  </span>
                  <span className={`badge ${
                    application.paymentProof.status === 'Approved'
                      ? 'bg-success'
                      : application.paymentProof.status === 'Rejected'
                      ? 'bg-danger'
                      : 'bg-warning text-dark'
                  }`}>
                    {tx('Payment Proof:', 'إثبات الدفع:')} {proofStatusLabel(application.paymentProof.status)}
                  </span>
                </div>
                {application.paymentProof.rejectionReason && (
                  <small className="text-danger d-block mt-1">
                    {tx('Finance Note:', 'ملاحظة المالية:')} {application.paymentProof.rejectionReason}
                  </small>
                )}
              </div>
            )}
          </div>

          {/* Dual Evaluation Breakdown Card */}
          <div className="egsa-card mb-4 p-4 shadow-sm">
            <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
              <i className="fa-solid fa-clipboard-check text-primary-egsa"></i>
              {tx('Admissions Evaluation & Readiness Standards', 'معايير التقييم والجاهزية للقبول')}
            </h6>
            <div className="row g-3">
              <div className="col-md-4">
                <div className="p-3 bg-light rounded border h-100">
                  <div className="text-muted small fw-bold text-uppercase mb-1">{tx('Prerequisite Fit', 'الأهلية المسبقة')}</div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className={`badge ${fit?.result === 'Eligible' || application.eligibilityStatus === 'Eligible' ? 'bg-success' : 'bg-warning text-dark'}`}>
                      {fit?.result === 'Eligible' || application.eligibilityStatus === 'Eligible' ? tx('Eligible', 'مؤهل') : (fit?.result || tx('Under Review', 'قيد المراجعة'))}
                    </span>
                  </div>
                  <small className="text-muted d-block">
                    {fit?.result === 'Eligible' || application.eligibilityStatus === 'Eligible'
                      ? tx('Academic qualifications and prerequisite experience satisfied.', 'تم استيفاء المؤهلات الأكاديمية والخبرة المسبقة.')
                      : tx('Prerequisite requirements undergoing verification.', 'المتطلبات المسبقة قيد التحقق.')}
                  </small>
                </div>
              </div>

              <div className="col-md-4">
                <div className="p-3 bg-light rounded border h-100">
                  <div className="text-muted small fw-bold text-uppercase mb-1">{tx('Readiness Assessment', 'تقييم الجاهزية')}</div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className={`badge ${
                      readiness?.outcome === 'READY' || readiness?.outcome === 'ELIGIBLE'
                        ? 'bg-success'
                        : readiness?.outcome === 'FOUNDATION_REQUIRED' || application.status === 'Foundation Recommended'
                        ? 'bg-warning text-dark'
                        : 'bg-secondary'
                    }`}>
                      {readiness?.outcome === 'READY' || readiness?.outcome === 'ELIGIBLE'
                        ? tx('Eligible', 'مؤهل')
                        : readiness?.outcome === 'FOUNDATION_REQUIRED' || application.status === 'Foundation Recommended'
                        ? tx('Foundation Recommended', 'موصى بمسار تأسيسي')
                        : tx('Diagnostic Complete', 'اكتمل التقييم')}
                    </span>
                    {readiness?.score != null && (
                      <span className="fw-bold text-primary-egsa small">({readiness.score}%)</span>
                    )}
                  </div>
                  <small className="text-muted d-block">
                    {readiness?.outcome === 'FOUNDATION_REQUIRED' || application.status === 'Foundation Recommended'
                      ? tx('Diagnostic assessment suggests foundational conditioning review.', 'يشير التقييم التشخيصي إلى استحسان المراجعة التأسيسية.')
                      : tx('Diagnostic assessment successfully verified.', 'تم التحقق من التقييم التشخيصي بنجاح.')}
                  </small>
                </div>
              </div>

              <div className="col-md-4">
                <div className="p-3 bg-light rounded border h-100">
                  <div className="text-muted small fw-bold text-uppercase mb-1">{tx('Admission Mode', 'نظام القبول')}</div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className={`badge ${course.directEnrollmentPermitted !== false ? 'bg-info text-dark' : 'bg-secondary'}`}>
                      {course.directEnrollmentPermitted !== false ? tx('Direct Enrollment Active', 'التسجيل المباشر مفعل') : tx('Prerequisite Gated', 'مشروط بالجاهزية')}
                    </span>
                  </div>
                  <small className="text-muted d-block">
                    {course.directEnrollmentPermitted !== false
                      ? tx('Readiness is optional; direct enrollment and payment permitted.', 'اختبار الجاهزية اختياري؛ التسجيل المباشر والدفع متاحان.')
                      : tx('Readiness completion is mandatory prior to seat allocation.', 'إتمام اختبار الجاهزية إلزامي قبل تخصيص المقعد.')}
                  </small>
                </div>
              </div>
            </div>
          </div>

          {/* Application Pipeline Timeline */}
          {(() => {
            const pipelineSteps = computeAdmissionsPipeline(application, { tx, fmtDate, fmtNumber });
            return (
              <div className="egsa-card mb-4 p-4">
                <div className="d-flex justify-content-between align-items-center mb-4">
                  <div>
                    <h6 className="fw-bold text-dark mb-1">{tx('Admissions Pipeline Journey', 'مسار إجراءات القبول')}</h6>
                    <small className="text-muted">{tx('Real-time lifecycle tracking from application submission to cohort enrollment.', 'متابعة مباشرة لمراحل الطلب من التقديم حتى التسجيل في الدفعة.')}</small>
                  </div>
                  <span className="badge bg-light text-dark border font-monospace">
                    {tx('Ref:', 'المرجع:')} {application.referenceNumber || application._id?.slice(-6)?.toUpperCase()}
                  </span>
                </div>

                <div className="ps-2">
                  {pipelineSteps.map((step, idx) => (
                    <div key={step.key} className="mb-2">
                      <div className="path-node mb-1">
                        <div className={`dot ${step.state}`}>
                          {step.state === 'completed' ? (
                            <i className="fa-solid fa-check"></i>
                          ) : step.state === 'warning' ? (
                            <i className="fa-solid fa-triangle-exclamation"></i>
                          ) : step.state === 'blocked' ? (
                            <i className="fa-solid fa-ban"></i>
                          ) : step.state === 'current' ? (
                            <i className="fa-solid fa-circle-dot"></i>
                          ) : (
                            <i className="fa-solid fa-lock" style={{ fontSize: '0.65rem' }}></i>
                          )}
                        </div>
                        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center flex-grow-1 gap-2">
                          <div>
                            <div className="d-flex align-items-center gap-2">
                              <span className="fw-semibold text-dark">{step.label}</span>
                              <span
                                className={`badge ${
                                  step.state === 'completed'
                                    ? 'bg-success-subtle text-success border border-success-subtle'
                                    : step.state === 'current'
                                    ? 'bg-primary-subtle text-primary-egsa border border-primary-subtle'
                                    : step.state === 'warning'
                                    ? 'bg-warning-subtle text-warning-emphasis border border-warning-subtle'
                                    : step.state === 'blocked'
                                    ? 'bg-danger-subtle text-danger border border-danger-subtle'
                                    : 'bg-light text-muted border'
                                }`}
                                style={{ fontSize: '0.72rem' }}
                              >
                                {step.statusText}
                              </span>
                            </div>
                            <div className="text-muted small mt-0.5">{step.subtitle}</div>
                          </div>

                          {step.action && (
                            <Link
                              to={step.action.to}
                              className={`btn btn-${step.action.variant || 'primary'} btn-sm px-3 mt-1 mt-sm-0 text-nowrap`}
                            >
                              {step.action.icon && <i className={`${step.action.icon} me-1`}></i>}
                              {step.action.label}
                            </Link>
                          )}
                        </div>
                      </div>
                      {idx < pipelineSteps.length - 1 && <div className="path-connector"></div>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Readiness Assessment Snapshot (if available) */}
          {readiness && (
            <div className="egsa-card mb-4 p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold text-dark mb-0">
                  <i className="fa-solid fa-square-poll-vertical text-primary-egsa me-2"></i>
                  {tx('Readiness Assessment Result', 'نتيجة تقييم الجاهزية')}
                </h6>
                <span className="badge bg-secondary-egsa fs-6">{readiness.score}% {tx('Score', 'الدرجة')}</span>
              </div>
              <div className="p-3 bg-light rounded mb-3">
                <div className="row g-2 text-center">
                  <div className="col-4">
                    <small className="text-muted d-block">{tx('Outcome', 'النتيجة')}</small>
                    <strong className="text-dark small">{readiness.outcome}</strong>
                  </div>
                  <div className="col-4">
                    <small className="text-muted d-block">{tx('Questions', 'الأسئلة')}</small>
                    <strong className="text-dark small">{fmtNumber(readiness.answers?.length || 10)} {tx('Answered', 'مجاب')}</strong>
                  </div>
                  <div className="col-4">
                    <small className="text-muted d-block">{tx('Completed', 'تاريخ الإكمال')}</small>
                    <strong className="text-dark small">{fmtDate(readiness.completedAt || readiness.createdAt)}</strong>
                  </div>
                </div>
              </div>
              {readiness.knowledgeGaps?.length > 0 && (
                <div>
                  <small className="fw-bold text-danger-egsa d-block mb-1">{tx('Identified Focus Areas:', 'مجالات التركيز المحددة:')}</small>
                  <ul className="small text-muted mb-0">
                    {readiness.knowledgeGaps.map((gap, i) => (
                      <li key={i}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Status History Audit Trail */}
          {history.length > 0 && (
            <div className="egsa-card p-4">
              <h6 className="fw-bold text-dark mb-3">
                <i className="fa-solid fa-clock-rotate-left text-muted me-2"></i>
                {tx('Status Change History', 'سجل تغيّر الحالة')}
              </h6>
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0 small">
                  <thead>
                    <tr className="text-muted">
                      <th>{tx('Timestamp', 'التاريخ والوقت')}</th>
                      <th>{tx('Status', 'الحالة')}</th>
                      <th>{tx('Notes', 'ملاحظات')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h, i) => (
                      <tr key={i}>
                        <td className="text-muted">{fmtDateTime(h.changedAt)}</td>
                        <td>
                          <StatusBadge status={h.status} showIcon={false} />
                        </td>
                        <td className="text-dark">{h.note || tx('Status updated by system.', 'تم تحديث الحالة بواسطة النظام.')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Program & Cohort Details */}
        <div className="col-lg-4">
          <div className="egsa-card p-4 mb-4">
            <h6 className="fw-bold text-dark mb-3">{tx('Program Summary', 'ملخص البرنامج')}</h6>
            <div className="mb-2">
              <span className="badge bg-primary-egsa mb-1">{course.category}</span>
              <h5 className="fw-bold text-dark mb-1">{course.title}</h5>
              <p className="text-muted small mb-0">{course.level}</p>
            </div>
            <hr />
            <ul className="list-unstyled small d-flex flex-column gap-2 mb-3">
              <li className="d-flex justify-content-between">
                <span className="text-muted">{tx('Tuition:', 'الرسوم:')}</span>
                <strong className="text-accent-egsa">{course.price != null ? `${fmtNumber(course.price)} ${currencyLabel}` : tx('TBA', 'يحدد لاحقاً')}</strong>
              </li>
              <li className="d-flex justify-content-between">
                <span className="text-muted">{tx('Duration:', 'المدة:')}</span>
                <strong className="text-dark">{course.duration ? `${course.duration} ${course.durationUnit}` : tx('TBA', 'تحدد لاحقاً')}</strong>
              </li>
              <li className="d-flex justify-content-between">
                <span className="text-muted">{tx('Delivery Mode:', 'نمط الحضور:')}</span>
                <strong className="text-dark">{course.deliveryMode}</strong>
              </li>
              <li className="d-flex justify-content-between">
                <span className="text-muted">{tx('Location:', 'الموقع:')}</span>
                <strong className="text-dark">{course.location || tx('EGSA Cairo', 'وكالة الفضاء المصرية - القاهرة')}</strong>
              </li>
            </ul>

            <Link to={`/student/courses/${course._id}`} className="btn btn-outline-primary btn-sm w-100">
              <i className="fa-solid fa-circle-info me-1"></i> {tx('View Full Course Syllabus', 'عرض المنهج الكامل للمساق')}
            </Link>
          </div>

          {/* Cohort Card */}
          {cohort && (
            <div className="egsa-card p-4">
              <h6 className="fw-bold text-dark mb-3">{tx('Assigned Cohort', 'الدفعة المخصصة')}</h6>
              <div className="p-3 bg-light rounded mb-3">
                <div className="fw-bold text-dark mb-1">{cohort.name || tx('Upcoming Cohort', 'الدفعة القادمة')}</div>
                <div className="text-muted small">
                  {cohort.startDate ? `${tx('Starts:', 'يبدأ:')} ${fmtDate(cohort.startDate)}` : tx('Dates announced soon', 'تُعلن المواعيد قريباً')}
                </div>
              </div>
              <ul className="list-unstyled small d-flex flex-column gap-2 mb-0">
                <li className="d-flex justify-content-between">
                  <span className="text-muted">{tx('Capacity:', 'السعة:')}</span>
                  <strong className="text-dark">{fmtNumber(cohort.capacity || 30)} {tx('students', 'طالب')}</strong>
                </li>
                <li className="d-flex justify-content-between">
                  <span className="text-muted">{tx('Seats Reserved:', 'المقاعد المحجوزة:')}</span>
                  <strong className="text-secondary-egsa">{fmtNumber(cohort.seatsTaken || 0)} {tx('filled', 'مشغول')}</strong>
                </li>
                <li className="d-flex justify-content-between">
                  <span className="text-muted">{tx('Cohort Status:', 'حالة الدفعة:')}</span>
                  <strong className="text-dark">{cohort.status || tx('Scheduled', 'مجدولة')}</strong>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 480 }}>
            <div className="modal-content border-0 shadow">
              <div className="modal-header border-bottom">
                <h5 className="modal-title fw-bold text-danger">
                  <i className="fa-solid fa-triangle-exclamation me-2"></i> {tx('Cancel Application', 'إلغاء الطلب')}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowCancelModal(false)}
                  disabled={cancelling}
                ></button>
              </div>
              <div className="modal-body py-4">
                <p className="text-dark mb-2">
                  {tx('Are you sure you want to cancel your application for', 'هل أنت متأكد من إلغاء طلبك لبرنامج')} <strong>{course.title}</strong>؟
                </p>
                <div className="alert alert-warning small mb-0">
                  <i className="fa-solid fa-circle-info me-1"></i>
                  {tx(
                    'If a seat reservation was currently held for you, it will be immediately released and granted to the next applicant on the waitlist. Any pending tuition invoice will be cancelled.',
                    'إذا كان هناك مقعد محجوز لك حالياً، فسيتم تحريره فوراً ومنحه للمتقدم التالي في قائمة الانتظار، كما سيتم إلغاء أي فاتورة معلقة.'
                  )}
                </div>
                {cancelError && (
                  <div className="alert alert-danger small mt-3 mb-0">
                    {cancelError}
                  </div>
                )}
              </div>
              <div className="modal-footer border-top">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowCancelModal(false)}
                  disabled={cancelling}
                >
                  {tx('Keep Application', 'الاحتفاظ بالطلب')}
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleCancelApplication}
                  disabled={cancelling}
                >
                  {cancelling ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                      {tx('Cancelling...', 'جاري الإلغاء...')}
                    </>
                  ) : (
                    tx('Confirm Cancellation', 'تأكيد الإلغاء')
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {docViewing && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content shadow border-0" style={{ borderRadius: 'var(--radius-md)' }}>
              <div className="modal-header bg-dark text-white">
                <h5 className="modal-title fw-bold">
                  <i className="fa-solid fa-file-shield text-info me-2"></i>
                  {tx('Supporting Document:', 'المستند الداعم:')} {application.supportingDocument?.originalName || tx('Document', 'مستند')}
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={handleCloseDocPreview}
                ></button>
              </div>

              <div className="modal-body p-4 text-center">
                <div className="d-flex justify-content-between align-items-center bg-light p-3 rounded border mb-3 text-start small">
                  <div>
                    <div><strong>{tx('Document Type:', 'نوع المستند:')}</strong> {application.supportingDocument?.documentType || tx('Verification Screenshot', 'لقطة شاشة التحقق')}</div>
                    <div><strong>{tx('Original Name:', 'الاسم الأصلي:')}</strong> {application.supportingDocument?.originalName}</div>
                  </div>
                  <div className="text-end">
                    <div><strong>{tx('Format:', 'الصيغة:')}</strong> {application.supportingDocument?.mimetype || tx('Unknown', 'غير معروف')}</div>
                    <div>
                      <strong>{tx('Size:', 'الحجم:')}</strong>{' '}
                      {application.supportingDocument?.size
                        ? `${fmtNumber(Math.round(application.supportingDocument.size / 1024))} ${tx('KB', 'ك.ب')}`
                        : '—'}
                    </div>
                  </div>
                </div>

                {docLoadingPreview ? (
                  <div className="py-5">
                    <span className="spinner-border text-primary" role="status"></span>
                    <p className="text-muted small mt-2">{tx('Loading document stream securely...', 'جاري تحميل المستند بأمان...')}</p>
                  </div>
                ) : docBlobUrl ? (
                  <div className="text-center">
                    {application.supportingDocument?.mimetype?.startsWith('image/') ? (
                      <img
                        src={docBlobUrl}
                        alt={tx('Supporting Document', 'المستند الداعم')}
                        className="img-fluid rounded border shadow-sm"
                        style={{ maxHeight: '65vh', objectFit: 'contain' }}
                      />
                    ) : (
                      <iframe
                        src={docBlobUrl}
                        title={tx('Supporting Document PDF', 'مستند PDF الداعم')}
                        className="w-100 rounded border"
                        style={{ height: '65vh' }}
                      />
                    )}
                  </div>
                ) : null}
              </div>

              <div className="modal-footer bg-light d-flex justify-content-between">
                {docBlobUrl ? (
                  <a
                    href={docBlobUrl}
                    download={application.supportingDocument?.originalName || 'application_document'}
                    className="btn btn-outline-primary btn-sm"
                  >
                    <i className="fa-solid fa-download me-1"></i> {tx('Download File', 'تنزيل الملف')}
                  </a>
                ) : <span />}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm px-4"
                  onClick={handleCloseDocPreview}
                >
                  {tx('Close', 'إغلاق')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
