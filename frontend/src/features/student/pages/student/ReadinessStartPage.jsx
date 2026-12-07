import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom';
import { readinessService, applicationService } from '../../services/cycleServices';
import { courseService } from '../../services/courseService';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingState, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import './ReadinessStartPage.css';

const TECHNICAL_COMPETENCIES = [
  {
    icon: 'fa-brain',
    title: 'Logical Thinking & Systems',
    titleAr: 'التفكير المنطقي وتحليل النظم',
    desc: 'Quantitative reasoning, algorithmic logic & systems analysis',
    descAr: 'الاستدلال الكمي والمنطق الخوارزمي وتحليل النظم',
  },
  {
    icon: 'fa-ruler-combined',
    title: 'Measurement & Physics',
    titleAr: 'القياس والفيزياء الأساسية',
    desc: 'Scientific units, telemetry scales & fundamental principles',
    descAr: 'الوحدات العلمية ومقاييس القياس والمبادئ الفيزيائية الأساسية',
  },
  {
    icon: 'fa-flask-vial',
    title: 'Hypothesis & Diagnostics',
    titleAr: 'الفرضيات والتشخيص الفني',
    desc: 'Formulating testable models, anomaly detection & troubleshooting',
    descAr: 'صياغة النماذج القابلة للاختبار واكتشاف الأعطال ومعالجتها',
  },
  {
    icon: 'fa-chart-line',
    title: 'Telemetry & Data Analysis',
    titleAr: 'القياس وتحليل البيانات',
    desc: 'Data interpretation, time-series graphs & signal verification',
    descAr: 'تفسير البيانات والمنحنيات الزمنية والتحقق من الإشارات',
  },
  {
    icon: 'fa-certificate',
    title: 'Scientific Methodology',
    titleAr: 'المنهجية العلمية',
    desc: 'Empirical reproducibility, academic integrity & research rigor',
    descAr: 'الدقة البحثية والنزاهة الأكاديمية وقابلية التحقق التجريبي',
  },
  {
    icon: 'fa-shield-halved',
    title: 'Operational Lab Protocols',
    titleAr: 'بروتوكولات السلامة المعملية',
    desc: 'Equipment handling safety, clean-room standards & compliance',
    descAr: 'سلامة التعامل مع الأجهزة ومعايير الغرف النظيفة',
  },
  {
    icon: 'fa-compass',
    title: 'Independent Critical Inquiry',
    titleAr: 'التفكير النقدي المستقل',
    desc: 'Self-directed research, deductive clarity & problem decomposition',
    descAr: 'البحث المستقل وتفكيك المشكلات الهندسية المعقدة',
  },
  {
    icon: 'fa-shuttle-space',
    title: 'Curriculum Alignment',
    titleAr: 'مواءمة المنهج التدريبي',
    desc: 'Prerequisite readiness for specialized aerospace and tech tracks',
    descAr: 'الجاهزية المسبقة للمسارات الفضائية والتقنية المتخصصة',
  },
];

const CROSSFIT_COMPETENCIES = [
  {
    icon: 'fa-dumbbell',
    title: 'Movement Mechanics',
    titleAr: 'ميكانيكا الحركة',
    desc: 'Functional fitness fundamentals and core joint stabilization',
    descAr: 'أساسيات اللياقة الوظيفية وثبات المفاصل',
  },
  {
    icon: 'fa-fire',
    title: 'Warm-up & Mobility',
    titleAr: 'الإحماء والمرونة',
    desc: 'Dynamic activation, joint mobility drills & structured cool-downs',
    descAr: 'التنشيط الحركي وتمارين مرونة المفاصل والتهدئة',
  },
  {
    icon: 'fa-person-running',
    title: 'Bodyweight Standards',
    titleAr: 'تمارين وزن الجسم',
    desc: 'Controlled air squats, push-ups, lunges & postural balance',
    descAr: 'التحكم الحركي والتوازن القوامي في التمارين الأساسية',
  },
  {
    icon: 'fa-shield-heart',
    title: 'Injury Mitigation',
    titleAr: 'الوقاية من الإصابات',
    desc: 'Joint alignment, neutral spine awareness & safe technical form',
    descAr: 'الأداء الفني الآمن وحماية المفاصل والعمود الفقري',
  },
  {
    icon: 'fa-droplet',
    title: 'Hydration & Recovery',
    titleAr: 'الترطيب والاستشفاء',
    desc: 'Central recovery protocols, hydration guidelines & muscle rest',
    descAr: 'بروتوكولات الاستشفاء العضلي وإرشادات الترطيب',
  },
  {
    icon: 'fa-heart-pulse',
    title: 'Effort Calibration',
    titleAr: 'تقدير الجهد البدني',
    desc: 'Distinguishing safe muscular exertion from acute strain signals',
    descAr: 'التمييز بين الجهد التدريبي الآمن ومؤشرات الإجهاد',
  },
  {
    icon: 'fa-clipboard-user',
    title: 'Coaching Compliance',
    titleAr: 'الالتزام بتوجيهات المدرب',
    desc: 'Responsiveness to technical cues & academy floor safety rules',
    descAr: 'الاستجابة للتوجيهات الفنية وقواعد السلامة بالصالة',
  },
  {
    icon: 'fa-sliders',
    title: 'Movement Scaling',
    titleAr: 'تدرج التمارين',
    desc: 'Appropriate exercise regressions & adaptive workout pacing',
    descAr: 'تكييف شدة التمارين بما يناسب المستوى البدني',
  },
];

const SCORING_TIERS = [
  {
    range: '80% – 100%',
    status: 'Eligible / Ready',
    statusAr: 'مؤهل / جاهز',
    desc: 'Direct clearance for admissions processing and seat allocation.',
    descAr: 'موافقة مباشرة لاستكمال إجراءات القبول وتخصيص المقعد.',
    tierClass: 'tier-ready',
    pillClass: 'pill-ready',
    icon: 'fa-circle-check',
  },
  {
    range: '50% – 79%',
    status: 'Foundation Recommended',
    statusAr: 'يُوصى بالمسار التأسيسي',
    desc: 'Preparatory foundational modules advised for optimal progression.',
    descAr: 'يُنصح بدراسة الوحدات التمهيدية لتحقيق أفضل تقدم ممكن.',
    tierClass: 'tier-foundation',
    pillClass: 'pill-foundation',
    icon: 'fa-triangle-exclamation',
  },
  {
    range: 'Below 50%',
    rangeAr: 'أقل من 50%',
    status: 'Committee Review',
    statusAr: 'مراجعة اللجنة',
    desc: 'Referred to EGSA Academic Committee for individualized evaluation.',
    descAr: 'يُحال الطلب إلى اللجنة الأكاديمية للتقييم الفردي.',
    tierClass: 'tier-review',
    pillClass: 'pill-review',
    icon: 'fa-user-tie',
  },
];

export default function ReadinessStartPage() {
  const { tx, isAr } = useI18n();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [courseId, setCourseId] = useState(params.get('courseId') || location.state?.courseId || '');
  const [course, setCourse] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [loadingCourse, setLoadingCourse] = useState(false);
  const [starting, setStarting] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState('');
  const [availableCourses, setAvailableCourses] = useState([]);

  useEffect(() => {
    const id = params.get('courseId') || location.state?.courseId;
    if (id) {
      setCourseId(id);
      setLoadingCourse(true);
      courseService
        .get(id)
        .then((res) => {
          setCourse(res.data);
          if (isAuthenticated) {
            readinessService.status(id)
              .then((sRes) => setStatusData(sRes.data))
              .catch(() => {});
          }
        })
        .catch(() => {})
        .finally(() => setLoadingCourse(false));
    } else {
      courseService
        .list({ limit: 50 })
        .then((res) => {
          const list = res.data || [];
          setAvailableCourses(list);
          const firstCourse = list[0];
          if (firstCourse) {
            setCourseId(firstCourse._id);
            setCourse(firstCourse);
            if (isAuthenticated) {
              readinessService.status(firstCourse._id)
                .then((sRes) => setStatusData(sRes.data))
                .catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  }, [params, location.state, isAuthenticated]);

  const handleStart = async (retake = false) => {
    if (!courseId) {
      setError('Please select a course to start the readiness assessment.');
      return;
    }

    if (!isAuthenticated) {
      navigate(`/student/login?redirect=/student/readiness/start?courseId=${courseId}`);
      return;
    }

    setStarting(true);
    setError('');

    try {
      const res = await readinessService.start(courseId, { retake });
      if (res?.data?.attemptId && res?.data?.questions) {
        sessionStorage.setItem(`egsa_attempt_${res.data.attemptId}`, JSON.stringify(res.data.questions));
        navigate(`/student/readiness/${res.data.attemptId}`);
      } else {
        throw new Error('Unexpected assessment response from server.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || '';
      setError(
        msg ||
          'Could not initiate readiness assessment. Please ensure your session is active.'
      );
    } finally {
      setStarting(false);
    }
  };

  const handleDirectEnroll = async () => {
    const targetId = courseId || course?._id;
    if (!targetId) return;

    if (!isAuthenticated) {
      navigate(`/student/login?redirect=/student/readiness/start?courseId=${targetId}`);
      return;
    }

    try {
      setEnrolling(true);
      setError('');
      const res = await applicationService.create({
        courseId: targetId,
        directEnroll: true,
      });

      const app = res.data;
      const invId = res.invoice?._id || app?.invoice?._id || app?.invoice;

      if (app?.status === 'Waitlisted') {
        navigate('/student/applications');
      } else if (invId) {
        navigate(`/student/payments?invoiceId=${invId}&applicationId=${app._id}`);
      } else {
        navigate('/student/applications');
      }
    } catch (err) {
      console.error('Direct enrollment error:', err);
      setError(err.response?.data?.message || 'Failed to process direct enrollment.');
    } finally {
      setEnrolling(false);
    }
  };

  const isCrossfit = course && (course.slug === 'crossfit-functional-fitness-program' || /crossfit/i.test(course.title));

  return (
    <div>
      <PageHeader
        title={course ? `${course.title} — ${tx('Readiness Assessment', 'اختبار الجاهزية')}` : tx('Course Readiness Assessment', 'اختبار الجاهزية للبرنامج')}
        subtitle={tx('Evaluate foundational knowledge, analytical reasoning, and learning readiness standards before admissions processing.', 'تقييم المعارف الأساسية والتفكير التحليلي ومعايير الجاهزية قبل إجراءات القبول.')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('Explore Programs', 'استكشاف البرامج'), to: '/student/programs' },
          { label: tx('Readiness Assessment', 'اختبار الجاهزية') },
        ]}
      />

      {error && (
        <div className="alert alert-danger d-flex align-items-center gap-2 mb-4" role="alert">
          <i className="fa-solid fa-triangle-exclamation"></i>
          <div>{error}</div>
        </div>
      )}

      {loadingCourse ? (
        <LoadingState label={tx('Loading program details…', 'جارٍ تحميل تفاصيل البرنامج…')} />
      ) : (
        <div className="readiness-container pb-5">
          {/* Active or Completed Attempt Notifications */}
          {statusData?.inProgressAttemptId && (
            <div className="alert alert-info border-info-subtle d-flex align-items-center justify-content-between flex-wrap gap-3 mb-4 p-3 rounded-3 shadow-sm">
              <div className="d-flex align-items-center gap-3">
                <div className="readiness-section-icon" style={{ width: 38, height: 38, fontSize: '1.1rem' }}>
                  <i className="fa-solid fa-clock-rotate-left"></i>
                </div>
                <div>
                  <strong className="d-block text-dark">{tx('Active Assessment In Progress', 'يوجد اختبار جاهزية قيد التنفيذ')}</strong>
                  <span className="small text-muted">
                    {tx('You have an unfinished attempt saved for this course. You can resume without losing progress.', 'لديك محاولة غير مكتملة محفوظة لهذا البرنامج، يمكنك استكمالها دون فقدان إجاباتك.')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm px-3 py-2 fw-bold shadow-sm rounded-pill"
                onClick={() => handleStart(false)}
                disabled={starting}
              >
                <i className="fa-solid fa-play me-1.5"></i> {tx('Resume Assessment', 'استكمال الاختبار')}
              </button>
            </div>
          )}

          {statusData?.latestSubmittedAttemptId && (
            <div className="alert alert-success-subtle border-success-subtle d-flex align-items-center justify-content-between flex-wrap gap-3 mb-4 p-3 rounded-3 shadow-sm">
              <div className="d-flex align-items-center gap-3">
                <div className="readiness-section-icon" style={{ width: 38, height: 38, fontSize: '1.1rem', background: '#ecfdf5', color: '#059669' }}>
                  <i className="fa-solid fa-circle-check"></i>
                </div>
                <div>
                  <strong className="d-block text-dark">
                    {tx('Assessment Completed: Score', 'اكتمل الاختبار: النتيجة')} {statusData.latestScore}%
                  </strong>
                  <span className="small text-muted">
                    {tx('Status outcome:', 'النتيجة:')} <strong className="text-dark">{statusData.latestOutcome?.replace(/_/g, ' ')}</strong>
                  </span>
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
                <Link
                  to={`/student/readiness/${statusData.latestSubmittedAttemptId}/result`}
                  className="btn btn-outline-success btn-sm px-3 py-1.5 fw-semibold rounded-pill"
                >
                  {tx('View Result', 'عرض النتيجة')}
                </Link>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm px-3 py-1.5 rounded-pill"
                  onClick={() => handleStart(true)}
                  disabled={starting}
                  title={tx('Retake the readiness assessment', 'إعادة إجراء اختبار الجاهزية')}
                >
                  {tx('Retake', 'إعادة الاختبار')}
                </button>
              </div>
            </div>
          )}

          {/* Course Selector if none preselected */}
          {!params.get('courseId') && availableCourses.length > 0 && (
            <div className="readiness-master-card p-4 mb-4">
              <label className="form-label fw-bold text-dark mb-2 d-flex align-items-center gap-2">
                <i className="fa-solid fa-graduation-cap text-primary"></i>
                {tx('Select Program to Evaluate:', 'اختر البرنامج المراد تقييم الجاهزية له:')}
              </label>
              <select
                className="form-select form-select-lg rounded-3"
                value={courseId}
                onChange={(e) => {
                  const sel = availableCourses.find((c) => c._id === e.target.value);
                  setCourseId(e.target.value);
                  setCourse(sel);
                  if (isAuthenticated && sel) {
                    readinessService.status(sel._id)
                      .then((sRes) => setStatusData(sRes.data))
                      .catch(() => setStatusData(null));
                  }
                }}
              >
                {availableCourses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.title} ({c.level || tx('All Levels', 'جميع المستويات')})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Master Overview Card */}
          <div className="readiness-master-card p-4 p-md-5 mb-4">
            {/* Header Badges */}
            <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
              <span className="readiness-badge-tech">
                <i className={`fa-solid ${isCrossfit ? 'fa-dumbbell' : 'fa-satellite'}`}></i>
                {isCrossfit ? tx('Physical Conditioning & Spaceflight Fitness', 'التأهيل البدني واللياقة الفضائية') : course?.category || tx('EGSA Academy Program', 'برنامج أكاديمية الفضاء')}
              </span>
              <span className="readiness-badge-neutral">
                {course?.level || tx('Introductory', 'تمهيدي')}
              </span>
              {course?.hasCustomReadinessQuestions ? (
                <span className="readiness-badge-success">
                  <i className="fa-solid fa-check-double"></i> {tx('Course-Specific Assessment', 'اختبار مخصص للبرنامج')}
                </span>
              ) : (
                <span className="readiness-badge-neutral">
                  <i className="fa-solid fa-certificate"></i> {tx('Academy Standard Assessment', 'اختبار الجاهزية المعياري')}
                </span>
              )}
            </div>

            <h2 className="fw-bold text-dark mb-2" style={{ letterSpacing: '-0.02em' }}>
              {course?.title || tx('EGSA Program Readiness Assessment', 'تقييم الجاهزية لبرامج الأكاديمية')}
            </h2>
            <p className="text-muted mb-4 fs-6" style={{ maxWidth: '820px', lineHeight: 1.6 }}>
              {course?.tagline ||
                course?.subtitle ||
                (isCrossfit
                  ? tx('Comprehensive physical conditioning readiness evaluation covering functional movement mechanics, injury prevention, progressive overload, and recovery.', 'تقييم شامل لجاهزية اللياقة الوظيفية وميكانيكا الحركة والوقاية من الإصابات والاستشفاء.')
                  : tx('Comprehensive foundational readiness evaluation covering logical reasoning, core technical principles, problem solving, and curriculum readiness.', 'تقييم شامل للجاهزية الأساسية يشمل التفكير المنطقي والمبادئ الفنية وحل المشكلات.'))}
            </p>

            {/* Optional Assessment Notice */}
            <div className="alert alert-primary-subtle border-primary-subtle d-flex align-items-center gap-2.5 mb-4 p-3 rounded-3 small text-dark">
              <i className="fa-solid fa-circle-check text-primary fs-5 flex-shrink-0"></i>
              <span>
                <strong>{tx('Assessment is Optional:', 'الاختبار اختياري:')}</strong> {tx('You can take this assessment to evaluate your knowledge and readiness standards, or proceed directly to enrollment and payment at any time.', 'يمكنك إجراء هذا التقييم لقياس مستواك المعرفي أو التوجه مباشرة للتسجيل والسداد في أي وقت.')}
              </span>
            </div>

            {/* 1. Modern Top Metric Cards */}
            <div className="readiness-metrics-grid">
              <div className="readiness-metric-card">
                <div className="readiness-metric-icon-wrap readiness-metric-icon-blue">
                  <i className="fa-solid fa-list-check"></i>
                </div>
                <div className="readiness-metric-data">
                  <div className="readiness-metric-value">{tx('12 Questions', '12 سؤالاً')}</div>
                  <div className="readiness-metric-label">{tx('Multiple Choice', 'اختيار من متعدد')}</div>
                </div>
              </div>

              <div className="readiness-metric-card">
                <div className="readiness-metric-icon-wrap readiness-metric-icon-amber">
                  <i className="fa-regular fa-clock"></i>
                </div>
                <div className="readiness-metric-data">
                  <div className="readiness-metric-value">{tx('10–15 Mins', '10–15 دقيقة')}</div>
                  <div className="readiness-metric-label">{tx('Self-Paced', 'توقيت مرن')}</div>
                </div>
              </div>

              <div className="readiness-metric-card">
                <div className="readiness-metric-icon-wrap readiness-metric-icon-emerald">
                  <i className="fa-solid fa-award"></i>
                </div>
                <div className="readiness-metric-data">
                  <div className="readiness-metric-value">{tx('80% Passing', 'نسبة النجاح 80%')}</div>
                  <div className="readiness-metric-label">{tx('Direct Eligibility', 'تأهل مباشر')}</div>
                </div>
              </div>
            </div>

            {/* 2. What is covered - Compact Micro-cards Grid */}
            <div className="readiness-section-title">
              <span className="readiness-section-icon">
                <i className="fa-solid fa-microchip"></i>
              </span>
              <span>{tx('What This Assessment Evaluates', 'محاور التقييم')}</span>
            </div>

            <div className="readiness-eval-grid">
              {(isCrossfit ? CROSSFIT_COMPETENCIES : TECHNICAL_COMPETENCIES).map((item) => (
                <div key={item.title} className="readiness-eval-card">
                  <div className="readiness-eval-icon">
                    <i className={`fa-solid ${item.icon}`}></i>
                  </div>
                  <div className="readiness-eval-body">
                    <div className="readiness-eval-title">{isAr ? item.titleAr : item.title}</div>
                    <p className="readiness-eval-desc">{isAr ? item.descAr : item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* 3. Scoring Policy Tiers - Compact Horizontal Roadmap */}
            <div className="readiness-section-title">
              <span className="readiness-section-icon">
                <i className="fa-solid fa-chart-pie"></i>
              </span>
              <span>{tx('Admissions Scoring Tiers', 'فئات التقييم والقبول')}</span>
            </div>

            <div className="readiness-tiers-strip">
              {SCORING_TIERS.map((tier) => (
                <div key={tier.range} className={`readiness-tier-card ${tier.tierClass}`}>
                  <div className="readiness-tier-header">
                    <span className={`readiness-tier-pill ${tier.pillClass}`}>
                      <i className={`fa-solid ${tier.icon} me-1`}></i>
                      {isAr && tier.rangeAr ? tier.rangeAr : tier.range}
                    </span>
                    <span className="readiness-tier-title">{isAr ? tier.statusAr : tier.status}</span>
                  </div>
                  <p className="readiness-tier-desc">{isAr ? tier.descAr : tier.desc}</p>
                </div>
              ))}
            </div>

            {/* 4. Context Disclaimer Advisory */}
            <div className={`readiness-advisory-box ${isCrossfit ? 'warning-tone' : ''}`}>
              <div className="readiness-advisory-icon">
                <i className={`fa-solid ${isCrossfit ? 'fa-heart-pulse' : 'fa-compass'}`}></i>
              </div>
              <div className="readiness-advisory-content">
                {isCrossfit ? (
                  <>
                    <strong className="d-block mb-1">{tx('Important Health & Safety Disclaimer:', 'تنويه مهم حول الصحة والسلامة:')}</strong>
                    {tx('This assessment evaluates introductory training concepts, safety rules, and consistency awareness. It is not a medical clearance or proof of clinical fitness. Students are encouraged to consult a certified physician before starting high-intensity physical conditioning.', 'يقيس هذا التقييم المفاهيم التمهيدية وقواعد السلامة، ولا يُعد تصريحاً طبياً. يُنصح باستشارة طبيب مختص قبل بدء التدريب البدني عالي الشدة.')}
                  </>
                ) : (
                  <>
                    <strong className="d-block mb-1">{tx('Academic & Foundational Readiness Advisory:', 'إرشاد الجاهزية الأكاديمية:')}</strong>
                    {tx('This diagnostic readiness assessment evaluates foundational concepts, analytical problem solving, and learning readiness. It ensures proper program placement and maximizes cadet academic success across EGSA Space Academy tracks.', 'يقيس هذا التقييم التشخيصي المفاهيم الأساسية ومهارات التحليل لضمان التسكين الأكاديمي المناسب وتحقيق أفضل استفادة من برامج الأكاديمية.')}
                  </>
                )}
              </div>
            </div>

            {/* 5. Start Button & Actions */}
            <div className="readiness-actions-bar">
              <Link to="/student/programs" className="readiness-cta-secondary">
                <i className="fa-solid fa-arrow-left"></i> {tx('Return to Programs', 'العودة إلى البرامج')}
              </Link>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                {course?.price != null && (
                  <button
                    type="button"
                    className="readiness-cta-direct"
                    onClick={handleDirectEnroll}
                    disabled={enrolling}
                  >
                    {enrolling ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                        {tx('Enrolling…', 'جارٍ التسجيل…')}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-bolt text-primary"></i> {tx('Skip & Enroll Directly', 'تخطي والتسجيل المباشر')} ({course.price} {tx(course.currency || 'EGP', 'ج.م')})
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  className="readiness-cta-primary"
                  onClick={() => handleStart(false)}
                  disabled={starting || !courseId}
                >
                  {starting ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      {tx('Preparing Question Bank…', 'جارٍ تجهيز بنك الأسئلة…')}
                    </>
                  ) : statusData?.inProgressAttemptId ? (
                    <>
                      <i className="fa-solid fa-play"></i>
                      {tx('Resume Readiness Assessment', 'استكمال اختبار الجاهزية')}
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-play"></i>
                      {tx('Start Readiness Assessment', 'بدء اختبار الجاهزية')}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
