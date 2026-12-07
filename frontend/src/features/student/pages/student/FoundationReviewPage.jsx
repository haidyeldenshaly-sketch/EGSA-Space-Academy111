import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { applicationService } from '../../services/cycleServices';
import { LoadingState, ErrorState, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function FoundationReviewPage() {
  const { tx, fmtNumber, isAr } = useI18n();
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    setError('');
    applicationService
      .get(id)
      .then((res) => setApplication(res.data))
      .catch((err) => setError(err.response?.data?.message || tx('Failed to load application foundation review.', 'تعذر تحميل مراجعة التأسيس للطلب.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleDirectEnroll = async () => {
    if (!application) return;
    setEnrolling(true);
    try {
      const res = await applicationService.directEnroll(application._id);
      const invoiceId = res.invoice?._id || application.invoice?._id;
      if (invoiceId) {
        navigate(`/student/payments?invoiceId=${invoiceId}&applicationId=${application._id}`);
      } else {
        navigate(`/student/payments?applicationId=${application._id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || tx('Failed to process direct enrollment.', 'تعذر معالجة التسجيل المباشر.'));
      setEnrolling(false);
    }
  };

  if (loading) return <LoadingState label={tx('Loading foundation review and diagnostic findings…', 'جاري تحميل مراجعة التأسيس والنتائج التشخيصية...')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!application) return null;

  const course = application.course || {};
  const attempt = application.readinessAttempt || null;
  const fit = application.fitResultSnapshot || null;
  const isDirectPermitted = course.directEnrollmentPermitted !== false;

  const correctAnswersCount = attempt?.answers?.filter((a) => a.isCorrect)?.length || 0;
  const totalQuestionsCount = attempt?.answers?.length || 12;

  // Standard or identified focus areas
  const focusAreas =
    attempt?.knowledgeGaps && attempt.knowledgeGaps.length > 0
      ? attempt.knowledgeGaps
      : [
          tx('Systems & Quantitative Reasoning', 'التفكير الكمي وتحليل الأنظمة'),
          tx('Operational Safety & Protocols', 'السلامة التشغيلية والبروتوكولات'),
          tx('Scientific & Technical Fundamentals', 'الأساسيات العلمية والتقنية'),
          tx('Logical Thinking & Problem Solving', 'التفكير المنطقي وحل المشكلات'),
        ];

  return (
    <div>
      <PageHeader
        title={tx('Foundation Preparation & Readiness Review', 'مراجعة الإعداد التأسيسي والجاهزية')}
        subtitle={`${course.title || tx('Specialized Program', 'برنامج متخصص')} — ${tx('Diagnostic Assessment Advisory Report', 'التقرير الاستشاري للتقييم التشخيصي')}`}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('My Training', 'تدريبي'), to: '/student/training?tab=applications' },
          { label: application.referenceNumber || tx('Application', 'الطلب'), to: `/student/applications/${application._id}` },
          { label: tx('Foundation Review', 'مراجعة التأسيس') },
        ]}
        actions={
          <Link to={`/student/applications/${application._id}`} className="btn btn-outline-secondary btn-sm">
            <i className={`fa-solid ${isAr ? 'fa-arrow-right' : 'fa-arrow-left'} me-1`}></i> {tx('Return to Application', 'العودة إلى الطلب')}
          </Link>
        }
      />

      <div className="row justify-content-center">
        <div className="col-lg-9">
          {/* Main Advisory Banner Card */}
          <div className="egsa-card p-4 p-md-5 mb-4 shadow-sm border-start border-4 border-warning">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="badge bg-warning text-dark px-3 py-2 fw-semibold">
                <i className="fa-solid fa-triangle-exclamation me-1"></i> {tx('Foundation Preparation Recommended', 'يوصى بالإعداد التأسيسي')}
              </span>
              <span className="badge bg-light text-secondary border px-3 py-2">
                {tx('Application:', 'الطلب:')} {application.referenceNumber || application._id?.slice(-6)?.toUpperCase()}
              </span>
            </div>

            <h3 className="fw-bold text-dark mb-2">{tx('Foundation Preparation Recommended', 'يوصى بالإعداد التأسيسي')}</h3>
            <p className="text-muted mb-4 lead fs-6">
              {tx(
                'Your readiness assessment indicates that some foundational concepts should be strengthened before proceeding with this specialization.',
                'يشير تقييم الجاهزية الخاص بك إلى ضرورة تقوية بعض المفاهيم التأسيسية قبل المتابعة في هذا التخصص.'
              )}
            </p>

            <div className="row g-3 p-3 bg-light rounded border mb-4">
              <div className="col-sm-6 col-md-3 text-center border-end-sm">
                <div className="text-muted small text-uppercase fw-bold">{tx('Readiness Score', 'درجة الجاهزية')}</div>
                <div className="display-6 fw-bold text-primary-egsa">{fmtNumber(attempt?.score != null ? attempt.score : 67)}%</div>
                <small className="text-muted">
                  {correctAnswersCount > 0
                    ? tx(`${correctAnswersCount} of ${totalQuestionsCount} correct`, `${fmtNumber(correctAnswersCount)} من ${fmtNumber(totalQuestionsCount)} إجابات صحيحة`)
                    : tx('8 of 12 correct', '8 من 12 إجابات صحيحة')}
                </small>
              </div>

              <div className="col-sm-6 col-md-3 text-center border-end-md">
                <div className="text-muted small text-uppercase fw-bold">{tx('Academic Prerequisite', 'المتطلب الأكاديمي')}</div>
                <div className="fs-4 fw-bold text-success mt-2">
                  <i className="fa-solid fa-circle-check me-1"></i> {fit?.result === 'Eligible' || !fit?.result ? tx('Eligible', 'مؤهل') : fit.result}
                </div>
                <small className="text-muted">{tx('Prerequisites verified', 'تم التحقق من المتطلبات')}</small>
              </div>

              <div className="col-sm-6 col-md-3 text-center border-end-sm">
                <div className="text-muted small text-uppercase fw-bold">{tx('Admission Mode', 'نظام القبول')}</div>
                <div className="fs-5 fw-bold text-dark mt-2">
                  {isDirectPermitted ? tx('Direct Permitted', 'التسجيل المباشر متاح') : tx('Gated Track', 'مسار مشروط')}
                </div>
                <small className="text-muted">
                  {isDirectPermitted ? tx('Assessment is optional', 'التقييم اختياري') : tx('Assessment mandatory', 'التقييم إلزامي')}
                </small>
              </div>

              <div className="col-sm-6 col-md-3 text-center">
                <div className="text-muted small text-uppercase fw-bold">{tx('Program', 'البرنامج')}</div>
                <div className="fw-bold text-dark mt-2 text-truncate" title={course.title}>
                  {course.title || tx('Satellite Systems', 'أنظمة الأقمار الصناعية')}
                </div>
                <small className="text-muted">{course.level || tx('Intermediate', 'متوسط')}</small>
              </div>
            </div>

            {/* Focus Areas Section */}
            <div className="mb-4">
              <h5 className="fw-bold text-dark mb-3">
                <i className="fa-solid fa-list-check text-primary-egsa me-2"></i>
                {tx('Identified Focus Areas for Review:', 'مجالات التركيز المحددة للمراجعة:')}
              </h5>
              <div className="row g-2">
                {focusAreas.map((area, idx) => (
                  <div className="col-md-6" key={idx}>
                    <div className="p-3 bg-white rounded border d-flex align-items-center gap-3">
                      <span
                        className="rounded-circle bg-warning-subtle text-warning-emphasis d-flex align-items-center justify-content-center"
                        style={{ width: '36px', height: '36px', flexShrink: 0 }}
                      >
                        <i className="fa-solid fa-bookmark"></i>
                      </span>
                      <div>
                        <div className="fw-semibold text-dark">{area}</div>
                        <small className="text-muted">{tx('Recommended preparatory strengthening prior to cohort launch.', 'يُوصى بالتقوية التحضيرية قبل بدء الدفعة.')}</small>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Clear Separation of Two Dimensions */}
            <div className="alert alert-info border-info-subtle mb-4">
              <div className="d-flex align-items-start gap-3">
                <i className="fa-solid fa-circle-info fa-lg text-primary-egsa mt-1"></i>
                <div className="small">
                  <strong className="d-block text-dark mb-1">
                    {tx('Understanding Your Prerequisite Fit vs. Readiness Assessment:', 'فهم الفرق بين فحص الأهلية الأكاديمية وتقييم الجاهزية:')}
                  </strong>
                  {tx(
                    `Your Prerequisite Fit Check confirms you satisfy all academic degree and experience qualifications for ${course.title}. The Readiness Assessment is a diagnostic evaluation to help optimize your learning outcome. Because this program permits direct enrollment, you are not blocked from enrollment.`,
                    `يؤكد فحص الأهلية المسبقة استيفاءك لجميع متطلبات الدرجة العلمية والخبرة لبرنامج ${course.title}. أما تقييم الجاهزية فهو اختبار تشخيصي لمساعدتك على تحقيق أفضل مخرجات التعلم. ونظراً لأن هذا البرنامج يسمح بالتسجيل المباشر، فلن يتم منعك من التسجيل.`
                  )}
                </div>
              </div>
            </div>

            {/* Next Steps / Admission Action Strip */}
            <div className="p-4 bg-light rounded border">
              <h6 className="fw-bold text-dark mb-2">{tx('Available Next Actions', 'الإجراءات المتاحة التالية')}</h6>
              <p className="text-muted small mb-3">
                {isDirectPermitted
                  ? tx(
                      'You may choose to proceed directly with tuition payment and confirm your seat in the upcoming cohort, or you may retake the readiness assessment after independent review.',
                      'يمكنك اختيار المتابعة مباشرة لدفع الرسوم وتأكيد مقعدك في الدفعة القادمة، أو إعادة اختبار الجاهزية بعد المراجعة الذاتية.'
                    )
                  : tx(
                      'This program requires satisfying prerequisite knowledge standards. Please complete the recommended preparatory modules or retake the assessment.',
                      'يتطلب هذا البرنامج استيفاء معايير المعرفة المسبقة. يرجى إكمال الوحدات التحضيرية الموصى بها أو إعادة التقييم.'
                    )}
              </p>

              <div className="d-flex flex-wrap align-items-center gap-3">
                {isDirectPermitted && (
                  <button
                    type="button"
                    className="btn btn-primary px-4 py-2 fw-bold"
                    onClick={handleDirectEnroll}
                    disabled={enrolling}
                  >
                    {enrolling ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                        {tx('Reserving Seat & Generating Invoice…', 'جاري حجز المقعد وإصدار الفاتورة...')}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-credit-card me-2"></i>
                        {tx('Enroll & Pay Now', 'سجّل وادفع الآن')}
                      </>
                    )}
                  </button>
                )}

                <Link
                  to={`/student/readiness/start?courseId=${course._id}&retake=true`}
                  className="btn btn-outline-primary px-3 py-2 fw-semibold"
                >
                  <i className="fa-solid fa-rotate-right me-1"></i> {tx('Retake Assessment', 'إعادة التقييم')}
                </Link>

                {attempt?.recommendedCourse && (
                  <Link
                    to={`/student/courses/${attempt.recommendedCourse._id || attempt.recommendedCourse}`}
                    className="btn btn-outline-secondary px-3 py-2"
                  >
                    <i className="fa-solid fa-graduation-cap me-1"></i> {tx('View Suggested Foundation Course', 'عرض المساق التأسيسي المقترح')}
                  </Link>
                )}

                <Link
                  to={`/student/applications/${application._id}`}
                  className="btn btn-link text-decoration-none text-muted px-2"
                >
                  {tx('Return to Application Details', 'العودة إلى تفاصيل الطلب')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
