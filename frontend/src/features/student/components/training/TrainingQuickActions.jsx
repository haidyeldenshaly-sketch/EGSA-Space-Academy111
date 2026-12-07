import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function TrainingQuickActions({ enrollment, isCertified = false }) {
  const { tx, isAr } = useI18n();
  if (!enrollment) return null;

  const course = enrollment.course || {};
  const isCompleted = enrollment.status === 'Completed';

  return (
    <div className="egsa-card p-4 mb-4">
      <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
        <i className="fa-solid fa-compass text-primary-egsa"></i>
        {tx('Training Mission Actions', 'إجراءات المسار التدريبي')}
      </h6>

      <div className="row g-2">
        <div className="col-6 col-md-4">
          <Link
            to="/student/attendance"
            className="btn btn-light w-100 p-2 text-start border d-flex align-items-center gap-2 h-100 shadow-xs"
          >
            <i className="fa-solid fa-calendar-check text-primary-egsa fs-5"></i>
            <div>
              <div className="fw-semibold small text-dark">{tx('Attendance', 'الحضور')}</div>
              <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>{tx('Session Logs', 'سجل الجلسات')}</small>
            </div>
          </Link>
        </div>

        <div className="col-6 col-md-4">
          <Link
            to="/student/assessments"
            className="btn btn-light w-100 p-2 text-start border d-flex align-items-center gap-2 h-100 shadow-xs"
          >
            <i className="fa-solid fa-list-check text-secondary-egsa fs-5"></i>
            <div>
              <div className="fw-semibold small text-dark">{tx('Assessments', 'التقييمات')}</div>
              <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>{tx('Quizzes & Labs', 'الاختبارات والمعامل')}</small>
            </div>
          </Link>
        </div>

        <div className="col-6 col-md-4">
          <Link
            to="/student/learning-hub"
            className="btn btn-light w-100 p-2 text-start border d-flex align-items-center gap-2 h-100 shadow-xs"
          >
            <i className="fa-solid fa-photo-film text-primary-egsa fs-5"></i>
            <div>
              <div className="fw-semibold small text-dark">{tx('My Media', 'ملفاتي التعليمية')}</div>
              <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>{tx('Course Handouts', 'مواد الدورة')}</small>
            </div>
          </Link>
        </div>

        <div className="col-6 col-md-4">
          <Link
            to="/student/evaluation"
            className="btn btn-light w-100 p-2 text-start border d-flex align-items-center gap-2 h-100 shadow-xs"
          >
            <i className="fa-solid fa-star-half-stroke text-accent-egsa fs-5"></i>
            <div>
              <div className="fw-semibold small text-dark">{tx('Evaluation', 'التقييم')}</div>
              <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>{tx('Course Feedback', 'تقييم الدورة')}</small>
            </div>
          </Link>
        </div>

        <div className="col-6 col-md-4">
          <Link
            to="/student/progress"
            className="btn btn-light w-100 p-2 text-start border d-flex align-items-center gap-2 h-100 shadow-xs"
          >
            <i className="fa-solid fa-bars-progress text-success fs-5"></i>
            <div>
              <div className="fw-semibold small text-dark">{tx('My Progress', 'تقدمي')}</div>
              <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>{tx('Roadmap & Goals', 'الخريطة والأهداف')}</small>
            </div>
          </Link>
        </div>

        {course._id && (
          <div className="col-6 col-md-4">
            <Link
              to={`/student/courses/${course._id}`}
              className="btn btn-light w-100 p-2 text-start border d-flex align-items-center gap-2 h-100 shadow-xs"
            >
              <i className="fa-solid fa-circle-info text-primary-egsa fs-5"></i>
              <div>
                <div className="fw-semibold small text-dark">{tx('Course Specs', 'مواصفات الدورة')}</div>
                <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>{tx('Official Details', 'التفاصيل الرسمية')}</small>
              </div>
            </Link>
          </div>
        )}

        {/* Certificate link only if training is completed or certified */}
        {(isCompleted || isCertified) && (
          <div className="col-12 mt-2">
            <Link
              to="/student/certificates"
              className="btn btn-success-subtle text-success border border-success-subtle w-100 p-2 text-start d-flex align-items-center justify-content-between"
            >
              <div className="d-flex align-items-center gap-2">
                <i className="fa-solid fa-certificate fs-5"></i>
                <div>
                  <div className="fw-bold small">{tx('Official Certificate Available', 'الشهادة الرسمية متاحة')}</div>
                  <small style={{ fontSize: '0.7rem' }}>{tx('Download credentials and verification badge', 'تنزيل الشهادة وشارة التحقق')}</small>
                </div>
              </div>
              <i className={`fa-solid ${isAr ? 'fa-arrow-left' : 'fa-arrow-right'}`}></i>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
