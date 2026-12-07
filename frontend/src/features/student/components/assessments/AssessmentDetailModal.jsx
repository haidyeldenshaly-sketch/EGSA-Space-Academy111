import React from 'react';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

/**
 * AssessmentDetailModal
 * Institutional transcript modal presenting official evaluation scores,
 * qualitative faculty feedback, demonstrated strengths, and growth recommendations.
 */
export default function AssessmentDetailModal({ isOpen, onClose, assessment }) {
  const { tx, fmtDate, fmtNumber } = useI18n();
  if (!isOpen || !assessment) return null;

  const isEvaluated = assessment.rawStatus === 'Evaluated' || assessment.status === 'Completed' || assessment.status === 'Failed';
  const isPending = assessment.rawStatus === 'Pending Evaluation' || assessment.status === 'Submitted';
  const isPassed = assessment.resultLabel === 'Passed' || (assessment.score != null && assessment.score >= (assessment.passingScore || 70));

  return (
    <div
      className="modal fade show d-block"
      style={{ backgroundColor: 'rgba(5, 12, 28, 0.85)', backdropFilter: 'blur(8px)', zIndex: 1060 }}
      tabIndex="-1"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div
          className="modal-content border-0 shadow-lg text-dark overflow-hidden"
          style={{ borderRadius: '16px' }}
        >
          {/* Header */}
          <div className="modal-header bg-dark text-white px-4 py-3 d-flex align-items-center justify-content-between border-0">
            <div className="d-flex align-items-center gap-3">
              <div
                className="d-flex align-items-center justify-content-center rounded-3"
                style={{
                  width: '42px',
                  height: '42px',
                  backgroundColor: 'rgba(58, 105, 133, 0.25)',
                  color: '#52829F',
                  border: '1px solid rgba(82, 130, 159, 0.4)',
                }}
              >
                <i className="fa-solid fa-file-shield fa-lg"></i>
              </div>
              <div>
                <h5 className="modal-title fw-bold text-white mb-0 d-flex align-items-center gap-2">
                  {tx('Institutional Assessment Transcript', 'سجل التقييم الأكاديمي الرسمي')}
                  <span className="badge bg-secondary text-uppercase fs-8" style={{ letterSpacing: '0.5px' }}>
                    {assessment.type || tx('Evaluation', 'تقييم')}
                  </span>
                </h5>
                <p className="text-secondary mb-0 small" style={{ fontSize: '0.78rem' }}>
                  {assessment.courseTitle || tx('EGSA Space Academy Curriculum', 'منهج أكاديمية الفضاء المصرية')}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-outline-light rounded-circle d-flex align-items-center justify-content-center"
              style={{ width: '32px', height: '32px' }}
              onClick={onClose}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          {/* Body */}
          <div className="modal-body p-4 bg-light d-flex flex-column gap-3">
            
            {/* Assessment Title & Metadata Strip */}
            <div className="bg-white p-3 rounded-3 border shadow-sm">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <h5 className="fw-bold text-dark mb-1">{assessment.title}</h5>
                  <div className="text-muted small">
                    <i className="fa-solid fa-graduation-cap me-1 text-primary"></i>
                    {assessment.courseTitle}
                    {assessment.cohortName && <span className="ms-2 badge bg-light text-dark border">{assessment.cohortName}</span>}
                  </div>
                </div>

                <div>
                  {isEvaluated ? (
                    <span className={`badge ${isPassed ? 'bg-success' : 'bg-danger'} px-3 py-2 fs-7`}>
                      <i className={`fa-solid ${isPassed ? 'fa-circle-check' : 'fa-circle-xmark'} me-1`}></i>
                      {assessment.resultLabel === 'Passed'
                        ? tx('Passed', 'ناجح')
                        : assessment.resultLabel === 'Failed'
                        ? tx('Failed', 'راسب')
                        : assessment.resultLabel || (isPassed ? tx('Passed', 'ناجح') : tx('Failed', 'راسب'))}
                    </span>
                  ) : isPending ? (
                    <span className="badge bg-warning text-dark px-3 py-2 fs-7">
                      <i className="fa-solid fa-hourglass-half me-1"></i>
                      {tx('Pending Faculty Evaluation', 'بانتظار تقييم هيئة التدريس')}
                    </span>
                  ) : (
                    <span className="badge bg-secondary px-3 py-2 fs-7">
                      <i className="fa-solid fa-calendar-day me-1"></i>
                      {tx('Upcoming Milestone', 'مرحلة تقييم قادمة')}
                    </span>
                  )}
                </div>
              </div>

              {assessment.description && (
                <p className="text-secondary small mb-2">{assessment.description}</p>
              )}

              <div className="d-flex flex-wrap gap-3 pt-2 border-top text-muted small" style={{ fontSize: '0.75rem' }}>
                <span>
                  <i className="fa-solid fa-user-tie me-1 text-primary"></i>
                  {tx('Evaluator:', 'المقيّم:')} <strong>{assessment.instructorName || tx('EGSA Faculty Board', 'لجنة هيئة التدريس بالوكالة')}</strong>
                </span>
                {assessment.sessionTitle && (
                  <span>
                    <i className="fa-solid fa-flask me-1 text-secondary"></i>
                    {tx('Session:', 'الجلسة:')} {assessment.sessionTitle}
                  </span>
                )}
                <span>
                  <i className="fa-solid fa-weight-hanging me-1 text-warning"></i>
                  {tx('Weight:', 'الوزن النسبي:')} {assessment.weight}
                </span>
                <span>
                  <i className="fa-solid fa-bullseye me-1 text-danger"></i>
                  {tx('Passing Minimum:', 'الحد الأدنى للنجاح:')} {fmtNumber(assessment.passingScore || 70)}%
                </span>
              </div>
            </div>

            {/* EVALUATED STATE: SCORE CARD & QUALITATIVE RUBRIC FEEDBACK */}
            {isEvaluated && (
              <div className="d-flex flex-column gap-3">
                {/* Official Score Display */}
                <div
                  className="p-4 rounded-3 text-white d-flex flex-column flex-sm-row justify-content-between align-items-center gap-3 shadow-sm"
                  style={{ background: isPassed ? 'linear-gradient(135deg, #166067 0%, #1e3a4e 100%)' : 'linear-gradient(135deg, #8b1e1e 0%, #3e1616 100%)' }}
                >
                  <div>
                    <span className="badge bg-light text-dark text-uppercase fw-bold mb-1" style={{ fontSize: '0.68rem', letterSpacing: '0.5px' }}>
                      {tx('Official Certified Result', 'النتيجة الرسمية المعتمدة')}
                    </span>
                    <h3 className="fw-bold mb-0">
                      {fmtNumber(assessment.score)} <span className="fs-5 text-light text-opacity-75">/ {fmtNumber(assessment.maxScore)}</span>
                    </h3>
                    <div className="text-light text-opacity-75 small">
                      {tx('Computed Accuracy:', 'النسبة المئوية المحسوبة:')} <strong>{fmtNumber(assessment.percentage)}%</strong>
                    </div>
                  </div>

                  <div className="text-sm-end border-sm-start ps-sm-4 border-light border-opacity-25">
                    <div className="fs-4 fw-bold mb-1 d-flex align-items-center justify-content-sm-end gap-2">
                      <i className={`fa-solid ${isPassed ? 'fa-award text-warning' : 'fa-circle-exclamation'}`}></i>
                      <span>{assessment.resultLabel || (isPassed ? tx('Milestone Passed', 'اجتاز المرحلة') : tx('Below Target', 'دون المستوى المطلوب'))}</span>
                    </div>
                    <span className="small text-light text-opacity-75">
                      {tx('Evaluated on:', 'تاريخ التقييم:')} {assessment.submittedAt ? fmtDate(assessment.submittedAt, { year: 'numeric', month: 'short', day: 'numeric' }) : tx('Official Record', 'سجل رسمي')}
                    </span>
                  </div>
                </div>

                {/* Qualitative Feedback Breakdown */}
                <div className="bg-white p-3 rounded-3 border d-flex flex-column gap-3">
                  {/* Overall Feedback */}
                  {assessment.feedback && (
                    <div>
                      <h6 className="fw-bold text-dark small text-uppercase mb-1 d-flex align-items-center gap-2" style={{ letterSpacing: '0.5px' }}>
                        <i className="fa-solid fa-comment-dots text-primary"></i>
                        {tx('Official Faculty Feedback', 'ملاحظات هيئة التدريس الرسمية')}
                      </h6>
                      <div className="p-3 bg-light rounded-3 text-dark small border-start border-4 border-primary" style={{ lineHeight: '1.5' }}>
                        "{assessment.feedback}"
                      </div>
                    </div>
                  )}

                  {/* Strengths */}
                  {assessment.strengths && (
                    <div>
                      <h6 className="fw-bold text-success small text-uppercase mb-1 d-flex align-items-center gap-2" style={{ letterSpacing: '0.5px' }}>
                        <i className="fa-solid fa-circle-check"></i>
                        {tx('Demonstrated Technical Strengths', 'نقاط القوة التقنية الملاحظة')}
                      </h6>
                      <div className="p-2 px-3 bg-success-subtle text-dark rounded-3 small">
                        {assessment.strengths}
                      </div>
                    </div>
                  )}

                  {/* Areas for Growth */}
                  {assessment.improvementAreas && (
                    <div>
                      <h6 className="fw-bold text-warning small text-uppercase mb-1 d-flex align-items-center gap-2" style={{ letterSpacing: '0.5px' }}>
                        <i className="fa-solid fa-lightbulb"></i>
                        {tx('Recommended Areas for Technical Growth', 'مجالات التحسين والتطوير الموصى بها')}
                      </h6>
                      <div className="p-2 px-3 bg-warning-subtle text-dark rounded-3 small">
                        {assessment.improvementAreas}
                      </div>
                    </div>
                  )}

                  {/* Certificate Impact Note */}
                  <div className="p-2 px-3 bg-light rounded-3 border d-flex align-items-center justify-content-between small">
                    <span className="text-muted">
                      <i className="fa-solid fa-certificate text-primary me-2"></i>
                      {tx('Certificate Eligibility Status:', 'حالة الأهلية للشهادة:')}
                    </span>
                    <strong className={isPassed ? 'text-success' : 'text-danger'}>
                      {isPassed ? tx('✓ Requirement Satisfied', '✓ تم استيفاء المتطلب') : tx('✕ Re-examination Required', '✕ مطلوب إعادة التقييم')}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* PENDING EVALUATION STATE */}
            {isPending && (
              <div className="alert alert-warning p-4 rounded-3 border-0 shadow-sm d-flex flex-column gap-2 mb-0">
                <div className="d-flex align-items-center gap-2">
                  <i className="fa-solid fa-clock-rotate-left fa-lg text-warning"></i>
                  <h6 className="fw-bold text-dark mb-0">{tx('Under Faculty Review', 'قيد مراجعة هيئة التدريس')}</h6>
                </div>
                <p className="small text-secondary mb-0">
                  {tx(
                    'Your assessment work has been submitted and is currently being evaluated by the assigned EGSA faculty instructor. Official scores, rubrics, and feedback will be published directly to this transcript once finalized.',
                    'تم تسليم التقييم الخاص بك ويجري حالياً مراجعته من قِبل المحاضر المختص. ستُنشر الدرجات الرسمية ومعايير التقييم والملاحظات في هذا السجل فور اعتمادها.'
                  )}
                </p>
                <div className="text-muted small mt-1" style={{ fontSize: '0.75rem' }}>
                  <i className="fa-solid fa-shield-halved me-1"></i> {tx('Provisional or draft scores are withheld until institutional sign-off.', 'يتم حجب الدرجات المبدئية أو المسودات لحين الاعتماد المؤسسي النهائي.')}
                </div>
              </div>
            )}

            {/* UPCOMING STATE */}
            {!isEvaluated && !isPending && (
              <div className="alert alert-info p-4 rounded-3 border-0 shadow-sm d-flex flex-column gap-2 mb-0">
                <div className="d-flex align-items-center gap-2">
                  <i className="fa-solid fa-calendar-check fa-lg text-primary"></i>
                  <h6 className="fw-bold text-dark mb-0">{tx('Upcoming Academic Milestone', 'مرحلة تقييم أكاديمية قادمة')}</h6>
                </div>
                <p className="small text-secondary mb-0">
                  {tx(
                    'This evaluation milestone is scheduled on the cohort calendar. Review related course lecture slides, laboratory recordings, and technical packages in My Training to prepare.',
                    'تمت جدولة مرحلة التقييم هذه في تقويم الدفعة. راجع شرائح المحاضرات وتسجيلات المعامل والحزم الفنية في صفحة «تدريبي» للاستعداد.'
                  )}
                </p>
                {assessment.dueDate && (
                  <div className="text-muted small mt-1" style={{ fontSize: '0.75rem' }}>
                    <i className="fa-regular fa-clock me-1"></i> {tx('Due Date:', 'تاريخ الاستحقاق:')} <strong>{fmtDate(assessment.dueDate)}</strong>
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Footer */}
          <div className="modal-footer bg-light px-4 py-2 border-top d-flex justify-content-between">
            <span className="text-muted small" style={{ fontSize: '0.75rem' }}>
              {tx('Academic Affairs · Egyptian Space Agency (EGSA)', 'الشؤون الأكاديمية · وكالة الفضاء المصرية (EGSA)')}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              {tx('Close Transcript', 'إغلاق السجل')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
