import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { readinessService, applicationService } from '../../services/cycleServices';
import { LoadingState, ErrorState, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

const OUTCOME_CONFIG = {
  READY: {
    label: 'ELIGIBLE — READY FOR ADMISSIONS',
    labelAr: 'مؤهل — جاهز للقبول',
    badgeClass: 'bg-success',
    icon: 'fa-circle-check',
    title: 'Readiness Requirements Satisfied',
    titleAr: 'تم استيفاء متطلبات الجاهزية بنجاح',
    description:
      'Congratulations! You have demonstrated strong comprehension of foundational principles, analytical reasoning, and technical readiness.',
    descriptionAr: 'تهانينا! لقد أظهرت فهماً قوياً للمبادئ الأساسية والتفكير التحليلي والجاهزية التقنية.',
  },
  ELIGIBLE: {
    label: 'ELIGIBLE — READY FOR ADMISSIONS',
    labelAr: 'مؤهل — جاهز للقبول',
    badgeClass: 'bg-success',
    icon: 'fa-circle-check',
    title: 'Readiness Requirements Satisfied',
    titleAr: 'تم استيفاء متطلبات الجاهزية',
    description:
      'Congratulations! You satisfy the prerequisite readiness standards for admissions processing and seat allocation.',
    descriptionAr: 'تهانينا! أنت تستوفي معايير الجاهزية المطلوبة لاستكمال إجراءات القبول وتخصيص المقعد.',
  },
  CONDITIONALLY_READY: {
    label: 'CONDITIONALLY READY — RECOMMENDED PREPARATION',
    labelAr: 'جاهز بشكل مشروط — يُنصح بالمراجعة',
    badgeClass: 'bg-primary-egsa',
    icon: 'fa-circle-info',
    title: 'Conditional Readiness Achieved',
    titleAr: 'تحقق مستوى جاهزية مشروط',
    description:
      'You demonstrated adequate grasp of core concepts. Focus on the identified review areas during initial cohort modules.',
    descriptionAr: 'أظهرت استيعاباً جيداً للمفاهيم الأساسية. ركز على مجالات المراجعة الموضحة أثناء الوحدات الأولى.',
  },
  FOUNDATION_REQUIRED: {
    label: 'FOUNDATION RECOMMENDED — PREPARATORY FOCUS ADVISED',
    labelAr: 'يُوصى بالمسار التأسيسي — إعداد مسبق',
    badgeClass: 'bg-warning text-dark',
    icon: 'fa-triangle-exclamation',
    title: 'Preparatory Foundation Recommended',
    titleAr: 'يُوصى باستكمال المسار التأسيسي',
    description:
      'Your assessment score indicates that preparatory foundational modules are recommended before advancing to specialized coursework.',
    descriptionAr: 'تشير نتيجتك إلى أن دراسة الوحدات التأسيسية التمهيدية موصى بها قبل البرامج التخصصية.',
  },
  FOUNDATION_RECOMMENDED: {
    label: 'FOUNDATION RECOMMENDED — PREPARATORY FOCUS ADVISED',
    labelAr: 'يُوصى بالمسار التأسيسي — إعداد مسبق',
    badgeClass: 'bg-warning text-dark',
    icon: 'fa-triangle-exclamation',
    title: 'Preparatory Foundation Recommended',
    titleAr: 'يُوصى باستكمال المسار التأسيسي',
    description:
      'Your assessment score indicates that foundational review is advised. Please explore the suggested preparatory modules.',
    descriptionAr: 'تشير نتيجتك إلى أن مراجعة الأساسيات موصى بها. استعرض البرامج التمهيدية المقترحة أدناه.',
  },
  MANUAL_REVIEW: {
    label: 'MANUAL REVIEW — COMMITTEE EVALUATION',
    labelAr: 'مراجعة يدوية — تقييم اللجنة الأكاديمية',
    badgeClass: 'bg-secondary',
    icon: 'fa-clipboard-user',
    title: 'Academic Committee Review Required',
    titleAr: 'مطلوب مراجعة اللجنة الأكاديمية',
    description:
      'Your assessment has been routed to the EGSA Academic Committee for individualized review and readiness advisement.',
    descriptionAr: 'تم تحويل تقييمك إلى اللجنة الأكاديمية لوكالة الفضاء المصرية لإجراء المراجعة الفردية.',
  },
};

export default function ReadinessResultPage() {
  const { tx, fmtDate, isAr } = useI18n();
  const { attemptId } = useParams();
  const [attempt, setAttempt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    setError('');
    readinessService
      .result(attemptId)
      .then((res) => setAttempt(res.data))
      .catch((err) => setError(err.response?.data?.message || tx('Failed to load readiness result.', 'تعذر تحميل نتيجة اختبار الجاهزية.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [attemptId]);

  const handleCreateOrContinueApplication = async () => {
    if (!attempt?.course?._id) return;
    setSubmittingApp(true);
    try {
      const res = await applicationService.create({
        courseId: attempt.course._id,
        readinessAttemptId: attempt._id,
      });
      navigate(`/student/applications/${res.data._id}`);
    } catch (err) {
      setError(err.response?.data?.message || tx('Failed to link or create application.', 'تعذر ربط أو تقديم الطلب.'));
    } finally {
      setSubmittingApp(false);
    }
  };

  if (loading) return <LoadingState label={tx('Grading and analyzing your readiness assessment…', 'جارٍ تصحيح وتحليل اختبار الجاهزية…')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!attempt) return null;

  const outcomeKey = attempt.outcome || 'MANUAL_REVIEW';
  const cfg = OUTCOME_CONFIG[outcomeKey] || OUTCOME_CONFIG.MANUAL_REVIEW;

  const linkedApp = attempt.application;
  const linkedInvoice = attempt.invoice;

  const isCrossfit = attempt.course && (attempt.course.slug === 'crossfit-functional-fitness-program' || /crossfit/i.test(attempt.course.title));
  const isEligible = ['READY', 'ELIGIBLE', 'CONDITIONALLY_READY'].includes(outcomeKey);
  const isAccepted = linkedApp && ['Accepted', 'Eligible - Payment Pending'].includes(linkedApp.status);
  const isPaid = linkedInvoice && linkedInvoice.status === 'Paid';
  const isPayable =
    linkedInvoice && ['Invoice Issued', 'Pending', 'Payment Initiated'].includes(linkedInvoice.status);

  const directEnrollPermitted = attempt.course?.directEnrollmentPermitted !== false;
  const totalCount = attempt.answers?.length || attempt.questions?.length || 12;
  const correctCount = attempt.answers
    ? attempt.answers.filter((a) => a.isCorrect).length
    : Math.round(((attempt.score || 0) / 100) * totalCount);

  return (
    <div>
      <PageHeader
        title={tx('Readiness Assessment Evaluation', 'نتيجة تقييم الجاهزية')}
        subtitle={attempt.course?.title || tx('Diagnostic Assessment Report', 'تقرير التقييم التشخيصي')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('Assessments', 'التقييمات'), to: '/student/assessments' },
          { label: tx('Readiness Result', 'نتيجة الجاهزية') },
        ]}
      />

      <div className="row justify-content-center">
        <div className="col-lg-8">
          {/* Main Score & Outcome Card */}
          <div className="egsa-card text-center mb-4 p-5 shadow-sm">
            <div className="text-muted small text-uppercase fw-bold mb-2 tracking-wide">
              {tx('Official Composite Score', 'الدرجة النهائية المعتمدة')}
            </div>
            <h1 className="display-3 fw-bold text-primary-egsa mb-1">{attempt.score}%</h1>
            <div className="text-muted fw-semibold small mb-3">
              {tx(`${correctCount} of ${totalCount} Questions Answered Correctly`, `تمت الإجابة بشكل صحيح على ${correctCount} من أصل ${totalCount} أسئلة`)}
            </div>

            <div className="mb-3">
              <span className={`badge ${cfg.badgeClass} px-3 py-2 fs-6 fw-semibold`}>
                <i className={`fa-solid ${cfg.icon} me-2`}></i>
                {isAr ? cfg.labelAr : cfg.label}
              </span>
            </div>

            <h5 className="fw-bold text-dark mb-2">{isAr ? cfg.titleAr : cfg.title}</h5>
            <p className="text-muted small mx-auto mb-3" style={{ maxWidth: '520px' }}>
              {isAr ? cfg.descriptionAr : cfg.description}
            </p>

            <div className="d-flex justify-content-center gap-3 text-muted small pt-3 border-top">
              <span>
                <i className="fa-regular fa-clock me-1 text-primary-egsa"></i>
                {tx('Submitted:', 'تاريخ الإرسال:')} {fmtDate(attempt.submittedAt || Date.now())}
              </span>
              <span>
                <i className="fa-solid fa-graduation-cap me-1 text-primary-egsa"></i>
                {tx('Program:', 'البرنامج:')} {attempt.course?.title}
              </span>
            </div>
          </div>

          {/* Medical & Safety / Academic Advisory Disclaimer */}
          {isCrossfit ? (
            <div className="alert alert-warning border-warning-subtle d-flex align-items-start gap-3 mb-4 shadow-sm">
              <i className="fa-solid fa-heart-pulse fa-lg text-danger mt-1"></i>
              <div className="small">
                <strong className="d-block mb-1 text-dark">{tx('Health, Safety & Training Disclaimer:', 'إخلاء مسؤولية الصحة والسلامة والتدريب:')}</strong>
                {tx('This readiness assessment evaluates foundational knowledge of functional fitness, exercise form, and workout safety. It is neither a medical clearance nor clinical certification of physical fitness. Always consult a qualified healthcare provider before commencing intense physical conditioning.', 'يقيس هذا التقييم المعرفة الأساسية باللياقة البدنية والسلامة، ولا يُعد شهادة طبية أو إقراراً للياقة السريرية. يُرجى استشارة طبيب مختص قبل بدء التدريبات المكثفة.')}
              </div>
            </div>
          ) : (
            <div className="alert alert-info border-info-subtle d-flex align-items-start gap-3 mb-4 shadow-sm">
              <i className="fa-solid fa-compass fa-lg text-primary-egsa mt-1"></i>
              <div className="small">
                <strong className="d-block mb-1 text-dark">{tx('Academic & Foundational Readiness Advisory:', 'إشعار الجاهزية الأكاديمية والأساسية:')}</strong>
                {tx('This diagnostic report evaluates prerequisite conceptual understanding, problem solving, and learning readiness. Your score has been recorded to ensure proper academic placement and optimal progression in your chosen space academy program.', 'يقيس هذا التقرير التشخيصي استيعاب المفاهيم المسبقة والجاهزية العلمية لضمان التسكين الأكاديمي المناسب.')}
              </div>
            </div>
          )}

          {/* Knowledge Gaps Card */}
          {attempt.knowledgeGaps?.length > 0 && (
            <div className="egsa-card mb-4 border-start border-4 border-warning p-4 shadow-sm">
              <h6 className="fw-bold text-dark mb-2">
                <i className="fa-solid fa-triangle-exclamation text-warning me-2"></i>
                {tx('Recommended Review Areas & Topics', 'الموضوعات الموصى بمراجعتها')}
              </h6>
              <p className="text-muted small mb-2">
                {tx('Based on your responses, our coaching system suggests reviewing these specific functional domains:', 'بناءً على إجاباتك، يُوصى بمراجعة المجالات التالية:')}
              </p>
              <ul className="mb-0 small text-muted">
                {attempt.knowledgeGaps.map((gap, idx) => (
                  <li key={idx} className="mb-1">
                    <span className="fw-semibold text-dark">{gap}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommended Foundation Course (if applicable) */}
          {attempt.recommendedCourse && (
            <div className="egsa-card mb-4 border-start border-4 border-primary p-4 shadow-sm">
              <span className="badge bg-primary-egsa mb-2">{tx('Suggested Preparatory Course', 'برنامج تمهيدي مقترح')}</span>
              <h5 className="fw-bold text-dark mb-1">{attempt.recommendedCourse.title}</h5>
              <p className="text-muted small mb-3">
                {tx(`This foundation course covers the prerequisite technical topics and fundamentals recommended prior to advancing to ${attempt.course.title}.`, `يغطي هذا البرنامج التأسيسي المبادئ الأساسية الموصى بها قبل الالتحاق ببرنامج ${attempt.course.title}.`)}
              </p>
              <Link
                to={`/student/courses/${attempt.recommendedCourse._id}`}
                className="btn btn-outline-primary btn-sm"
              >
                {tx('View Foundation Course Details', 'عرض تفاصيل البرنامج التأسيسي')}
              </Link>
            </div>
          )}

          {/* Admissions & Payment Journey Status Card */}
          <div className="egsa-card p-4 mb-4 bg-light border shadow-sm">
            <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
              <i className="fa-solid fa-route text-primary-egsa"></i>
              {tx('Your Admissions & Enrollment Next Steps', 'خطواتك التالية في القبول والتسجيل')}
            </h6>

            {isPaid ? (
              <div className="p-3 bg-white rounded border d-flex justify-content-between align-items-center">
                <div>
                  <div className="badge bg-success mb-1">{tx('Enrolled & Confirmed', 'مسجل ومؤكد')}</div>
                  <h6 className="fw-bold text-dark mb-0">{tx('You are enrolled in this course!', 'أنت مسجل في هذا البرنامج!')}</h6>
                  <small className="text-muted">{tx('Payment verified and seat allocated.', 'تم التحقق من السداد وتخصيص المقعد.')}</small>
                </div>
                <Link to="/student/dashboard" className="btn btn-primary btn-sm">
                  {tx('Go to Student Dashboard', 'العودة للوحة التحكم')}
                </Link>
              </div>
            ) : isPayable && isAccepted ? (
              <div className="p-3 bg-white rounded border d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <div className="badge bg-success mb-1">{tx('Admissions Accepted', 'تم قبول الطلب')}</div>
                  <h6 className="fw-bold text-dark mb-0">{tx('Seat Reserved — Invoice Ready for Payment', 'المقعد محجوز — الفاتورة جاهزة للسداد')}</h6>
                  <small className="text-muted">
                    {tx('Total:', 'الإجمالي:')} {linkedInvoice.amount} {tx(linkedInvoice.currency || 'EGP', 'ج.م')} · {tx('Due:', 'تاريخ الاستحقاق:')}{' '}
                    {fmtDate(linkedInvoice.dueDate)}
                  </small>
                </div>
                <Link
                  to={`/student/payments?invoiceId=${linkedInvoice._id}&applicationId=${linkedApp._id}`}
                  className="btn btn-accent px-4 py-2 fw-bold"
                >
                  <i className="fa-solid fa-credit-card me-2"></i>
                  {linkedInvoice.status === 'Payment Initiated' ? tx('Continue Payment', 'متابعة السداد') : tx('Pay Now', 'ادفع الآن')}
                </Link>
              </div>
            ) : linkedApp ? (
              <div className="p-3 bg-white rounded border d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <div className="badge bg-info text-dark mb-1">{tx('Status:', 'الحالة:')} {linkedApp.status}</div>
                  <h6 className="fw-bold text-dark mb-0">{tx('Application Connected', 'الطلب مرتبط بالتقييم')}</h6>
                  <small className="text-muted d-block">
                    {linkedApp.status === 'Under Review' || linkedApp.status === 'Manual Review'
                      ? tx('Your application and readiness attempt are currently being reviewed by the Admissions Committee.', 'طلبك ونتيجة الاختبار قيد المراجعة لدى لجنة القبول.')
                      : linkedApp.status === 'Foundation Recommended'
                      ? tx('Preparatory foundational concepts recommended before specialized coursework. Direct admission remains available.', 'يُوصى بمسار تمهيدي تأسيسي، مع إتاحة القبول المباشر.')
                      : `${tx('Application reference:', 'رقم الطلب:')} ${linkedApp.referenceNumber || linkedApp._id}`}
                  </small>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                  {linkedApp.status === 'Foundation Recommended' && (
                    <Link to={`/student/applications/${linkedApp._id}/foundation`} className="btn btn-outline-warning text-dark btn-sm fw-semibold">
                      <i className="fa-solid fa-graduation-cap me-1"></i> {tx('Review Foundation Request', 'مراجعة طلب المسار التأسيسي')}
                    </Link>
                  )}
                  {linkedApp.status === 'Foundation Recommended' && directEnrollPermitted && (
                    <Link to={`/student/applications/${linkedApp._id}`} className="btn btn-primary btn-sm fw-semibold">
                      <i className="fa-solid fa-credit-card me-1"></i> {tx('Proceed to Direct Enrollment', 'المتابعة للتسجيل المباشر')}
                    </Link>
                  )}
                  {linkedApp.status !== 'Foundation Recommended' && (
                    <Link to={`/student/applications/${linkedApp._id}`} className="btn btn-primary btn-sm">
                      {tx('View Application Details', 'عرض تفاصيل الطلب')}
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white rounded border d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <h6 className="fw-bold text-dark mb-0">{tx('Application Not Yet Formally Registered', 'لم يتم تسجيل طلب التحاق رسمي بعد')}</h6>
                  <small className="text-muted">
                    {tx(`Submit your application now to connect your score (${attempt.score}%) to the admissions seat queue.`, `قدّم طلبك الآن لربط نتيجتك (${attempt.score}%) بقائمة القبول.`)}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn-primary px-4 py-2"
                  onClick={handleCreateOrContinueApplication}
                  disabled={submittingApp}
                >
                  {submittingApp ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                      {tx('Registering Application…', 'جارٍ تسجيل الطلب…')}
                    </>
                  ) : (
                    <>
                      {tx('Submit Application', 'تقديم الطلب')} <i className="fa-solid fa-arrow-right ms-2"></i>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Bottom Actions */}
          <div className="d-flex justify-content-between align-items-center mt-4">
            <Link to="/student/programs" className="btn btn-outline-secondary">
              <i className="fa-solid fa-arrow-left me-1"></i> {tx('Explore Programs', 'استكشاف البرامج')}
            </Link>

            {linkedApp && (
              <Link to={`/student/applications/${linkedApp._id}`} className="btn btn-outline-primary">
                {tx('View Application', 'عرض الطلب')} #{linkedApp.referenceNumber || ''}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
