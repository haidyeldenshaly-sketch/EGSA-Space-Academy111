import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function TrainingResources({ course }) {
  const { tx, isAr } = useI18n();
  if (!course) return null;

  const trainingMaterials = course.courseMaterials?.trainingMaterials || [];
  const digitalResources = course.courseMaterials?.digitalResources || [];
  const softwareTools = course.handsOnTools?.softwareTools || [];

  const hasAnyResources = trainingMaterials.length > 0 || digitalResources.length > 0 || softwareTools.length > 0;

  return (
    <div className="egsa-card p-4 mb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
          <i className="fa-solid fa-photo-film text-primary-egsa"></i>
          {tx('Authorized Training Materials & Tools', 'المواد التدريبية والأدوات المعتمدة')}
        </h6>
        <Link to="/student/learning-hub" className="small text-decoration-none">
          {tx('Full Media Library', 'مكتبة الوسائط الكاملة')} <i className={`fa-solid ${isAr ? 'fa-chevron-left' : 'fa-chevron-right'} small`}></i>
        </Link>
      </div>

      {hasAnyResources ? (
        <div className="d-flex flex-column gap-2 mb-3">
          {trainingMaterials.map((mat, idx) => (
            <div key={`tm-${idx}`} className="p-2 border rounded bg-white small d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-2 text-dark">
                <i className="fa-regular fa-file-pdf text-danger fs-6"></i>
                <span className="fw-medium">{mat}</span>
              </div>
              <span className="badge bg-light text-muted border">{tx('Authorized', 'معتمد')}</span>
            </div>
          ))}

          {digitalResources.map((res, idx) => (
            <div key={`dr-${idx}`} className="p-2 border rounded bg-white small d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-2 text-dark">
                <i className="fa-solid fa-file-code text-primary-egsa fs-6"></i>
                <span className="fw-medium">{res}</span>
              </div>
              <span className="badge bg-light text-muted border">{tx('Dataset / Code', 'بيانات / أكواد')}</span>
            </div>
          ))}

          {softwareTools.map((tool, idx) => (
            <div key={`st-${idx}`} className="p-2 border rounded bg-light-subtle small d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-2 text-dark">
                <i className="fa-solid fa-laptop-code text-secondary-egsa fs-6"></i>
                <span>{tool}</span>
              </div>
              <span className="badge bg-secondary-subtle text-secondary small">{tx('Lab Platform', 'منصة المعمل')}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted small mb-3">
          {tx(
            'Course slides, lecture recordings, and laboratory materials will be activated by the instructor during sessions.',
            'سيتم تفعيل شرائح الدورة وتسجيلات المحاضرات ومواد المعمل بواسطة المحاضر خلال الجلسات.'
          )}
        </p>
      )}

      <div className="d-grid">
        <Link to="/student/learning-hub" className="btn btn-outline-secondary btn-sm">
          <i className="fa-solid fa-folder-open me-1"></i> {tx('Access Media & Documents', 'الوصول إلى الوسائط والمستندات')}
        </Link>
      </div>
    </div>
  );
}
