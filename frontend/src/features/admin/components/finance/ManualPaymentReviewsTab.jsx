import { useState, useEffect, useCallback } from 'react';
import adminService from '../../services/api/adminService';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';
import ConfirmModal from '../common/ConfirmModal';
import LoadingState from '../common/LoadingState';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import SearchBar from '../common/SearchBar';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './ManualPaymentReviewsTab.module.css';

export default function ManualPaymentReviewsTab({ canManageFinance = true }) {
  const { tx, lang, fmtDate, fmtDateTime, fmtNumber } = useI18n();
  const [proofs, setProofs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // View Evidence Modal
  const [viewingProof, setViewingProof] = useState(null);
  const [imageBlobUrl, setImageBlobUrl] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState('');

  // Message Student Modal
  const [messagingProof, setMessagingProof] = useState(null);
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [messageLoading, setMessageLoading] = useState(false);
  const [messageError, setMessageError] = useState('');

  // Approve Modal
  const [approvingProof, setApprovingProof] = useState(null);
  const [approveLoading, setApproveLoading] = useState(false);
  const [approveError, setApproveError] = useState('');

  // Reject Modal
  const [rejectingProof, setRejectingProof] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);
  const [rejectError, setRejectError] = useState('');

  // Settings Modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settings, setSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  // Securely load screenshot blob using authenticated API client
  useEffect(() => {
    let active = true;
    let objectUrl = '';

    if (viewingProof?._id) {
      setImageLoading(true);
      setImageError('');
      setImageBlobUrl('');

      adminService
        .fetchPaymentProofFileBlob(viewingProof._id)
        .then((blob) => {
          if (!active) return;
          if (!blob.type || !blob.type.startsWith('image/')) {
            throw new Error(tx('Retrieved file is not a valid image format.', 'الملف المسترجع ليس بصيغة صورة صالحة.'));
          }
          objectUrl = URL.createObjectURL(blob);
          setImageBlobUrl(objectUrl);
        })
        .catch((err) => {
          if (!active) return;
          setImageError(err.response?.data?.message || err.message || tx('Unable to load proof screenshot.', 'تعذر تحميل صورة إثبات الدفع.'));
        })
        .finally(() => {
          if (active) setImageLoading(false);
        });
    } else {
      setImageBlobUrl('');
      setImageError('');
      setImageLoading(false);
    }

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [viewingProof]);

  const fetchProofs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = { page, limit: 15 };
      if (statusFilter && statusFilter !== 'ALL') q.status = statusFilter;
      if (methodFilter && methodFilter !== 'ALL') q.paymentMethod = methodFilter;
      if (search.trim()) q.search = search.trim();

      const res = await adminService.listPaymentProofs(q);
      setProofs(res.data || []);
      setPagination(res.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || tx('Failed to load manual payment submissions.', 'تعذر تحميل طلبات الدفع اليدوي.'));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, methodFilter, search, tx]);

  useEffect(() => {
    fetchProofs();
  }, [fetchProofs]);

  const fetchSettings = async () => {
    setSettingsLoading(true);
    setSettingsError('');
    try {
      const data = await adminService.getManualPaymentSettings();
      setSettings(data);
    } catch (err) {
      setSettingsError(err.message || tx('Failed to load receiving payment settings.', 'تعذر تحميل إعدادات حسابات الاستلام.'));
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleOpenSettings = () => {
    setShowSettingsModal(true);
    fetchSettings();
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSettingsSaving(true);
    setSettingsError('');
    try {
      await adminService.updateManualPaymentSettings(settings);
      setSuccessMessage(tx('Payment receiving settings updated successfully.', 'تم تحديث إعدادات استلام المدفوعات بنجاح.'));
      setShowSettingsModal(false);
    } catch (err) {
      setSettingsError(err.message || tx('Failed to save settings.', 'تعذر حفظ الإعدادات.'));
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approvingProof) return;
    setApproveLoading(true);
    setApproveError('');
    try {
      await adminService.approvePaymentProof(approvingProof._id);
      setSuccessMessage(
        tx(
          `Payment proof for ${approvingProof.student?.fullName || 'student'} approved. Enrollment confirmed successfully!`,
          `تم اعتماد إثبات الدفع للطالب ${approvingProof.student?.fullName || ''} وتأكيد التسجيل بنجاح!`
        )
      );
      setApprovingProof(null);
      await fetchProofs();
    } catch (err) {
      setApproveError(err.response?.data?.message || err.message || tx('Failed to approve payment proof.', 'تعذر اعتماد إثبات الدفع.'));
    } finally {
      setApproveLoading(false);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectingProof) return;
    if (!rejectionReason.trim()) {
      setRejectError(tx('A valid rejection reason is required so the student can rectify their submission.', 'يلزم كتابة سبب واضح للرفض ليتمكن الطالب من تصحيح الإيصال.'));
      return;
    }
    setRejectLoading(true);
    setRejectError('');
    try {
      await adminService.rejectPaymentProof(rejectingProof._id, rejectionReason.trim());
      setSuccessMessage(
        tx(
          `Payment proof for ${rejectingProof.student?.fullName || 'student'} rejected. Student has been notified.`,
          `تم رفض إثبات الدفع للطالب ${rejectingProof.student?.fullName || ''} وإبلاغ الطالب.`
        )
      );
      setRejectingProof(null);
      setRejectionReason('');
      await fetchProofs();
    } catch (err) {
      setRejectError(err.response?.data?.message || err.message || tx('Failed to reject payment proof.', 'تعذر رفض إثبات الدفع.'));
    } finally {
      setRejectLoading(false);
    }
  };

  const handleOpenMessage = (proof) => {
    setMessagingProof(proof);
    setMessageSubject(tx(`Update regarding your ${proof.course?.title || 'course'} payment`, `تحديث بخصوص دفعة ${proof.course?.title || 'الدورة'}`));
    setMessageBody('');
    setMessageError('');
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messagingProof || !messageBody.trim()) return;

    setMessageLoading(true);
    setMessageError('');
    try {
      await adminService.sendPaymentProofMessage(messagingProof._id, {
        subject: messageSubject.trim(),
        message: messageBody.trim(),
      });
      setSuccessMessage(tx(`Message successfully sent to ${messagingProof.student?.fullName || 'student'}.`, `تم إرسال الرسالة بنجاح إلى ${messagingProof.student?.fullName || 'الطالب'}.`));
      setMessagingProof(null);
      setMessageBody('');
      await fetchProofs();
    } catch (err) {
      setMessageError(err.response?.data?.message || err.message || tx('Failed to send message to student.', 'تعذر إرسال الرسالة إلى الطالب.'));
    } finally {
      setMessageLoading(false);
    }
  };

  const pendingCount = proofs.filter((p) => p.status === 'Pending').length;

  return (
    <div className={styles.container}>
      {/* HEADER & ACTIONS */}
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>
            <i className="fa-solid fa-receipt me-2 text-primary" aria-hidden="true"></i>
            {tx('Manual Payment Review Queue', 'قائمة مراجعة المدفوعات اليدوية')}
          </h3>
          <p className={styles.subtitle}>
            {tx('Review and verify student payment receipts transferred via Vodafone Cash and InstaPay before activating official course enrollments.', 'مراجعة والتحقق من إيصالات دفع الطلاب المحولة عبر فودافون كاش وإنستاباي قبل تفعيل التسجيل الرسمي في الدورة.')}
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          {canManageFinance && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1.5"
              onClick={handleOpenSettings}
              id="btn-manual-payment-settings"
            >
              <i className="fa-solid fa-gear" aria-hidden="true"></i>
              <span>{tx('Receiving Accounts Config', 'إعدادات حسابات الاستلام')}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1.5"
            onClick={fetchProofs}
            disabled={loading}
          >
            <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`} aria-hidden="true"></i>
            <span>{tx('Refresh', 'تحديث')}</span>
          </button>
        </div>
      </div>

      {successMessage && (
        <div className="alert alert-success d-flex align-items-center justify-content-between mb-4 shadow-sm" role="alert">
          <div className="d-flex align-items-center gap-2">
            <i className="fa-solid fa-circle-check fs-5 text-success"></i>
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={() => setSuccessMessage('')}
            aria-label={tx('Close alert', 'إغلاق التنبيه')}
          ></button>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={fetchProofs} />}

      {/* FILTER CONTROLS */}
      <div className={styles.filterBar}>
        <div className={styles.searchWrapper}>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder={tx('Search by student name, email, reference number, or sender identifier…', 'ابحث باسم الطالب أو البريد أو الرقم المرجعي أو بيانات المرسل…')}
          />
        </div>
        <div className={styles.filtersGroup}>
          <div className="d-flex align-items-center gap-2">
            <label htmlFor="filter-proof-status" className="small text-muted fw-semibold">{tx('Status:', 'الحالة:')}</label>
            <select
              id="filter-proof-status"
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">{tx('All Statuses', 'جميع الحالات')}</option>
              <option value="Pending">{tx('Pending Review', 'قيد المراجعة')}</option>
              <option value="Approved">{tx('Approved', 'مقبول')}</option>
              <option value="Rejected">{tx('Rejected', 'مرفوض')}</option>
            </select>
          </div>

          <div className="d-flex align-items-center gap-2">
            <label htmlFor="filter-proof-method" className="small text-muted fw-semibold">{tx('Method:', 'الطريقة:')}</label>
            <select
              id="filter-proof-method"
              className="form-select form-select-sm"
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">{tx('All Methods', 'جميع الطرق')}</option>
              <option value="Vodafone_Cash">{tx('Vodafone Cash', 'فودافون كاش')}</option>
              <option value="InstaPay">{tx('InstaPay', 'إنستاباي')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* TABLE / LIST */}
      {loading ? (
        <LoadingState label={tx('Loading payment proof submissions…', 'جارٍ تحميل إثباتات الدفع المقدمة…')} />
      ) : proofs.length === 0 ? (
        <EmptyState
          icon="fa-file-invoice"
          title={tx('No Payment Proofs Found', 'لا توجد إثباتات دفع')}
          description={
            statusFilter === 'Pending'
              ? tx('No pending manual payment submissions currently require administrative review.', 'لا توجد طلبات دفع يدوي معلقة تتطلب المراجعة حالياً.')
              : tx('No payment proofs match your current filter and search criteria.', 'لا توجد إثباتات دفع مطابقة لمعايير البحث والتصفية الحالية.')
          }
        />
      ) : (
        <div className="card border-0 shadow-sm overflow-hidden mb-4">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small text-uppercase">
                <tr>
                  <th>{tx('Student', 'الطالب')}</th>
                  <th>{tx('Course / Cohort', 'الدورة / المجموعة')}</th>
                  <th>{tx('Method', 'الوسيلة')}</th>
                  <th>{tx('Amount', 'المبلغ')}</th>
                  <th>{tx('Sender Info', 'بيانات المحوّل')}</th>
                  <th>{tx('Submitted', 'تاريخ الإرسال')}</th>
                  <th>{tx('Status', 'الحالة')}</th>
                  <th className="text-end">{tx('Actions', 'الإجراءات')}</th>
                </tr>
              </thead>
              <tbody className="small">
                {proofs.map((proof) => (
                  <tr key={proof._id}>
                    <td>
                      <div className="fw-bold text-dark">{proof.student?.fullName || tx('Student', 'طالب')}</div>
                      <div className="text-muted" style={{ fontSize: '0.8rem' }}>{proof.student?.email}</div>
                      {proof.student?.registrationNumber && (
                        <div className="badge bg-light text-secondary border mt-1" style={{ fontSize: '0.7rem' }}>
                          {proof.student.registrationNumber}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="fw-semibold text-dark">{proof.course?.title || tx('Course', 'دورة')}</div>
                      {proof.cohort?.name && (
                        <div className="text-muted small">
                          <i className="fa-solid fa-people-group me-1 text-primary"></i>
                          {proof.cohort.name}
                        </div>
                      )}
                      {proof.invoice?.invoiceNumber && (
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {tx('Inv:', 'فاتورة:')} {proof.invoice.invoiceNumber}
                        </span>
                      )}
                    </td>
                    <td>
                      {proof.paymentMethod === 'Vodafone_Cash' ? (
                        <span className="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1">
                          <i className="fa-solid fa-mobile-screen-button me-1"></i> {tx('Vodafone Cash', 'فودافون كاش')}
                        </span>
                      ) : (
                        <span className="badge bg-purple-subtle text-purple border border-purple-subtle px-2 py-1" style={{ backgroundColor: '#f3e8ff', color: '#7e22ce' }}>
                          <i className="fa-solid fa-bolt me-1"></i> {tx('InstaPay', 'إنستاباي')}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="fw-bold text-dark">
                        {fmtNumber(proof.amount)} {proof.currency || tx('EGP', 'ج.م')}
                      </div>
                    </td>
                    <td>
                      <div className="fw-medium text-dark">{proof.senderIdentifier}</div>
                      {proof.transactionReference ? (
                        <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {tx('Ref:', 'مرجع:')} {proof.transactionReference}
                        </div>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>{tx('No Ref', 'بدون مرجع')}</span>
                      )}
                    </td>
                    <td>
                      <div className="text-dark">
                        {proof.submittedAt ? fmtDate(proof.submittedAt) : '—'}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        {proof.submittedAt ? new Date(proof.submittedAt).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </div>
                      {proof.resubmissionCount > 0 && (
                        <span className="badge bg-info-subtle text-info p-1" style={{ fontSize: '0.65rem' }}>
                          {tx(`Resubmitted x${proof.resubmissionCount}`, `أُعيد إرساله ${proof.resubmissionCount} مرات`)}
                        </span>
                      )}
                    </td>
                    <td>
                      {proof.status === 'Pending' && (
                        <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-2 py-1">
                          <i className="fa-solid fa-clock me-1"></i> {tx('Pending Review', 'قيد المراجعة')}
                        </span>
                      )}
                      {proof.status === 'Approved' && (
                        <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1">
                          <i className="fa-solid fa-circle-check me-1"></i> {tx('Approved', 'مقبول')}
                        </span>
                      )}
                      {proof.status === 'Rejected' && (
                        <span className="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1" title={proof.rejectionReason}>
                          <i className="fa-solid fa-circle-xmark me-1"></i> {tx('Rejected', 'مرفوض')}
                        </span>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => setViewingProof(proof)}
                          title={tx('View submitted proof screenshot and audit trail', 'عرض صورة إثبات الدفع وسجل التدقيق')}
                        >
                          <i className="fa-solid fa-eye me-1"></i> {tx('View Proof', 'عرض الإثبات')}
                        </button>
                        {canManageFinance && proof.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-outline-success"
                              onClick={() => {
                                setApprovingProof(proof);
                                setApproveError('');
                              }}
                              title={tx('Approve manual payment and activate enrollment', 'اعتماد الدفع اليدوي وتفعيل التسجيل')}
                            >
                              <i className="fa-solid fa-check me-1"></i> {tx('Approve', 'اعتماد')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => {
                                setRejectingProof(proof);
                                setRejectionReason('');
                                setRejectError('');
                              }}
                              title={tx('Reject payment proof with mandatory reason', 'رفض إثبات الدفع مع ذكر السبب')}
                            >
                              <i className="fa-solid fa-xmark me-1"></i> {tx('Reject', 'رفض')}
                            </button>
                          </>
                        )}
                        {canManageFinance && (
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            onClick={() => handleOpenMessage(proof)}
                            title={tx('Send an official notification message to the student', 'إرسال رسالة إشعار رسمية للطالب')}
                          >
                            <i className="fa-solid fa-envelope me-1"></i> {tx('Message', 'مراسلة')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          {pagination.totalPages > 1 && (
            <div className="card-footer bg-white d-flex justify-content-between align-items-center py-2 px-3 small">
              <span className="text-muted">
                {tx(
                  `Showing ${((pagination.page - 1) * pagination.limit) + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total} submissions`,
                  `عرض ${((pagination.page - 1) * pagination.limit) + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} من أصل ${pagination.total} طلب`
                )}
              </span>
              <div className="btn-group btn-group-sm">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {tx('Previous', 'السابق')}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {tx('Next', 'التالي')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW EVIDENCE & AUDIT MODAL */}
      {viewingProof && (
        <Modal
          isOpen={!!viewingProof}
          title={tx(`Payment Evidence: ${viewingProof.student?.fullName || 'Student'}`, `إثبات الدفع: ${viewingProof.student?.fullName || ''}`)}
          onClose={() => setViewingProof(null)}
          size="lg"
        >
          <div className="row g-4">
            <div className="col-md-7 text-center">
              <div className="p-2 border rounded bg-dark d-flex align-items-center justify-content-center" style={{ minHeight: '380px' }}>
                {imageLoading ? (
                  <div className="text-white text-center py-5">
                    <div className="spinner-border text-primary mb-2" role="status"></div>
                    <div className="small">{tx('Loading secure proof image…', 'جارٍ تحميل صورة الإيصال المؤمنة…')}</div>
                  </div>
                ) : imageError ? (
                  <div className="text-white text-center p-4">
                    <i className="fa-solid fa-triangle-exclamation text-warning fs-3 mb-2 d-block"></i>
                    <p className="small text-danger mb-0">{imageError}</p>
                  </div>
                ) : (
                  <img
                    src={imageBlobUrl}
                    alt={tx('Proof Screenshot', 'لقطة شاشة الإثبات')}
                    className="img-fluid rounded"
                    style={{ maxHeight: '420px', objectFit: 'contain' }}
                    onError={(e) => {
                      e.target.onerror = null;
                      setImageError(tx('Unable to display screenshot. File may be corrupted or inaccessible.', 'تعذر عرض الصورة. قد يكون الملف تالفاً أو غير متاح.'));
                    }}
                  />
                )}
              </div>
              <div className="mt-2 d-flex justify-content-center gap-2">
                {imageBlobUrl && (
                  <a
                    href={imageBlobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-outline-primary"
                  >
                    <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> {tx('Open Full Image', 'فتح الصورة كاملة')}
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-info"
                  onClick={() => {
                    const p = viewingProof;
                    setViewingProof(null);
                    handleOpenMessage(p);
                  }}
                >
                  <i className="fa-solid fa-envelope me-1"></i> {tx('Message Student', 'مراسلة الطالب')}
                </button>
              </div>
            </div>

            <div className="col-md-5">
              <h6 className="fw-bold text-dark border-bottom pb-2 mb-3">{tx('Submission Details', 'تفاصيل الطلب')}</h6>
              <ul className="list-unstyled small text-muted mb-3 d-flex flex-column gap-2">
                <li>
                  <span className="fw-semibold text-dark d-block">{tx('Course:', 'الدورة:')}</span>
                  {viewingProof.course?.title}
                </li>
                <li>
                  <span className="fw-semibold text-dark d-block">{tx('Amount:', 'المبلغ:')}</span>
                  <span className="fs-6 fw-bold text-primary">
                    {fmtNumber(viewingProof.amount)} {viewingProof.currency || tx('EGP', 'ج.م')}
                  </span>
                </li>
                <li>
                  <span className="fw-semibold text-dark d-block">{tx('Method:', 'الوسيلة:')}</span>
                  {viewingProof.paymentMethod === 'Vodafone_Cash' ? tx('Vodafone Cash', 'فودافون كاش') : viewingProof.paymentMethod === 'InstaPay' ? tx('InstaPay', 'إنستاباي') : viewingProof.paymentMethod?.replace('_', ' ')}
                </li>
                <li>
                  <span className="fw-semibold text-dark d-block">{tx('Sender Identifier:', 'مُعرِّف المرسل:')}</span>
                  <code className="text-dark bg-light px-1 rounded">{viewingProof.senderIdentifier}</code>
                </li>
                {viewingProof.transactionReference && (
                  <li>
                    <span className="fw-semibold text-dark d-block">{tx('Transaction Reference:', 'الرقم المرجعي للعملية:')}</span>
                    <code className="text-dark bg-light px-1 rounded">{viewingProof.transactionReference}</code>
                  </li>
                )}
                <li>
                  <span className="fw-semibold text-dark d-block">{tx('Submitted Date:', 'تاريخ الإرسال:')}</span>
                  {viewingProof.submittedAt ? fmtDateTime(viewingProof.submittedAt) : '—'}
                </li>
                <li>
                  <span className="fw-semibold text-dark d-block">{tx('Current Status:', 'الحالة الحالية:')}</span>
                  <StatusBadge status={viewingProof.status} />
                </li>
                {viewingProof.rejectionReason && (
                  <li className="p-2 bg-danger-subtle text-danger rounded border border-danger-subtle">
                    <span className="fw-bold d-block">{tx('Rejection Reason:', 'سبب الرفض:')}</span>
                    {viewingProof.rejectionReason}
                  </li>
                )}
              </ul>

              {/* AUDIT TRAIL */}
              {Array.isArray(viewingProof.auditTrail) && viewingProof.auditTrail.length > 0 && (
                <div className="mt-3 pt-3 border-top">
                  <h6 className="fw-bold text-dark small mb-2">{tx('Audit History', 'سجل التدقيق')}</h6>
                  <div className="d-flex flex-column gap-1.5" style={{ maxHeight: '140px', overflowY: 'auto' }}>
                    {viewingProof.auditTrail.map((item, idx) => (
                      <div key={idx} className="p-1.5 bg-light rounded text-muted" style={{ fontSize: '0.75rem' }}>
                        <div className="d-flex justify-content-between">
                          <strong className="text-dark">{item.action}</strong>
                          <span>{fmtDate(item.timestamp)}</span>
                        </div>
                        {item.note && <div className="text-secondary">{item.note}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {canManageFinance && viewingProof.status === 'Pending' && (
                <div className="mt-4 pt-3 border-top d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => {
                      const p = viewingProof;
                      setViewingProof(null);
                      setRejectingProof(p);
                      setRejectionReason('');
                      setRejectError('');
                    }}
                  >
                    <i className="fa-solid fa-xmark me-1"></i> {tx('Reject Proof', 'رفض الإثبات')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => {
                      const p = viewingProof;
                      setViewingProof(null);
                      setApprovingProof(p);
                      setApproveError('');
                    }}
                  >
                    <i className="fa-solid fa-check me-1"></i> {tx('Approve Payment', 'اعتماد الدفع')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* APPROVE CONFIRMATION MODAL */}
      {approvingProof && (
        <ConfirmModal
          isOpen={!!approvingProof}
          title={tx('Approve Manual Payment & Confirm Enrollment', 'اعتماد الدفع اليدوي وتأكيد التسجيل')}
          message={tx(
            `Are you sure you want to approve the ${approvingProof.paymentMethod?.replace('_', ' ')} payment of ${approvingProof.amount} EGP for ${approvingProof.student?.fullName || 'this student'}? This will officially settle the invoice and activate course enrollment.`,
            `هل أنت متأكد من اعتماد دفعة ${approvingProof.paymentMethod === 'Vodafone_Cash' ? 'فودافون كاش' : 'إنستاباي'} بمبلغ ${approvingProof.amount} ج.م للطالب ${approvingProof.student?.fullName || ''}؟ سيتم سداد الفاتورة وتفعيل التسجيل في الدورة رسمياً.`
          )}
          confirmText={approveLoading ? tx('Approving…', 'جارٍ الاعتماد…') : tx('Confirm & Activate Enrollment', 'تأكيد وتفعيل التسجيل')}
          confirmTone="success"
          loading={approveLoading}
          error={approveError}
          onConfirm={handleConfirmApprove}
          onClose={() => {
            setApprovingProof(null);
            setApproveError('');
          }}
        />
      )}

      {/* REJECT MODAL WITH MANDATORY REASON */}
      {rejectingProof && (
        <Modal
          isOpen={!!rejectingProof}
          title={tx(`Reject Payment Proof: ${rejectingProof.student?.fullName || 'Student'}`, `رفض إثبات الدفع: ${rejectingProof.student?.fullName || ''}`)}
          onClose={() => {
            setRejectingProof(null);
            setRejectError('');
            setRejectionReason('');
          }}
        >
          <form onSubmit={handleConfirmReject}>
            {rejectError && <div className="alert alert-danger small p-2 mb-3">{rejectError}</div>}
            <div className="mb-3">
              <p className="small text-muted mb-2">
                {tx('Rejecting this proof will notify the student and leave the invoice in a pending/resubmission state. No enrollment will be created.', 'سيؤدي رفض هذا الإثبات إلى إشعار الطالب وإبقاء الفاتورة في حالة انتظار إعادة التقديم دون إنشاء تسجيل.')}
              </p>
              <label htmlFor="rejection-reason-input" className="form-label fw-bold small text-dark">
                {tx('Reason for Rejection', 'سبب الرفض')} <span className="text-danger">*</span>
              </label>
              <textarea
                id="rejection-reason-input"
                className="form-control"
                rows={3}
                placeholder={tx('Explain clearly why this payment proof was declined (e.g. transfer amount does not match invoice, receipt is unreadable, incorrect receiving account)…', 'اشرح بوضوح سبب رفض إثبات الدفع (مثال: المبلغ المحول لا يطابق الفاتورة، الإيصال غير واضح، حساب الاستلام غير صحيح)…')}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setRejectingProof(null)}
                disabled={rejectLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-danger btn-sm"
                disabled={rejectLoading || !rejectionReason.trim()}
              >
                {rejectLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                    {tx('Rejecting…', 'جارٍ الرفض…')}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-xmark me-1"></i> {tx('Decline Proof', 'رفض الإثبات')}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MESSAGE STUDENT MODAL */}
      {messagingProof && (
        <Modal
          isOpen={!!messagingProof}
          title={tx(`Message Student: ${messagingProof.student?.fullName || 'Student'}`, `مراسلة الطالب: ${messagingProof.student?.fullName || ''}`)}
          onClose={() => setMessagingProof(null)}
        >
          <form onSubmit={handleSendMessage}>
            {messageError && <div className="alert alert-danger small p-2 mb-3">{messageError}</div>}
            <div className="mb-3">
              <label htmlFor="msg-student-subject" className="form-label small fw-bold text-dark">{tx('Subject', 'الموضوع')}</label>
              <input
                id="msg-student-subject"
                type="text"
                className="form-control form-control-sm"
                value={messageSubject}
                onChange={(e) => setMessageSubject(e.target.value)}
                required
              />
            </div>
            <div className="mb-3">
              <label htmlFor="msg-student-body" className="form-label small fw-bold text-dark">
                {tx('Message Content', 'نص الرسالة')} <span className="text-danger">*</span>
              </label>
              <textarea
                id="msg-student-body"
                className="form-control"
                rows={4}
                placeholder={tx('Type your message to the student regarding their payment proof…', 'اكتب رسالتك للطالب بخصوص إثبات الدفع الخاص به…')}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                required
                autoFocus
              />
              <div className="form-text small text-muted">
                {tx("This message will be recorded in the payment audit history and immediately delivered to the student's notification center.", 'سيتم تسجيل هذه الرسالة في سجل تدقيق الدفع وإرسالها فوراً إلى مركز إشعارات الطالب.')}
              </div>
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setMessagingProof(null)}
                disabled={messageLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={messageLoading || !messageBody.trim()}
              >
                {messageLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                    {tx('Sending…', 'جارٍ الإرسال…')}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-paper-plane me-1"></i> {tx('Send Message', 'إرسال الرسالة')}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* RECEIVING SETTINGS CONFIG MODAL */}
      {showSettingsModal && (
        <Modal
          isOpen={showSettingsModal}
          title={tx('Manual Payment Receiving Accounts Configuration', 'إعدادات حسابات استلام المدفوعات اليدوية')}
          onClose={() => setShowSettingsModal(false)}
          size="lg"
        >
          {settingsLoading ? (
            <LoadingState label={tx('Loading payment configuration…', 'جارٍ تحميل إعدادات الدفع…')} />
          ) : settings ? (
            <form onSubmit={handleSaveSettings}>
              {settingsError && <div className="alert alert-danger small p-2 mb-3">{settingsError}</div>}

              {/* Vodafone Cash Settings */}
              <div className="card p-3 mb-3 bg-light border">
                <h6 className="fw-bold text-dark d-flex align-items-center gap-2 mb-3">
                  <i className="fa-solid fa-mobile-screen-button text-danger"></i>
                  {tx('Vodafone Cash Wallet Configuration', 'إعدادات محفظة فودافون كاش')}
                </h6>
                <div className="row g-2 mb-2">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-dark">{tx('Receiving Wallet Number', 'رقم محفظة الاستلام')}</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={settings.vodafoneCash?.walletNumber || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          vodafoneCash: { ...prev.vodafoneCash, walletNumber: e.target.value },
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-dark">{tx('Account Beneficiary Name', 'اسم صاحب الحساب')}</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={settings.vodafoneCash?.accountName || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          vodafoneCash: { ...prev.vodafoneCash, accountName: e.target.value },
                        }))
                      }
                      required
                    />
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold text-dark">{tx('English Instructions for Student', 'التعليمات الإنجليزية للطالب')}</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows={2}
                    value={settings.vodafoneCash?.instructionsEn || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        vodafoneCash: { ...prev.vodafoneCash, instructionsEn: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              {/* InstaPay Settings */}
              <div className="card p-3 mb-3 bg-light border">
                <h6 className="fw-bold text-dark d-flex align-items-center gap-2 mb-3" style={{ color: '#7e22ce' }}>
                  <i className="fa-solid fa-bolt"></i>
                  {tx('InstaPay Account Configuration', 'إعدادات حساب إنستاباي')}
                </h6>
                <div className="row g-2 mb-2">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-dark">{tx('InstaPay Address (IPA)', 'عنوان الدفع (IPA)')}</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={settings.instaPay?.ipaAddress || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          instaPay: { ...prev.instaPay, ipaAddress: e.target.value },
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-dark">{tx('Beneficiary Account Name', 'اسم المستفيد')}</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={settings.instaPay?.accountName || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          instaPay: { ...prev.instaPay, accountName: e.target.value },
                        }))
                      }
                      required
                    />
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold text-dark">{tx('Bank Name', 'اسم البنك')}</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={settings.instaPay?.bankName || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        instaPay: { ...prev.instaPay, bankName: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowSettingsModal(false)}
                  disabled={settingsSaving}
                >
                  {tx('Cancel', 'إلغاء')}
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={settingsSaving}>
                  {settingsSaving ? tx('Saving…', 'جارٍ الحفظ…') : tx('Save Receiving Settings', 'حفظ إعدادات الاستلام')}
                </button>
              </div>
            </form>
          ) : null}
        </Modal>
      )}
    </div>
  );
}
