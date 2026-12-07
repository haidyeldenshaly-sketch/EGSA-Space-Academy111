import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { assessmentService, enrollmentService } from '../../services/cycleServices';
import { evaluationService } from '../../services/studentPortalServices';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './EvaluationPage.module.css';

function getEvalStatusKind(item) {
  if (item.status === 'Evaluated' || item.evaluationStatus === 'Evaluated') {
    return 'Evaluated';
  }
  if (item.status === 'Submitted' || item.status === 'Pending Evaluation' || item.isSubmitted) {
    return 'Pending';
  }
  return 'Not Submitted';
}

export default function EvaluationPage() {
  const { tx, fmtDate, fmtDateTime } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetCourseId = searchParams.get('courseId');
  const initialView = targetCourseId || searchParams.get('view') === 'surveys' ? 'surveys' : 'evaluations';

  const [activeView, setActiveView] = useState(initialView);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Backend data
  const [assessments, setAssessments] = useState([]);
  const [summary, setSummary] = useState({});
  const [enrollments, setEnrollments] = useState([]);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Evaluation Details modal
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [downloadingFile, setDownloadingFile] = useState(false);

  // Preserved Course & EGSA Agency Surveys state
  const [surveys, setSurveys] = useState([]);
  const [activeSurvey, setActiveSurvey] = useState(null);
  const [evalType, setEvalType] = useState('course');
  const [isReviewing, setIsReviewing] = useState(false);
  const [courseRatings, setCourseRatings] = useState({
    content: 5,
    instructor: 5,
    labs: 5,
    organization: 5,
    overall: 5,
  });
  const [courseComments, setCourseComments] = useState({ highlights: '', improvements: '' });
  const [agencyRatings, setAgencyRatings] = useState({
    trainingEnvironment: 5,
    facilitiesAndLabs: 5,
    organizationAndStaff: 5,
    platformExperience: 5,
    overallSatisfaction: 5,
  });
  const [recommendAgency, setRecommendAgency] = useState(true);
  const [agencyComments, setAgencyComments] = useState('');
  const [surveySubmitting, setSurveySubmitting] = useState(false);
  const [surveyError, setSurveyError] = useState('');
  const [surveySuccess, setSurveySuccess] = useState('');

  const openCourseForm = useCallback((item, reviewOnly = false) => {
    setActiveSurvey(item);
    setEvalType('course');
    setIsReviewing(reviewOnly);
    setSurveySuccess('');
    setSurveyError('');

    if (reviewOnly && item.submission?.ratings) {
      setCourseRatings({
        content: item.submission.ratings.content || 5,
        instructor: item.submission.ratings.instructor || 5,
        labs: item.submission.ratings.labs || 5,
        organization: item.submission.ratings.organization || 5,
        overall: item.submission.overallRating || 5,
      });
      setCourseComments({
        highlights:
          item.submission.comments?.highlights ||
          (typeof item.submission.comments === 'string' ? item.submission.comments : ''),
        improvements: item.submission.comments?.improvements || '',
      });
    } else {
      setCourseRatings({ content: 5, instructor: 5, labs: 5, organization: 5, overall: 5 });
      setCourseComments({ highlights: '', improvements: '' });
    }
  }, []);

  const openAgencyForm = useCallback((item, reviewOnly = false) => {
    setActiveSurvey(item);
    setEvalType('agency');
    setIsReviewing(reviewOnly);
    setSurveySuccess('');
    setSurveyError('');

    const agencyData = item.submission?.agencyFeedback;
    if (reviewOnly && agencyData) {
      setAgencyRatings({
        trainingEnvironment: agencyData.trainingEnvironment || 5,
        facilitiesAndLabs: agencyData.facilitiesAndLabs || 5,
        organizationAndStaff: agencyData.organizationAndStaff || 5,
        platformExperience: agencyData.platformExperience || 5,
        overallSatisfaction: agencyData.overallSatisfaction || 5,
      });
      setRecommendAgency(agencyData.recommendAgency !== false);
      setAgencyComments(agencyData.comments || '');
    } else {
      setAgencyRatings({
        trainingEnvironment: 5,
        facilitiesAndLabs: 5,
        organizationAndStaff: 5,
        platformExperience: 5,
        overallSatisfaction: 5,
      });
      setRecommendAgency(true);
      setAgencyComments('');
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assessRes, enrRes, surveyList] = await Promise.all([
        assessmentService.my(),
        enrollmentService.my().catch(() => ({ data: [] })),
        evaluationService.getEvaluations().catch(() => []),
      ]);

      const payload = assessRes?.data || assessRes || {};
      setAssessments(Array.isArray(payload.assessments) ? payload.assessments : []);
      setSummary(payload.summary || {});
      setEnrollments(Array.isArray(enrRes?.data) ? enrRes.data : []);

      const list = Array.isArray(surveyList) ? surveyList : [];
      setSurveys(list);

      if (targetCourseId) {
        setActiveView('surveys');
        const match = list.find((ev) => String(ev.courseId) === String(targetCourseId));
        if (match && !match.isLocked) {
          if (!match.isCourseCompleted) openCourseForm(match);
          else if (!match.isAgencyCompleted) openAgencyForm(match);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || tx('Failed to load evaluations.', 'تعذر تحميل التقييمات.'));
    } finally {
      setLoading(false);
    }
  }, [targetCourseId, openCourseForm, openAgencyForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedDetail) {
          setSelectedDetail(null);
          setDetailError('');
        } else if (activeSurvey) {
          setActiveSurvey(null);
          setSurveySuccess('');
          setSurveyError('');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDetail, activeSurvey]);

  // 3 Summary Card Metrics strictly from real backend data
  const overview = useMemo(() => {
    const evaluatedCount = assessments.filter((a) => getEvalStatusKind(a) === 'Evaluated').length;
    const pendingCount = assessments.filter((a) => getEvalStatusKind(a) === 'Pending').length;

    let avg = summary?.averagePercentage ?? null;
    if (avg == null && evaluatedCount > 0) {
      const graded = assessments.filter(
        (a) => getEvalStatusKind(a) === 'Evaluated' && typeof a.percentage === 'number'
      );
      if (graded.length > 0) {
        avg = Math.round(graded.reduce((sum, cur) => sum + cur.percentage, 0) / graded.length);
      }
    }

    return {
      averagePercentage: avg,
      evaluatedCount,
      pendingCount,
      totalCount: assessments.length,
    };
  }, [assessments, summary]);

  const courseOptions = useMemo(() => {
    const map = new Map();
    assessments.forEach((a) => {
      const id = String(a.courseId || a.course?._id || '');
      const title = a.courseTitle || a.course?.title;
      if (id && title && !map.has(id)) map.set(id, title);
    });
    enrollments.forEach((e) => {
      const c = e.course;
      if (c?._id && c?.title && !map.has(String(c._id))) {
        map.set(String(c._id), c.title);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [assessments, enrollments]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assessments.filter((item) => {
      if (courseFilter !== 'ALL') {
        const cid = String(item.courseId || item.course?._id || '');
        if (cid !== courseFilter) return false;
      }
      if (statusFilter !== 'ALL' && getEvalStatusKind(item) !== statusFilter) {
        return false;
      }
      if (q && !(item.title || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [assessments, courseFilter, statusFilter, searchQuery]);

  const hasFilters = Boolean(searchQuery.trim() || courseFilter !== 'ALL' || statusFilter !== 'ALL');

  const pendingSurveyCount = useMemo(() => {
    return surveys
      .filter((s) => !s.isLocked)
      .reduce((acc, s) => acc + (s.isCourseCompleted ? 0 : 1) + (s.isAgencyCompleted ? 0 : 1), 0);
  }, [surveys]);

  const openDetails = async (item) => {
    setDetailError('');
    setDetailLoading(true);
    setSelectedDetail({
      assessment: item,
      submission: null,
      result: null,
      submissionStatus: item.submissionStatus,
      evaluationStatus: item.evaluationStatus,
    });
    try {
      const res = await assessmentService.getById(item._id || item.id);
      const payload = res?.data || res;
      if (payload) setSelectedDetail(payload);
    } catch (err) {
      setDetailError(err.response?.data?.message || err.message || tx('Unable to load evaluation details.', 'تعذر تحميل تفاصيل التقييم.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownloadSubmission = async (submissionId, originalName) => {
    if (!submissionId) return;
    setDownloadingFile(true);
    try {
      const res = await api.get(`/assessments/submissions/${submissionId}/file`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = originalName || 'submission';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setDetailError(err.response?.data?.message || tx('Unable to download submission file.', 'تعذر تحميل ملف التسليم.'));
    } finally {
      setDownloadingFile(false);
    }
  };

  const handleSubmitCourseSurvey = async (e) => {
    e.preventDefault();
    if (!activeSurvey) return;
    setSurveySubmitting(true);
    setSurveyError('');
    try {
      const res = await evaluationService.submitEvaluation({
        courseId: activeSurvey.courseId,
        ratings: courseRatings,
        comments: courseComments,
      });
      setSurveySuccess(
        res?.message ||
          tx(
            'Course & Instructor feedback recorded. Complete the Egyptian Space Agency experience survey to unlock your certificate.',
            'تم تسجيل تقييم المقرر والمدرب. استكمل استبيان تجربة وكالة الفضاء المصرية لإتاحة شهادتك.'
          )
      );
      loadData();
    } catch (err) {
      setSurveyError(err.response?.data?.message || err.message || tx('Failed to submit course feedback.', 'تعذر إرسال تقييم المقرر.'));
    } finally {
      setSurveySubmitting(false);
    }
  };

  const handleSubmitAgencySurvey = async (e) => {
    e.preventDefault();
    if (!activeSurvey) return;
    setSurveySubmitting(true);
    setSurveyError('');
    try {
      const res = await evaluationService.submitAgencyEvaluation({
        courseId: activeSurvey.courseId,
        ratings: agencyRatings,
        comments: agencyComments,
        recommendAgency,
      });
      setSurveySuccess(
        res?.message ||
          tx(
            'Egyptian Space Agency experience feedback recorded. All institutional evaluation requirements for this program are complete.',
            'تم تسجيل تقييم تجربة وكالة الفضاء المصرية. اكتملت جميع متطلبات التقييم لهذا البرنامج.'
          )
      );
      loadData();
    } catch (err) {
      setSurveyError(err.response?.data?.message || err.message || tx('Failed to submit agency feedback.', 'تعذر إرسال تقييم الوكالة.'));
    } finally {
      setSurveySubmitting(false);
    }
  };

  const renderStarInput = (val, onChange) => (
    <div className={styles.starRatingGroup}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={isReviewing}
          className={`${styles.starBtn} ${star <= val ? styles.starFilled : ''}`}
          onClick={() => onChange(star)}
          aria-label={tx(`Rate ${star} stars`, `تقييم ${star} من 5 نجوم`)}
        >
          <i className={`fa-star ${star <= val ? 'fa-solid' : 'fa-regular'}`} aria-hidden="true" />
        </button>
      ))}
      <span className={styles.ratingValueBadge}>{val} / 5</span>
    </div>
  );

  if (loading) return <LoadingState label={tx('Loading your evaluations…', 'جارٍ تحميل التقييمات…')} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className={`container-fluid px-0 ${styles.page}`}>
      {/* 1. Page Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{tx('My Evaluation', 'تقييمي الأكاديمي')}</h1>
          <p className={styles.subtitle}>
            {tx('Track your academic performance, assessment results, and instructor feedback.', 'تابع أداءك الأكاديمي ونتائج التقييمات وملاحظات المدربين.')}
          </p>
        </div>

        <div className={styles.viewSwitch} role="tablist" aria-label={tx('Evaluation sections', 'أقسام التقييم')}>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'evaluations'}
            className={`${styles.viewBtn} ${activeView === 'evaluations' ? styles.viewBtnActive : ''}`}
            onClick={() => {
              setActiveView('evaluations');
              if (searchParams.has('view')) setSearchParams({});
            }}
          >
            <i className="fa-solid fa-star-half-stroke" aria-hidden="true" />
            <span>{tx('Academic Evaluations', 'التقييمات الأكاديمية')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'surveys'}
            className={`${styles.viewBtn} ${activeView === 'surveys' ? styles.viewBtnActive : ''}`}
            onClick={() => setActiveView('surveys')}
          >
            <i className="fa-solid fa-clipboard-check" aria-hidden="true" />
            <span>{tx('Course & Agency Surveys', 'استبيانات المقرر والوكالة')}</span>
            {pendingSurveyCount > 0 && (
              <span className={styles.surveyBadge}>{pendingSurveyCount}</span>
            )}
          </button>
        </div>
      </header>

      {activeView === 'evaluations' ? (
        <>
          {/* 2. Academic Performance Overview (3 Compact Summary Cards) */}
          <section className={styles.overviewGrid} aria-label={tx('Academic performance overview', 'ملخص الأداء الأكاديمي')}>
            <div className={`${styles.summaryCard} ${styles.summaryCardPrimary}`}>
              <div className={styles.cardHeader}>
                <span className={styles.cardLabel}>{tx('Overall Performance', 'الأداء العام')}</span>
                <i className={`fa-solid fa-chart-simple ${styles.cardIcon}`} aria-hidden="true" />
              </div>
              <div className={styles.primaryScoreRow}>
                <span className={styles.primaryScoreValue}>
                  {overview.averagePercentage != null ? `${overview.averagePercentage}%` : '—'}
                </span>
                <span className={styles.cardFoot}>
                  {overview.evaluatedCount > 0
                    ? tx(`${overview.evaluatedCount} graded`, `${overview.evaluatedCount} تم تقييمه`)
                    : tx('No graded items yet', 'لا توجد تقييمات معتمدة بعد')}
                </span>
              </div>
              <div className={styles.progressTrack} aria-hidden="true">
                <div
                  className={styles.progressFill}
                  style={{
                    width: `${
                      overview.averagePercentage != null
                        ? Math.max(0, Math.min(100, overview.averagePercentage))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className={styles.summaryCard}>
              <div className={styles.cardHeader}>
                <span className={styles.cardLabel}>{tx('Evaluated Assignments', 'التكليفات المقيّمة')}</span>
                <i className={`fa-solid fa-circle-check ${styles.cardIcon}`} aria-hidden="true" />
              </div>
              <div className={styles.statValue}>{overview.evaluatedCount}</div>
              <div className={styles.cardFoot}>
                {overview.totalCount > 0
                  ? tx(`Out of ${overview.totalCount} total assignments`, `من أصل ${overview.totalCount} تكليفاً`)
                  : tx('Results published by instructors', 'النتائج المعتمدة من المدربين')}
              </div>
            </div>

            <div className={styles.summaryCard}>
              <div className={styles.cardHeader}>
                <span className={styles.cardLabel}>{tx('Pending Evaluations', 'قيد التقييم')}</span>
                <i className={`fa-solid fa-hourglass-half ${styles.cardIcon}`} aria-hidden="true" />
              </div>
              <div className={styles.statValue}>{overview.pendingCount}</div>
              <div className={styles.cardFoot}>{tx('Submitted and awaiting grading', 'تم تسليمها وبانتظار التقييم')}</div>
            </div>
          </section>

          {/* 3 & 5. Compact Search/Filter Bar + Evaluation List */}
          <section className={styles.listPanel} aria-label={tx('Assignments and assessments evaluations', 'قائمة تقييمات التكليفات والاختبارات')}>
            <div className={styles.filterBar}>
              <div className={styles.filterControls}>
                <div className={styles.searchWrap}>
                  <i className={`fa-solid fa-magnifying-glass ${styles.searchIcon}`} aria-hidden="true" />
                  <input
                    type="search"
                    className={`form-control form-control-sm ${styles.searchInput}`}
                    placeholder={tx('Search by assignment name…', 'ابحث باسم التكليف أو الاختبار…')}
                    aria-label={tx('Search by assignment name', 'ابحث باسم التكليف')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <select
                  className={`form-select form-select-sm ${styles.filterSelect}`}
                  aria-label={tx('Filter by course', 'تصفية حسب البرنامج')}
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                >
                  <option value="ALL">{tx('All Courses', 'جميع البرامج')}</option>
                  {courseOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>

                <select
                  className={`form-select form-select-sm ${styles.filterSelect}`}
                  aria-label={tx('Filter by status', 'تصفية حسب الحالة')}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">{tx('All Statuses', 'جميع الحالات')}</option>
                  <option value="Evaluated">{tx('Evaluated', 'تم التقييم')}</option>
                  <option value="Pending">{tx('Pending', 'قيد الانتظار')}</option>
                </select>

                {hasFilters && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => {
                      setSearchQuery('');
                      setCourseFilter('ALL');
                      setStatusFilter('ALL');
                    }}
                  >
                    {tx('Clear', 'مسح')}
                  </button>
                )}
              </div>

              <span className={styles.resultsCount}>
                {tx(`${filteredList.length} of ${assessments.length}`, `${filteredList.length} من أصل ${assessments.length}`)}
              </span>
            </div>

            {assessments.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon="fa-clipboard-list"
                  title={tx('No evaluations yet', 'لا توجد تقييمات بعد')}
                  message={tx('Your assignments, assessment grades, and instructor feedback will appear here once assigned to your cohort.', 'ستظهر هنا تكليفاتك ودرجات التقييم وملاحظات المدرب بمجرد إضافتها لدفعتك.')}
                  actionLabel={tx('View Assessments', 'عرض التكليفات')}
                  actionLink="/student/assessments"
                />
              </div>
            ) : filteredList.length === 0 ? (
              <div className="p-5 text-center">
                <p className="text-muted small mb-2">{tx('No evaluations match your search or filter criteria.', 'لا توجد تقييمات تطابق معايير البحث أو التصفية.')}</p>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => {
                    setSearchQuery('');
                    setCourseFilter('ALL');
                    setStatusFilter('ALL');
                  }}
                >
                  {tx('Reset Filters', 'إعادة ضبط الفلاتر')}
                </button>
              </div>
            ) : (
              <>
                <div className={styles.listHeader} aria-hidden="true">
                  <span>{tx('Assignment / Assessment', 'التكليف / التقييم')}</span>
                  <span>{tx('Course', 'البرنامج')}</span>
                  <span>{tx('Submission Date', 'تاريخ التسليم')}</span>
                  <span>{tx('Grade / Score', 'الدرجة / التقدير')}</span>
                  <span>{tx('Status', 'الحالة')}</span>
                  <span className="text-end">{tx('Action', 'الإجراء')}</span>
                </div>

                <ul className={styles.evalList}>
                  {filteredList.map((item) => {
                    const kind = getEvalStatusKind(item);
                    const isEvaluated = kind === 'Evaluated';
                    const isPending = kind === 'Pending';
                    const kindLabel = isEvaluated
                      ? tx('Evaluated', 'تم التقييم')
                      : isPending
                      ? tx('Pending', 'قيد الانتظار')
                      : tx('Not Submitted', 'لم يتم التسليم');

                    return (
                      <li key={item._id || item.id} className={styles.evalRow}>
                        <div>
                          <div className={styles.itemName}>{item.title}</div>
                          <div className={styles.itemType}>
                            {item.type || tx('Assessment', 'تقييم')}
                            {item.cohortName ? ` · ${item.cohortName}` : ''}
                          </div>
                        </div>

                        <div className={styles.colCourse}>
                          <div className={styles.courseText}>{item.courseTitle || '—'}</div>
                          {item.courseCode && <div className={styles.itemType}>{item.courseCode}</div>}
                        </div>

                        <div className={`${styles.colDate} ${styles.dateText}`}>
                          {item.isSubmitted && item.submittedAt
                            ? fmtDate(item.submittedAt)
                            : tx('Not submitted', 'لم يتم التسليم')}
                        </div>

                        <div>
                          {isEvaluated && item.score != null ? (
                            <div>
                              <span className={styles.scoreMain}>
                                {item.score} / {item.maxScore || 100}
                              </span>
                              {item.percentage != null && (
                                <span className={styles.scoreSub}> ({item.percentage}%)</span>
                              )}
                            </div>
                          ) : (
                            <span className={styles.dateText}>— / {item.maxScore || 100}</span>
                          )}
                        </div>

                        <div>
                          <span
                            className={`${styles.statusPill} ${
                              isEvaluated
                                ? styles.statusEvaluated
                                : isPending
                                ? styles.statusPending
                                : styles.statusNotSubmitted
                            }`}
                          >
                            <i
                              className={`fa-solid ${
                                isEvaluated
                                  ? 'fa-circle-check'
                                  : isPending
                                  ? 'fa-clock'
                                  : 'fa-circle-minus'
                              }`}
                              aria-hidden="true"
                            />
                            {kindLabel}
                          </span>
                        </div>

                        <div className="text-md-end">
                          <button
                            type="button"
                            className={`btn btn-sm btn-outline-primary ${styles.detailBtn}`}
                            onClick={() => openDetails(item)}
                          >
                            {tx('View Details', 'عرض التفاصيل')}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </>
      ) : (
        /* PRESERVED COURSE & AGENCY SURVEYS SECTION */
        <section aria-label={tx('Course and Egyptian Space Agency Surveys', 'استبيانات المقررات ووكالة الفضاء المصرية')}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h2 className="h6 fw-bold mb-0 text-dark">{tx('Course & Egyptian Space Agency Surveys', 'استبيانات المقرر ووكالة الفضاء المصرية')}</h2>
              <p className="text-muted small mb-0">
                {tx('Complete both anonymous feedback surveys per course to unlock your official Academy certificate.', 'استكمل كلا استبياني التقييم السري لكل برنامج لإتاحة شهادتك الرسمية من الأكاديمية.')}
              </p>
            </div>
            <Link to="/student/certificate" className="btn btn-sm btn-outline-primary">
              <i className="fa-solid fa-award me-1" aria-hidden="true" />
              {tx('Certificate Status', 'حالة الشهادة')}
            </Link>
          </div>

          {surveys.length === 0 ? (
            <EmptyState
              icon="fa-clipboard-check"
              title={tx('No courses available for survey', 'لا توجد برامج متاحة للاستبيان')}
              message={tx('Surveys open automatically once you have a confirmed course enrollment.', 'تُفتح الاستبيانات تلقائياً فور تأكيد التحاقك بأحد البرامج.')}
              actionLabel={tx('Explore Programs', 'استكشاف البرامج')}
              actionLink="/student/programs"
            />
          ) : (
            <div className={styles.surveyGrid}>
              {surveys.map((item) => {
                const isAllDone = item.isCourseCompleted && item.isAgencyCompleted;
                const isLocked = item.isLocked;
                return (
                  <div key={item.enrollmentId} className={styles.surveyCard}>
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-bold text-dark">{item.courseTitle}</div>
                        <div className="small text-muted">
                          {[item.courseCode, item.cohortName, item.instructor].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      {isLocked ? (
                        <span className="badge bg-secondary-subtle text-secondary">{tx('Enrollment Pending', 'التسجيل معلق')}</span>
                      ) : isAllDone ? (
                        <Link
                          to="/student/certificate"
                          className={`${styles.statusPill} ${styles.statusEvaluated} text-decoration-none`}
                        >
                          {tx('Certificate Unlocked', 'الشهادة متاحة')}
                        </Link>
                      ) : (
                        <span className={`${styles.statusPill} ${styles.statusPending}`}>{tx('Required', 'مطلوب')}</span>
                      )}
                    </div>

                    <div className="d-flex flex-column gap-2">
                      <div className={`${styles.surveyStepRow} ${item.isCourseCompleted ? styles.surveyStepDone : ''}`}>
                        <div>
                          <div className="fw-semibold small text-dark">{tx('1. Course & Instructor Feedback', '1. تقييم المقرر والمدرب')}</div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {tx('Curriculum depth, clarity & labs', 'عمق المحتوى، وضوح الشرح، والتطبيقات المعملية')}
                          </div>
                        </div>
                        {isLocked ? (
                          <span className="badge bg-secondary-subtle text-secondary">{tx('Unavailable', 'غير متاح')}</span>
                        ) : item.isCourseCompleted ? (
                          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openCourseForm(item, true)}>
                            {tx('View Response', 'عرض الإجابة')}
                          </button>
                        ) : (
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => openCourseForm(item, false)}>
                            {tx('Evaluate', 'تقييم')}
                          </button>
                        )}
                      </div>

                      <div className={`${styles.surveyStepRow} ${item.isAgencyCompleted ? styles.surveyStepDone : ''}`}>
                        <div>
                          <div className="fw-semibold small text-dark">{tx('2. Egyptian Space Agency Experience', '2. تجربة وكالة الفضاء المصرية')}</div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {tx('Facilities, environment & platform', 'المرافق، بيئة التدريب، والمنصة الرقمية')}
                          </div>
                        </div>
                        {isLocked ? (
                          <span className="badge bg-secondary-subtle text-secondary">{tx('Unavailable', 'غير متاح')}</span>
                        ) : item.isAgencyCompleted ? (
                          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openAgencyForm(item, true)}>
                            {tx('View Response', 'عرض الإجابة')}
                          </button>
                        ) : (
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => openAgencyForm(item, false)}>
                            {tx('Evaluate', 'تقييم')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 4. EVALUATION DETAILS MODAL */}
      {selectedDetail && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          aria-labelledby="eval-detail-heading"
          style={{ backgroundColor: 'rgba(15, 36, 48, 0.5)', zIndex: 1060 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedDetail(null);
              setDetailError('');
            }
          }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content border-0 shadow-lg overflow-hidden" style={{ borderRadius: 12 }}>
              <div className={styles.detailHeader}>
                <div>
                  <div className={styles.detailEyebrow}>
                    {selectedDetail.assessment?.course?.title ||
                      selectedDetail.assessment?.courseTitle ||
                      tx('Course', 'البرنامج')}
                    {selectedDetail.assessment?.type ? ` · ${selectedDetail.assessment.type}` : ''}
                  </div>
                  <h2 id="eval-detail-heading" className="h5 fw-bold text-dark mb-0 mt-1">
                    {selectedDetail.assessment?.title}
                  </h2>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  aria-label={tx('Close evaluation details', 'إغلاق تفاصيل التقييم')}
                  onClick={() => {
                    setSelectedDetail(null);
                    setDetailError('');
                  }}
                />
              </div>

              <div className="modal-body p-4 bg-white">
                {detailLoading ? (
                  <div className="text-center py-4 text-muted small">
                    <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                    {tx('Loading evaluation details…', 'جارٍ تحميل تفاصيل التقييم…')}
                  </div>
                ) : (
                  <>
                    {detailError && <div className="alert alert-danger small py-2 mb-3">{detailError}</div>}

                    {/* Earned Grade, Max Score & Evaluation Date */}
                    {selectedDetail.result ? (
                      <div className={styles.scoreSummaryBar}>
                        <div>
                          <div className={styles.metaLabel}>{tx('Earned Grade', 'الدرجة المكتسبة')}</div>
                          <div className="d-flex align-items-baseline gap-2 mt-1">
                            <span className={styles.scoreBig}>
                              {selectedDetail.result.score}
                              <span className="fs-6 fw-normal text-muted ms-1">
                                / {selectedDetail.result.maxScore || selectedDetail.assessment?.maxScore || 100}
                              </span>
                            </span>
                            {selectedDetail.result.percentage != null && (
                              <span className="small fw-semibold text-muted">
                                ({selectedDetail.result.percentage}%)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-sm-end">
                          <div className="d-flex align-items-center justify-content-sm-end gap-2 mb-1">
                            <span className={`${styles.statusPill} ${styles.statusEvaluated}`}>
                              {tx('Evaluated', 'تم التقييم')}
                            </span>
                            {selectedDetail.result.resultLabel && (
                              <span className="badge bg-light text-dark border">
                                {selectedDetail.result.resultLabel}
                              </span>
                            )}
                          </div>
                          <div className="small text-muted">
                            {tx('Evaluated on', 'تاريخ التقييم:')} <strong>{fmtDateTime(selectedDetail.result.evaluatedAt)}</strong>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="alert alert-light border small d-flex align-items-center gap-2 mb-3">
                        <i className="fa-regular fa-clock text-muted" aria-hidden="true" />
                        <span>
                          {selectedDetail.submission
                            ? tx('Your submission has been received and is awaiting instructor evaluation.', 'تم استلام تسليمك وهو قيد المراجعة والتقييم من قِبل المدرب.')
                            : tx('You have not submitted this assignment yet.', 'لم تقم بتسليم هذا التكليف بعد.')}
                        </span>
                      </div>
                    )}

                    {/* Visually Distinct Instructor Feedback & Revision Instructions */}
                    {selectedDetail.result && (
                      <div className={styles.feedbackBox}>
                        <div className={styles.feedbackTitle}>
                          <i className="fa-solid fa-comment-dots" aria-hidden="true" />
                          <span>
                            {tx('Instructor Feedback', 'ملاحظات المدرب')}
                            {selectedDetail.result.instructorName
                              ? ` · ${selectedDetail.result.instructorName}`
                              : ''}
                          </span>
                        </div>
                        <p className={styles.feedbackBody}>
                          {selectedDetail.result.feedback || tx('No written remarks were provided.', 'لم يتم إضافة ملاحظات كتابية.')}
                        </p>

                        {(selectedDetail.result.strengths || selectedDetail.result.improvementAreas) && (
                          <div className="mt-3 pt-3 border-top border-info-subtle d-flex flex-column gap-2">
                            {selectedDetail.result.strengths && (
                              <div>
                                <div className="small fw-bold text-dark">{tx('Strengths', 'نقاط القوة')}</div>
                                <div className="small text-muted" style={{ whiteSpace: 'pre-wrap' }}>
                                  {selectedDetail.result.strengths}
                                </div>
                              </div>
                            )}
                            {selectedDetail.result.improvementAreas && (
                              <div>
                                <div className="small fw-bold text-dark">
                                  {tx('Revision / Improvement Instructions', 'توجيهات المراجعة والتحسين')}
                                </div>
                                <div className="small text-muted" style={{ whiteSpace: 'pre-wrap' }}>
                                  {selectedDetail.result.improvementAreas}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Submission Information */}
                    <div className={`${styles.infoBox} mb-3`}>
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <span className={styles.infoBoxTitle} style={{ marginBottom: 0 }}>
                          {tx('Submission Information', 'معلومات التسليم')}
                        </span>
                        <div className="d-flex align-items-center gap-2">
                          {selectedDetail.submission?.version > 1 && (
                            <span className="badge bg-light text-dark border">
                              {tx('Revision', 'نسخة')} #{selectedDetail.submission.version}
                            </span>
                          )}
                          {selectedDetail.submission?.status === 'Resubmitted' && (
                            <span className="badge bg-info-subtle text-dark">{tx('Resubmitted', 'أُعيد التسليم')}</span>
                          )}
                          {selectedDetail.assessment?.allowResubmission && (
                            <span className="badge bg-light text-secondary border">{tx('Resubmission Allowed', 'مسموح بإعادة التسليم')}</span>
                          )}
                        </div>
                      </div>

                      {selectedDetail.submission ? (
                        <div className="d-flex flex-column gap-2">
                          <div className="small text-muted">
                            {tx('Submitted on', 'تاريخ التسليم:')}{' '}
                            <strong className="text-dark">{fmtDateTime(selectedDetail.submission.submittedAt)}</strong>
                            {selectedDetail.submission.isLate && (
                              <span className="badge bg-danger-subtle text-danger ms-2">{tx('Late', 'متأخر')}</span>
                            )}
                          </div>

                          {selectedDetail.submission.textAnswer && (
                            <div className="p-2 px-3 bg-light rounded border small text-dark" style={{ whiteSpace: 'pre-wrap' }}>
                              {selectedDetail.submission.textAnswer}
                            </div>
                          )}

                          {selectedDetail.submission.file?.originalName && (
                            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 px-3 bg-light rounded border">
                              <span className="small fw-semibold text-dark text-truncate">
                                <i className="fa-solid fa-file-lines text-primary me-2" aria-hidden="true" />
                                {selectedDetail.submission.file.originalName}
                              </span>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                disabled={downloadingFile}
                                onClick={() =>
                                  handleDownloadSubmission(
                                    selectedDetail.submission._id,
                                    selectedDetail.submission.file.originalName
                                  )
                                }
                              >
                                <i className="fa-solid fa-download me-1" aria-hidden="true" />
                                {downloadingFile ? tx('Downloading…', 'جارٍ التحميل…') : tx('Download', 'تحميل')}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 small text-muted">
                          <span>{tx('No submission recorded yet.', 'لم يتم تسجيل أي تسليم بعد.')}</span>
                          <Link to="/student/assessments" className="btn btn-sm btn-outline-primary">
                            {tx('Go to Assessments', 'الانتقال إلى التكليفات')}
                          </Link>
                        </div>
                      )}
                    </div>

                    {/* Assignment Metadata */}
                    <div className={styles.infoBox}>
                      <div className={styles.infoBoxTitle}>{tx('Assignment Details', 'تفاصيل التكليف')}</div>
                      <div className={styles.metaGrid}>
                        <div>
                          <div className={styles.metaLabel}>{tx('Course', 'البرنامج')}</div>
                          <div className={styles.metaValue}>
                            {selectedDetail.assessment?.course?.title ||
                              selectedDetail.assessment?.courseTitle ||
                              '—'}
                          </div>
                        </div>
                        <div>
                          <div className={styles.metaLabel}>{tx('Instructor', 'المدرب')}</div>
                          <div className={styles.metaValue}>
                            {selectedDetail.result?.instructorName ||
                              selectedDetail.assessment?.instructorName ||
                              tx('EGSA Faculty', 'هيئة تدريس الوكالة')}
                          </div>
                        </div>
                        <div>
                          <div className={styles.metaLabel}>{tx('Due Date', 'الموعد النهائي')}</div>
                          <div className={styles.metaValue}>{fmtDateTime(selectedDetail.assessment?.dueDate)}</div>
                        </div>
                        <div>
                          <div className={styles.metaLabel}>{tx('Maximum Score', 'الدرجة العظمى')}</div>
                          <div className={styles.metaValue}>
                            {selectedDetail.result?.maxScore || selectedDetail.assessment?.maxScore || 100}
                          </div>
                        </div>
                      </div>
                      {selectedDetail.assessment?.description && (
                        <p className="small text-muted mt-3 pt-2 border-top mb-0" style={{ whiteSpace: 'pre-wrap' }}>
                          {selectedDetail.assessment.description}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="modal-footer bg-light py-2 px-4">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    setSelectedDetail(null);
                    setDetailError('');
                  }}
                >
                  {tx('Close', 'إغلاق')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRESERVED COURSE / AGENCY SURVEY MODAL */}
      {activeSurvey && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 36, 48, 0.5)', zIndex: 1060 }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content shadow border-0 overflow-hidden" style={{ borderRadius: 12 }}>
              <div className="modal-header bg-dark text-white border-0 px-4 py-3">
                <div>
                  <div className="small opacity-75 text-uppercase" style={{ fontSize: '0.72rem' }}>
                    {evalType === 'course' ? tx('Institutional Survey Part A', 'الاستبيان المؤسسي - الجزء أ') : tx('Institutional Survey Part B', 'الاستبيان المؤسسي - الجزء ب')}
                  </div>
                  <h5 className="modal-title fw-bold mb-0">
                    {evalType === 'course'
                      ? (isReviewing ? tx('Submitted Course & Instructor Evaluation', 'تقييم المقرر والمدرب المُرسل') : tx('Course & Instructor Evaluation', 'تقييم المقرر والمدرب'))
                      : (isReviewing ? tx('Submitted Egyptian Space Agency Experience', 'تقييم تجربة وكالة الفضاء المصرية المُرسل') : tx('Egyptian Space Agency Experience Survey', 'استبيان تجربة وكالة الفضاء المصرية'))}
                  </h5>
                  <div className="small opacity-75 mt-1">{activeSurvey.courseTitle}</div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label={tx('Close', 'إغلاق')}
                  onClick={() => {
                    setActiveSurvey(null);
                    setSurveySuccess('');
                    setSurveyError('');
                  }}
                />
              </div>

              <div className="modal-body p-4 bg-white">
                {surveyError && <div className="alert alert-danger small py-2 mb-3">{surveyError}</div>}

                {surveySuccess ? (
                  <div className="text-center py-4">
                    <i className="fa-solid fa-circle-check fa-3x text-success mb-3" aria-hidden="true" />
                    <h5 className="fw-bold text-dark mb-2">{tx('Feedback Recorded Successfully', 'تم تسجيل التقييم بنجاح')}</h5>
                    <p className="text-muted small mx-auto mb-4" style={{ maxWidth: 480 }}>
                      {surveySuccess}
                    </p>
                    <div className="d-flex justify-content-center gap-2">
                      <Link to="/student/certificate" className="btn btn-sm btn-primary">
                        {tx('Check Certificate Status', 'التحقق من حالة الشهادة')}
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => {
                          setActiveSurvey(null);
                          setSurveySuccess('');
                        }}
                      >
                        {tx('Close', 'إغلاق')}
                      </button>
                    </div>
                  </div>
                ) : evalType === 'course' ? (
                  <form onSubmit={handleSubmitCourseSurvey}>
                    {[
                      ['content', tx('1. Curriculum Depth & Syllabus Quality', '1. عمق المنهج وجودة المحتوى التدريبي')],
                      ['instructor', tx('2. Teaching Clarity & Mentorship', '2. وضوح الشرح والإشراف العلمي')],
                      ['labs', tx('3. Practical Labs & Tools', '3. المعامل العملية والأدوات التطبيقية')],
                      ['organization', tx('4. Scheduling & Operational Support', '4. التنظيم والجدولة والدعم التشغيلي')],
                      ['overall', tx('5. Overall Course Experience', '5. التقييم العام للبرنامج التدريبي')],
                    ].map(([key, label]) => (
                      <div key={key} className="mb-3 pb-3 border-bottom">
                        <label className="fw-semibold text-dark small d-block mb-2">{label}</label>
                        {renderStarInput(courseRatings[key] || 5, (star) =>
                          setCourseRatings((r) => ({ ...r, [key]: star }))
                        )}
                      </div>
                    ))}

                    <div className="mb-3">
                      <label className="fw-semibold text-dark small mb-1">{tx('Most Valuable Aspect (Optional)', 'أبرز الجوانب المفيدة (اختياري)')}</label>
                      {isReviewing ? (
                        <p className="p-2 px-3 bg-light rounded border small mb-0">
                          {courseComments.highlights || tx('No highlights entered.', 'لم تُضف ملاحظات.')}
                        </p>
                      ) : (
                        <textarea
                          className="form-control form-control-sm"
                          rows="2"
                          value={courseComments.highlights}
                          onChange={(e) => setCourseComments((c) => ({ ...c, highlights: e.target.value }))}
                        />
                      )}
                    </div>

                    <div className="mb-3">
                      <label className="fw-semibold text-dark small mb-1">{tx('Recommendations (Optional)', 'مقترحات التحسين (اختياري)')}</label>
                      {isReviewing ? (
                        <p className="p-2 px-3 bg-light rounded border small mb-0">
                          {courseComments.improvements || tx('No recommendations entered.', 'لم تُضف مقترحات.')}
                        </p>
                      ) : (
                        <textarea
                          className="form-control form-control-sm"
                          rows="2"
                          value={courseComments.improvements}
                          onChange={(e) => setCourseComments((c) => ({ ...c, improvements: e.target.value }))}
                        />
                      )}
                    </div>

                    {!isReviewing && (
                      <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setActiveSurvey(null)}>
                          {tx('Cancel', 'إلغاء')}
                        </button>
                        <button type="submit" className="btn btn-sm btn-primary" disabled={surveySubmitting}>
                          {surveySubmitting ? tx('Submitting…', 'جارٍ الإرسال…') : tx('Submit Course Feedback', 'إرسال تقييم المقرر')}
                        </button>
                      </div>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleSubmitAgencySurvey}>
                    {[
                      ['trainingEnvironment', tx('1. EGSA Training Environment & Atmosphere', '1. بيئة التدريب في وكالة الفضاء المصرية')],
                      ['facilitiesAndLabs', tx('2. Cleanrooms, Laboratories & Infrastructure', '2. الغرف النظيفة والمعامل والبنية التحتية')],
                      ['organizationAndStaff', tx('3. Academic Affairs & Administrative Staff', '3. شؤون المتدربين والفريق الإداري')],
                      ['platformExperience', tx('4. Digital Platform Experience', '4. تجربة استخدام المنصة الرقمية')],
                      ['overallSatisfaction', tx('5. Overall Agency Program Satisfaction', '5. الرضا العام عن برامج الوكالة')],
                    ].map(([key, label]) => (
                      <div key={key} className="mb-3 pb-3 border-bottom">
                        <label className="fw-semibold text-dark small d-block mb-2">{label}</label>
                        {renderStarInput(agencyRatings[key] || 5, (star) =>
                          setAgencyRatings((r) => ({ ...r, [key]: star }))
                        )}
                      </div>
                    ))}

                    <div className="mb-3">
                      <label className="fw-semibold text-dark small d-block mb-1">
                        {tx('Would you recommend EGSA Space Academy programs?', 'هل توصي بالالتحاق ببرامج أكاديمية الفضاء المصرية؟')}
                      </label>
                      <div className="d-flex gap-3">
                        <label className="form-check small">
                          <input
                            className="form-check-input"
                            type="radio"
                            name="recAgency"
                            disabled={isReviewing}
                            checked={recommendAgency === true}
                            onChange={() => setRecommendAgency(true)}
                          />
                          {tx('Yes', 'نعم')}
                        </label>
                        <label className="form-check small">
                          <input
                            className="form-check-input"
                            type="radio"
                            name="recAgency"
                            disabled={isReviewing}
                            checked={recommendAgency === false}
                            onChange={() => setRecommendAgency(false)}
                          />
                          {tx('No', 'لا')}
                        </label>
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="fw-semibold text-dark small mb-1">{tx('Additional Comments (Optional)', 'ملاحظات إضافية (اختياري)')}</label>
                      {isReviewing ? (
                        <p className="p-2 px-3 bg-light rounded border small mb-0">
                          {agencyComments || tx('No comments entered.', 'لم تُضف ملاحظات.')}
                        </p>
                      ) : (
                        <textarea
                          className="form-control form-control-sm"
                          rows="2"
                          value={agencyComments}
                          onChange={(e) => setAgencyComments(e.target.value)}
                        />
                      )}
                    </div>

                    {!isReviewing && (
                      <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setActiveSurvey(null)}>
                          {tx('Cancel', 'إلغاء')}
                        </button>
                        <button type="submit" className="btn btn-sm btn-primary" disabled={surveySubmitting}>
                          {surveySubmitting ? tx('Submitting…', 'جارٍ الإرسال…') : tx('Submit Agency Feedback', 'إرسال تقييم الوكالة')}
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </div>

              {isReviewing && (
                <div className="modal-footer bg-light py-2 px-4">
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => setActiveSurvey(null)}>
                    {tx('Close', 'إغلاق')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
