import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { courseService } from '../../services/courseService';
import { applicationService } from '../../services/cycleServices';
import { LoadingState, ErrorState, StatusBadge, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

const RESULT_ICON = {
  Eligible: 'fa-circle-check text-secondary-egsa',
  'Conditionally Eligible': 'fa-circle-exclamation text-accent-egsa',
  'Foundation Required': 'fa-triangle-exclamation text-danger-egsa',
  'Manual Review': 'fa-magnifying-glass text-primary-egsa',
  'Not Eligible': 'fa-circle-xmark text-danger-egsa',
};

export default function CourseFitPage() {
  const { tx } = useI18n();
  const { id } = useParams();
  const [fit, setFit] = useState(null);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([
      courseService.checkFit(id),
      courseService.get(id).catch(() => null),
    ])
      .then(([fitRes, courseRes]) => {
        setFit(fitRes.data);
        if (courseRes) setCourse(courseRes.data);
      })
      .catch((err) => setError(err.response?.data?.message || tx('Failed to check course fit.', 'تعذر فحص ملاءمة البرنامج.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleDirectEnroll = async () => {
    setApplying(true);
    try {
      const res = await applicationService.create({ courseId: id, directEnroll: true });
      const app = res.data;
      const invId = res.invoice?._id || app?.invoice?._id || app?.invoice;
      if (app && ['Accepted', 'Eligible - Payment Pending'].includes(app.status)) {
        if (invId) {
          navigate(`/student/payments?invoiceId=${invId}&applicationId=${app._id}`);
        } else {
          navigate(`/student/payments?applicationId=${app._id}`);
        }
      } else if (app) {
        navigate(`/student/applications/${app._id}`);
      } else {
        navigate('/student/applications');
      }
    } catch (err) {
      setError(err.response?.data?.message || tx('Failed to process direct enrollment.', 'تعذر إتمام التسجيل المباشر.'));
    } finally {
      setApplying(false);
    }
  };

  const handleStandardApply = async () => {
    setApplying(true);
    try {
      const res = await applicationService.create({ courseId: id, directEnroll: false });
      const app = res.data;
      if (app?._id) {
        navigate(`/student/applications/${app._id}`);
      } else {
        navigate('/student/applications');
      }
    } catch (err) {
      setError(err.response?.data?.message || tx('Failed to submit application.', 'تعذر تقديم الطلب.'));
    } finally {
      setApplying(false);
    }
  };

  const handleApplyOrAssess = async () => {
    if (fit.result === 'Foundation Required') {
      setApplying(true);
      try {
        await applicationService.create({ courseId: id, directEnroll: false });
        navigate('/student/applications');
      } catch (err) {
        setError(err.response?.data?.message || tx('Failed to submit application.', 'تعذر تقديم الطلب.'));
      } finally {
        setApplying(false);
      }
      return;
    }

    if (!fit.requiresReadiness) {
      if (course?.price != null && course?.directEnrollmentPermitted !== false) {
        return handleDirectEnroll();
      }
      return handleStandardApply();
    }

    navigate(`/student/readiness/start?courseId=${id}`);
  };

  if (loading) return <LoadingState label={tx('Checking your prerequisite alignment and course fit…', 'جارٍ فحص استيفاء المتطلبات المسبقة وملاءمة البرنامج…')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!fit) return null;

  return (
    <div>
      <PageHeader
        title={tx('Course Fit & Prerequisite Evaluation', 'فحص ملاءمة البرنامج والمتطلبات المسبقة')}
        subtitle={course ? course.title : tx('Prerequisite Alignment Check', 'التحقق من توافق المتطلبات المسبقة')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('Explore Programs', 'استكشاف البرامج'), to: '/student/programs' },
          { label: course ? course.title : tx('Course', 'البرنامج'), to: `/student/courses/${id}` },
          { label: tx('Fit Check', 'فحص الملاءمة') },
        ]}
      />

      <div className="row justify-content-center">
        <div className="col-lg-8">
          <div className="egsa-card text-center mb-4 p-4 p-md-5">
            <i className={`fa-solid ${RESULT_ICON[fit.result] || 'fa-circle-info'} fa-4x mb-3`}></i>
            <h4 className="fw-bold mb-2">{tx('Evaluation Outcome', 'نتيجة التقييم')}</h4>
            <div className="d-flex justify-content-center mb-2">
              <StatusBadge status={fit.result} />
            </div>
            <p className="text-muted small mx-auto mb-0" style={{ maxWidth: '480px' }}>
              {fit.result === 'Eligible'
                ? tx('Your academic background satisfies the prerequisite standards for this program.', 'خلفيتك الأكاديمية تستوفي معايير الالتحاق المسبقة لهذا البرنامج.')
                : fit.result === 'Foundation Required'
                ? tx('A mandatory foundational prerequisite has not been completed yet.', 'يوجد متطلب تأسيسي إلزامي لم يكتمل بعد.')
                : tx('Review the detailed evaluation criteria below.', 'راجع معايير التقييم التفصيلية أدناه.')}
            </p>
          </div>

          <div className="egsa-card p-4 mb-4">
            <h5 className="fw-bold text-dark mb-3">{tx('Evaluation Breakdown & Criteria', 'تفاصيل التقييم والمعايير')}</h5>
            <div className="d-flex flex-column gap-3">
              {fit.reasons.map((r, idx) => (
                <div key={idx} className="p-3 rounded bg-light border d-flex align-items-start gap-3">
                  <i
                    className={`fa-solid ${
                      r.code === 'OK' ? 'fa-check text-secondary-egsa' : 'fa-circle-exclamation text-accent-egsa'
                    } mt-1 fs-5`}
                  ></i>
                  <div className="flex-grow-1">
                    <div className="fw-semibold text-dark mb-1">{r.message}</div>
                    {r.recommendedNextStep && (
                      <div className="text-muted small">
                        <strong>{tx('Recommended Next Step:', 'الخطوة المقترحة:')}</strong> {r.recommendedNextStep}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <Link to="/student/programs" className="btn btn-outline-secondary btn-sm">
                <i className="fa-solid fa-arrow-left me-1"></i> {tx('Browse Other Courses', 'تصفح برامج أخرى')}
              </Link>
              <Link to={`/student/readiness/start?courseId=${id}`} className="btn btn-outline-primary btn-sm">
                <i className="fa-solid fa-clipboard-check me-1"></i> {tx('Diagnostic Readiness', 'اختبار الجاهزية')}
              </Link>
            </div>

            <div className="d-flex align-items-center gap-2 flex-wrap">
              {fit.result === 'Not Eligible' ? (
                <button
                  className="btn btn-outline-primary btn-sm"
                  onClick={handleStandardApply}
                  disabled={applying}
                  title={tx('Submit your qualifications for manual admissions committee evaluation', 'تقديم مؤهلاتك لمراجعة لجنة القبول')}
                >
                  {applying ? tx('Submitting…', 'جارٍ الإرسال…') : tx('Submit for Committee Review', 'تقديم لمراجعة اللجنة')}
                </button>
              ) : fit.result === 'Foundation Required' ? (
                <div className="d-flex gap-2">
                  <button
                    className="btn btn-warning btn-sm px-3"
                    onClick={handleApplyOrAssess}
                    disabled={applying}
                  >
                    {applying ? tx('Submitting…', 'جارٍ الإرسال…') : tx('Apply to Recommended Foundation', 'التقديم للمسار التأسيسي الموصى به')}
                  </button>
                  <button
                    className="btn btn-outline-secondary btn-sm px-3"
                    onClick={handleStandardApply}
                    disabled={applying}
                  >
                    {tx('Submit for Review Anyway', 'تقديم للمراجعة على أي حال')}
                  </button>
                </div>
              ) : (
                <>
                  {course?.price != null && course?.directEnrollmentPermitted !== false ? (
                    <button
                      className="btn btn-primary btn-sm px-3 fw-bold"
                      onClick={handleDirectEnroll}
                      disabled={applying}
                    >
                      {applying ? tx('Reserving…', 'جارٍ الحجز…') : (
                        <>
                          <i className="fa-solid fa-credit-card me-1"></i> {tx('Enroll & Pay Now', 'التسجيل والدفع الآن')}
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      className="btn btn-primary btn-sm px-3 fw-bold"
                      onClick={handleStandardApply}
                      disabled={applying}
                    >
                      {applying ? tx('Submitting…', 'جارٍ الإرسال…') : (
                        <>
                          <i className="fa-solid fa-paper-plane me-1"></i> {tx('Submit Application', 'تقديم الطلب')}
                        </>
                      )}
                    </button>
                  )}
                  {fit.requiresReadiness && (
                    <button
                      className="btn btn-outline-primary btn-sm px-3 fw-semibold"
                      onClick={handleApplyOrAssess}
                      disabled={applying}
                    >
                      {tx('Check Readiness First', 'اجتياز اختبار الجاهزية أولاً')} <i className="fa-solid fa-arrow-right ms-1"></i>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
