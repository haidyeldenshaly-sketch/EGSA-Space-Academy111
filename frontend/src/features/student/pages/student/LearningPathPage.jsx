import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { learningPathService } from '../../services/studentService';
import { LoadingState, ErrorState, EmptyState, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function LearningPathPage() {
  const { tx } = useI18n();
  const [path, setPath] = useState(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    learningPathService
      .recommended()
      .then((res) => setPath(res.data))
      .catch((err) => setError(err.response?.data?.message || tx('Failed to load learning path.', 'تعذر تحميل المسار التعليمي.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <LoadingState label={tx('Loading your recommended Space Academy learning path…', 'جارٍ تحميل مسارك التعليمي المقترح…')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title={tx('Recommended Learning Path', 'المسار التعليمي المقترح')}
        subtitle={tx('Step-by-step curriculum designed to take you from foundational concepts to advanced space engineering.', 'خطة دراسية متدرجة تأخذك من المفاهيم الأساسية إلى هندسة الفضاء المتقدمة.')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('Learning Path', 'المسار التعليمي') },
        ]}
        actions={
          <Link to="/student/goal" className="btn btn-outline-primary btn-sm">
            <i className="fa-solid fa-bullseye me-1"></i> {tx('Change Goal', 'تغيير الهدف')}
          </Link>
        }
      />

      {!path ? (
        <EmptyState
          icon="fa-route"
          title={tx('No learning path mapped yet', 'لم يتم تحديد مسار تعليمي بعد')}
          message={tx('Select a learning goal to have our recommendation engine map out your complete progression roadmap.', 'اختر هدفاً تخصصياً ليقوم النظام بإعداد خارطة تقدمك الكاملة.')}
          actionLabel={tx('Choose Specialization Goal', 'اختر هدف التخصص')}
          actionLink="/student/goal"
        />
      ) : (
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="egsa-card p-4 mb-4">
              <span className="badge bg-primary-egsa mb-2">{tx('Track Pathway', 'مسار التخصص')}</span>
              <h4 className="fw-bold text-dark mb-1">{path.title}</h4>
              <p className="text-muted small mb-4">{path.description}</p>

              <h6 className="fw-bold text-secondary-egsa mb-3">{tx('Recommended Course Progression Sequence:', 'التسلسل المقترح للبرامج التدريبية:')}</h6>

              <div className="ps-2">
                {path.courses
                  ?.slice()
                  .sort((a, b) => a.order - b.order)
                  .map((item, idx) => {
                    const isFirst = idx === 0;
                    const course = item.course || {};
                    return (
                      <div key={course._id || idx}>
                        <div className="path-node mb-2 align-items-start">
                          <div className={`dot mt-1 ${isFirst ? 'current' : 'upcoming'}`}>
                            {isFirst ? <i className="fa-solid fa-play small"></i> : idx + 1}
                          </div>
                          <div className="flex-grow-1 p-3 border rounded bg-light-subtle">
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                              <h6 className="fw-bold text-dark mb-0">{course.title}</h6>
                              <span className="badge bg-secondary-egsa small">{course.level}</span>
                            </div>
                            <p className="text-muted small mb-2">{course.shortDescription || tx('Core specialization course.', 'برنامج تخصصي أساسي.')}</p>
                            <div className="d-flex gap-2">
                              <Link to={`/student/courses/${course._id}`} className="btn btn-outline-primary btn-sm">
                                {tx('View Course', 'عرض البرنامج')}
                              </Link>
                              {course.price != null && (
                                <Link to={`/student/courses/${course._id}/fit`} className="btn btn-primary btn-sm">
                                  {tx('Check Fit & Apply', 'فحص الملاءمة والتقديم')}
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                        {idx < path.courses.length - 1 && <div className="path-connector my-1"></div>}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="egsa-card p-4">
              <h6 className="fw-bold text-dark mb-2">{tx('About Learning Paths', 'عن المسارات التعليمية')}</h6>
              <p className="text-muted small mb-3">
                {tx('Learning paths ensure prerequisite compliance and avoid registration blocks for advanced level 3 and 4 courses.', 'تضمن المسارات التعليمية استيفاء المتطلبات المسبقة وتجنب قيود التسجيل في المستويات المتقدمة.')}
              </p>
              {path.recommendedStartingCourse && (
                <div className="p-3 bg-light rounded border mb-3">
                  <small className="text-muted d-block mb-1">{tx('Recommended Starting Step:', 'نقطة البداية الموصى بها:')}</small>
                  <strong className="text-dark d-block mb-2">{path.recommendedStartingCourse.title}</strong>
                  <Link
                    to={`/student/courses/${path.recommendedStartingCourse._id}`}
                    className="btn btn-primary btn-sm w-100"
                  >
                    {tx('Start Program', 'ابدأ البرنامج')}
                  </Link>
                </div>
              )}
              <Link to="/student/programs" className="btn btn-outline-secondary btn-sm w-100">
                {tx('Browse Complete Catalog', 'تصفح الدليل الكامل')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
