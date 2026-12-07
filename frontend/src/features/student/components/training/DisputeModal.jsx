import React, { useState } from 'react';
import { attendanceService } from '../../services/studentPortalServices';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

/**
 * DisputeModal
 * Allows students to report attendance discrepancies or request excused absences for official board review.
 */
export default function DisputeModal({ isOpen, onClose, sessions = [], enrollmentId, onSuccess }) {
  const { tx, fmtDate, fmtNumber } = useI18n();
  const [selectedSessionId, setSelectedSessionId] = useState(sessions[0]?._id || '');
  const [disputeType, setDisputeType] = useState('Missed_Checkin');
  const [reason, setReason] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSessionId) {
      setError(tx('Please select the affected training session.', 'يرجى اختيار الجلسة التدريبية المعنية.'));
      return;
    }
    if (!reason.trim() || reason.trim().length < 10) {
      setError(tx('Please provide a detailed justification (minimum 10 characters).', 'يرجى تقديم مبرر مفصل (10 أحرف على الأقل).'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      await attendanceService.submitDispute({
        sessionId: selectedSessionId,
        enrollmentId,
        type: disputeType,
        reason: reason.trim(),
        evidenceUrl: evidenceUrl.trim(),
      });
      setSubmitted(true);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || tx('Failed to submit attendance dispute.', 'تعذر إرسال طلب مراجعة الحضور.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(5, 15, 30, 0.75)', backdropFilter: 'blur(4px)', zIndex: 1060 }}
    >
      <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '540px' }}>
        <div className="modal-content shadow-lg border-0" style={{ borderRadius: 'var(--radius-lg, 12px)' }}>
          {/* Header */}
          <div className="modal-header bg-dark text-white border-bottom border-secondary pb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-warning text-dark p-2">
                <i className="fa-solid fa-file-circle-question fs-6"></i>
              </span>
              <div>
                <h5 className="modal-title fw-bold mb-0">{tx('Attendance Review Request', 'طلب مراجعة الحضور')}</h5>
                <small className="text-muted">{tx('EGSA Academic Affairs · Attendance Dispute & Excuse Form', 'الشؤون الأكاديمية بالوكالة · نموذج التماس أو مراجعة الحضور')}</small>
              </div>
            </div>
            <button
              type="button"
              className="btn-close btn-close-white"
              aria-label={tx('Close', 'إغلاق')}
              onClick={onClose}
              disabled={loading}
            ></button>
          </div>

          {/* Body */}
          <div className="modal-body p-4">
            {submitted ? (
              <div className="text-center py-4">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-circle bg-success text-white mb-3 shadow"
                  style={{ width: '64px', height: '64px' }}
                >
                  <i className="fa-solid fa-check fa-2x"></i>
                </div>
                <h5 className="fw-bold text-dark mb-1">{tx('Request Submitted Successfully', 'تم إرسال الطلب بنجاح')}</h5>
                <p className="text-muted small mb-4">
                  {tx(
                    'Your request has been filed with the course instructor and EGSA Academic Affairs. You will be notified once reviewed.',
                    'تم رفع طلبك إلى محاضر المساق والشؤون الأكاديمية بالوكالة. سيتم إشعارك فور مراجعته.'
                  )}
                </p>
                <button className="btn btn-primary px-4" onClick={onClose}>
                  {tx('Close', 'إغلاق')}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {error && (
                  <div className="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2 mb-3">
                    <i className="fa-solid fa-triangle-exclamation flex-shrink-0"></i>
                    <span>{error}</span>
                  </div>
                )}

                {/* Session select */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Select Training Session:', 'اختر الجلسة التدريبية:')} <span className="text-danger">*</span>
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    required
                  >
                    <option value="">{tx('-- Choose Training Session --', '-- اختر الجلسة التدريبية --')}</option>
                    {sessions.map((s) => (
                      <option key={s._id} value={s._id}>
                        {tx('Session #', 'جلسة #')}{fmtNumber(s.sessionNumber)}: {s.title} ({fmtDate(s.date)}) - {tx('Current:', 'الحالية:')} {s.status || tx('Upcoming', 'قادمة')}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Issue Type */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Request / Dispute Type:', 'نوع الطلب / الالتماس:')} <span className="text-danger">*</span>
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={disputeType}
                    onChange={(e) => setDisputeType(e.target.value)}
                    required
                  >
                    <option value="Missed_Checkin">{tx('Missed QR Scan (Attended but unrecorded)', 'عدم مسح رمز QR (حاضر لكن لم يُسجل)')}</option>
                    <option value="Late_Appeal">{tx('Late Arrival Appeal (Excused circumstance)', 'التماس التأخر في الحضور (ظرف مقبول)')}</option>
                    <option value="Medical_Excuse">{tx('Medical Excuse / Health Leave', 'عذر طبي / إجازة مرضية')}</option>
                    <option value="Official_Duty">{tx('Official Duty / EGSA Academic Mission', 'مهمة رسمية / مهمة أكاديمية بالوكالة')}</option>
                    <option value="Other">{tx('Other Academic Circumstance', 'ظرف أكاديمي آخر')}</option>
                  </select>
                </div>

                {/* Reason */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Detailed Explanation & Justification:', 'التوضيح التفصيلي والمبرر:')} <span className="text-danger">*</span>
                  </label>
                  <textarea
                    className="form-control"
                    rows="3"
                    placeholder={tx('Provide a clear account of the session attendance, instructor present, or reason for absence...', 'قدّم وصفاً واضحاً لحضور الجلسة والمحاضر الحاضر أو سبب الغياب...')}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                  ></textarea>
                  <small className="text-muted">{tx('Minimum 10 characters.', '10 أحرف على الأقل.')}</small>
                </div>

                {/* Evidence Link */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Supporting Document URL / Reference (Optional):', 'رابط مستند داعم / مرجع (اختياري):')}
                  </label>
                  <input
                    type="url"
                    className="form-control form-control-sm"
                    placeholder="https://drive.google.com/..."
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                  />
                  <small className="text-muted">{tx('Upload medical note or official clearance letter if applicable.', 'أرفق تقريراً طبياً أو خطاباً رسمياً إن وجد.')}</small>
                </div>

                <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={onClose}
                    disabled={loading}
                  >
                    {tx('Cancel', 'إلغاء')}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm px-3 fw-semibold"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" />
                        {tx('Submitting…', 'جاري الإرسال...')}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-paper-plane me-1"></i> {tx('Submit Request', 'إرسال الطلب')}
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
