import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import ConfirmModal from '../../components/common/ConfirmModal';
import LoadingState from '../../components/common/LoadingState';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import certificateService from '../../services/api/certificateService';
import programService from '../../services/api/programService';
import {
  sendFeedbackReminder,
  retryNotificationEmail,
} from '../../services/api/notificationService';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_TO_DIVISION, DIVISION_LABELS } from '../../constants/divisions';
import { CERTIFICATE_STATUS } from '../../constants/statuses';
import { PERMISSIONS, hasPermission } from '../../constants/permissions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './CertificatesPage.module.css';

export default function CertificatesPage() {
  const { user } = useAuth();
  const { tx, fmtDate, fmtDateTime, fmtNumber } = useI18n();
  const params = useParams();
  const activeDivision = params.division || ROLE_TO_DIVISION[user?.role] || 'ALL';

  const divLabel = (d) =>
    d === 'PRE_UNIVERSITY' ? tx('Pre-University', 'ما قبل الجامعي') : d === 'UNIVERSITY' ? tx('University', 'الجامعي') : (DIVISION_LABELS[d] || d);

  const [certificates, setCertificates] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [programs, setPrograms] = useState([]);

  // Detail Modal
  const [selectedCert, setSelectedCert] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Revoke Modal
  const [certToRevoke, setCertToRevoke] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState('');

  // Restore Modal
  const [certToRestore, setCertToRestore] = useState(null);
  const [restoreReason, setRestoreReason] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  // Edit Metadata Modal
  const [certToEdit, setCertToEdit] = useState(null);
  const [editNotes, setEditNotes] = useState('');
  const [editingMeta, setEditingMeta] = useState(false);
  const [editMetaError, setEditMetaError] = useState('');

  // Issue Certificate Modal State
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [eligibleList, setEligibleList] = useState([]);
  const [eligibleLoading, setEligibleLoading] = useState(false);
  const [eligibleError, setEligibleError] = useState('');
  const [selectedEvalId, setSelectedEvalId] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState('');

  // Feedback Reminder & Email Retry State
  const [sendingReminderEvalId, setSendingReminderEvalId] = useState(null);
  const [reminderFeedback, setReminderFeedback] = useState(null);
  const [retryingEmail, setRetryingEmail] = useState(false);
  const [emailRetryFeedback, setEmailRetryFeedback] = useState(null);

  // Fetch Certificates
  const fetchCertificates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await certificateService.listCertificates({
        division: activeDivision === 'ALL' ? undefined : activeDivision,
        status: statusFilter || undefined,
        program: programFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 20,
      });

      setCertificates(res.certificates || []);
      setPagination(res.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || tx('Failed to load certificates', 'تعذر تحميل الشهادات'));
    } finally {
      setLoading(false);
    }
  }, [activeDivision, statusFilter, programFilter, search, page, tx]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  // Load programs dropdown
  useEffect(() => {
    async function loadPrograms() {
      try {
        const query = activeDivision === 'ALL' ? {} : { division: activeDivision };
        const res = await programService.listPrograms(query);
        setPrograms(res.programs || []);
      } catch (err) {
        console.error('Failed to load programs for filter:', err);
      }
    }
    loadPrograms();
  }, [activeDivision]);

  // Open Detail Modal
  const handleViewDetail = async (cert) => {
    setDetailLoading(true);
    try {
      const full = await certificateService.getCertificate(cert._id);
      setSelectedCert(full);
    } catch (err) {
      alert(err.message || tx('Failed to load certificate detail', 'تعذر تحميل تفاصيل الشهادة'));
    } finally {
      setDetailLoading(false);
    }
  };

  // Download PDF
  const handleDownloadPdf = async (cert) => {
    try {
      const blob = await certificateService.downloadCertificatePdf(cert._id);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${cert.serialNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert(err.message || tx('Failed to download certificate PDF', 'تعذر تحميل ملف الشهادة PDF'));
    }
  };

  // Trigger Revoke
  const handleOpenRevoke = (cert) => {
    setCertToRevoke(cert);
    setRevokeReason('');
    setRevokeError('');
  };

  const handleConfirmRevoke = async () => {
    if (!certToRevoke) return;
    if (!revokeReason.trim()) {
      setRevokeError(tx('Revocation reason is required', 'سبب السحب / الإلغاء مطلوب'));
      return;
    }

    setRevoking(true);
    setRevokeError('');
    try {
      const res = await certificateService.revokeCertificate(certToRevoke._id, {
        reason: revokeReason.trim(),
      });
      setSuccessMessage(tx(`Certificate ${res.data?.certificate?.serialNumber} has been officially revoked.`, `تم سحب الشهادة ${res.data?.certificate?.serialNumber} رسمياً.`));
      setCertToRevoke(null);
      if (selectedCert?._id === certToRevoke._id) {
        setSelectedCert(res.data?.certificate);
      }
      fetchCertificates();
    } catch (err) {
      setRevokeError(err.message || tx('Failed to revoke certificate', 'تعذر سحب الشهادة'));
    } finally {
      setRevoking(false);
    }
  };

  // Trigger Restore
  const handleOpenRestore = (cert) => {
    setCertToRestore(cert);
    setRestoreReason('');
    setRestoreError('');
  };

  const handleConfirmRestore = async () => {
    if (!certToRestore) return;
    if (!restoreReason.trim()) {
      setRestoreError(tx('Restoration reason is required', 'سبب الاستعادة مطلوب'));
      return;
    }

    setRestoring(true);
    setRestoreError('');
    try {
      const res = await certificateService.restoreCertificate(certToRestore._id, {
        reason: restoreReason.trim(),
      });
      setSuccessMessage(tx(`Certificate ${res.data?.certificate?.serialNumber} has been officially restored to active validity.`, `تمت استعادة صلاحية الشهادة ${res.data?.certificate?.serialNumber} رسمياً.`));
      setCertToRestore(null);
      if (selectedCert?._id === certToRestore._id) {
        setSelectedCert(res.data?.certificate);
      }
      fetchCertificates();
    } catch (err) {
      setRestoreError(err.message || tx('Failed to restore certificate', 'تعذر استعادة الشهادة'));
    } finally {
      setRestoring(false);
    }
  };

  // Trigger Edit Metadata
  const handleOpenEditMeta = (cert) => {
    setCertToEdit(cert);
    setEditNotes(cert.notes || '');
    setEditMetaError('');
  };

  const handleConfirmEditMeta = async () => {
    if (!certToEdit) return;
    setEditingMeta(true);
    setEditMetaError('');
    try {
      const res = await certificateService.updateCertificateMetadata(certToEdit._id, {
        notes: editNotes.trim(),
      });
      setSuccessMessage(tx(`Certificate ${certToEdit.serialNumber} metadata updated successfully.`, `تم تحديث بيانات الشهادة ${certToEdit.serialNumber} بنجاح.`));
      setCertToEdit(null);
      if (selectedCert?._id === certToEdit._id) {
        setSelectedCert(res.data?.certificate);
      }
      fetchCertificates();
    } catch (err) {
      setEditMetaError(err.message || tx('Failed to update certificate metadata', 'تعذر تحديث بيانات الشهادة'));
    } finally {
      setEditingMeta(false);
    }
  };

  // Open Issue Certificate Modal
  const handleOpenIssueModal = async () => {
    setShowIssueModal(true);
    setSelectedEvalId('');
    setIssueError('');
    setEligibleError('');
    setReminderFeedback(null);
    setEligibleLoading(true);
    try {
      const eligible = await certificateService.getEligibleEvaluations({
        division: activeDivision === 'ALL' ? undefined : activeDivision,
      });
      setEligibleList(eligible || []);
      if (eligible && eligible.length === 1) {
        setSelectedEvalId(eligible[0]._id);
      }
    } catch (err) {
      setEligibleError(err.message || tx('Failed to load eligible student completions', 'تعذر تحميل الطلاب المؤهلين للشهادات'));
    } finally {
      setEligibleLoading(false);
    }
  };

  // Send Feedback Reminder to Student
  const handleSendFeedbackReminder = async (evalItem) => {
    if (!evalItem?.student?._id || !evalItem?.cohort?._id) return;
    try {
      setSendingReminderEvalId(evalItem._id);
      setReminderFeedback(null);
      const res = await sendFeedbackReminder({
        studentId: evalItem.student._id,
        cohortId: evalItem.cohort._id,
      });
      setReminderFeedback({
        type: 'success',
        message: res.message || tx('Feedback completion reminder sent to student.', 'تم إرسال تذكير استكمال التقييم للطالب.'),
      });
    } catch (err) {
      setReminderFeedback({
        type: 'danger',
        message: err.response?.data?.message || err.message || tx('Failed to send feedback reminder.', 'تعذر إرسال تذكير التقييم.'),
      });
    } finally {
      setSendingReminderEvalId(null);
    }
  };

  // Safe retry for failed certificate email delivery
  const handleRetryCertEmail = async () => {
    if (!selectedCert?.emailDispatch?.notificationId) return;
    try {
      setRetryingEmail(true);
      setEmailRetryFeedback(null);
      const res = await retryNotificationEmail(selectedCert.emailDispatch.notificationId);
      setEmailRetryFeedback({
        type: res.success ? 'success' : 'warning',
        message: res.message || tx('Email delivery re-attempted.', 'تمت إعادة محاولة إرسال البريد الإلكتروني.'),
      });
      const updated = await certificateService.getCertificate(selectedCert._id);
      setSelectedCert(updated);
    } catch (err) {
      setEmailRetryFeedback({
        type: 'danger',
        message: err.response?.data?.message || err.message || tx('Failed to retry email delivery.', 'تعذر إعادة إرسال البريد الإلكتروني.'),
      });
    } finally {
      setRetryingEmail(false);
    }
  };

  // Confirm and Execute Certificate Issuance
  const handleConfirmIssue = async () => {
    if (!selectedEvalId) return;
    setIssuing(true);
    setIssueError('');
    try {
      const res = await certificateService.issueCertificate(selectedEvalId);
      const serial = res.data?.certificate?.serialNumber || '';
      setSuccessMessage(tx(`Certificate ${serial} issued successfully! Official verifiable credential created.`, `تم إصدار الشهادة ${serial} بنجاح! تم إنشاء شهادة رقمية قابلة للتحقق.`));
      setShowIssueModal(false);
      setSelectedEvalId('');
      fetchCertificates();
    } catch (err) {
      setIssueError(err.message || tx('Failed to issue certificate', 'تعذر إصدار الشهادة'));
    } finally {
      setIssuing(false);
    }
  };

  const selectedEval = eligibleList.find((e) => e._id === selectedEvalId) || null;

  const stats = {
    total: pagination.total,
    issued: certificates.filter((c) => c.status === CERTIFICATE_STATUS.ISSUED || c.status === CERTIFICATE_STATUS.RESTORED).length,
    restored: certificates.filter((c) => c.status === CERTIFICATE_STATUS.RESTORED).length,
    revoked: certificates.filter((c) => c.status === CERTIFICATE_STATUS.REVOKED).length,
  };

  const columns = [
    {
      header: tx('Student', 'الطالب'),
      render: (cert) => (
        <div>
          <div className="fw-semibold text-dark">{cert.student?.fullName || tx('Student', 'طالب')}</div>
          <div className="text-muted small">{cert.student?.email}</div>
        </div>
      ),
    },
    {
      header: tx('Program & Cohort', 'البرنامج والمجموعة'),
      render: (cert) => (
        <div>
          <div className="fw-medium text-dark">{cert.program?.title}</div>
          <div className="text-muted small">
            {cert.cohort?.cohortNumber} ({divLabel(cert.division)})
          </div>
        </div>
      ),
    },
    {
      header: tx('Serial Number', 'الرقم التسلسلي'),
      render: (cert) => (
        <span className={styles.serialNumber}>
          <i className="fa-solid fa-award text-warning"></i>
          {cert.serialNumber}
        </span>
      ),
    },
    {
      header: tx('Status', 'الحالة'),
      render: (cert) => <StatusBadge status={cert.status} />,
    },
    {
      header: tx('Issued Date', 'تاريخ الإصدار'),
      render: (cert) => (
        <span className="small text-secondary">
          {fmtDate(cert.issuedAt)}
        </span>
      ),
    },
    {
      header: tx('Actions', 'الإجراءات'),
      render: (cert) => (
        <div className={styles.actionsCell}>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm py-0 px-2"
            onClick={() => handleViewDetail(cert)}
            id={`btn-view-cert-${cert._id}`}
            title={tx('View Details', 'عرض التفاصيل')}
          >
            <i className="fa-solid fa-eye me-1"></i> {tx('Details', 'التفاصيل')}
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm py-0 px-2"
            onClick={() => handleDownloadPdf(cert)}
            id={`btn-pdf-cert-${cert._id}`}
            title={tx('Download PDF', 'تحميل PDF')}
          >
            <i className="fa-solid fa-file-pdf text-danger me-1"></i> PDF
          </button>
          <Link
            to={`/verify/${cert.verificationToken}`}
            target="_blank"
            className="btn btn-outline-info btn-sm py-0 px-2"
            id={`btn-verify-cert-${cert._id}`}
            title={tx('Open Public Verification Page', 'فتح صفحة التحقق العامة')}
          >
            <i className="fa-solid fa-shield-halved me-1"></i> {tx('Verify', 'تحقق')}
          </Link>
          {hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm py-0 px-2"
              onClick={() => handleOpenEditMeta(cert)}
              id={`btn-edit-cert-${cert._id}`}
              title={tx('Edit Permitted Metadata', 'تعديل الملاحظات الإدارية')}
            >
              <i className="fa-solid fa-pen-to-square me-1"></i> {tx('Edit', 'تعديل')}
            </button>
          )}
          {(cert.status === CERTIFICATE_STATUS.ISSUED || cert.status === CERTIFICATE_STATUS.RESTORED) && hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm py-0 px-2"
              onClick={() => handleOpenRevoke(cert)}
              id={`btn-revoke-cert-${cert._id}`}
              title={tx('Revoke Certificate', 'سحب الشهادة')}
            >
              <i className="fa-solid fa-ban me-1"></i> {tx('Revoke', 'سحب')}
            </button>
          )}
          {cert.status === CERTIFICATE_STATUS.REVOKED && hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
            <button
              type="button"
              className="btn btn-outline-success btn-sm py-0 px-2"
              onClick={() => handleOpenRestore(cert)}
              id={`btn-restore-cert-${cert._id}`}
              title={tx('Restore Mistakenly Revoked Certificate', 'استعادة شهادة مسحوبة')}
            >
              <i className="fa-solid fa-rotate-left me-1"></i> {tx('Restore', 'استعادة')}
            </button>
          )}
        </div>
      ),
    },
  ];

  const divisionTitle =
    activeDivision === 'ALL'
      ? tx('All Divisions', 'جميع القطاعات')
      : divLabel(activeDivision);

  return (
    <div className={styles.container}>
      <PageHeader
        title={tx(`${divisionTitle} Certificates`, `شهادات ${divisionTitle}`)}
        subtitle={tx('Manage, verify, and revoke institutional certificates of completion. Every credential possesses an append-only audit trail and public verification token.', 'إدارة والتحقق من وسحب شهادات إتمام البرامج المعتمدة. كل شهادة مزودة بسجل تدقيق ورمز تحقق عام.')}
        actions={
          <div className="d-flex align-items-center gap-2">
            {hasPermission(user, PERMISSIONS.NOTIFICATIONS_VIEW) && (
              <Link
                to={activeDivision && activeDivision !== 'ALL' ? `/admin/${activeDivision}/notifications?template=certificate` : '/admin/notifications?template=certificate'}
                className="btn btn-outline-primary d-flex align-items-center gap-2"
                id="btn-notify-certificate-readiness"
                title={tx('Send Certificate Notification Announcement', 'إرسال إشعار جاهزية الشهادات')}
              >
                <i className="fa-solid fa-bullhorn"></i>
                <span>{tx('Notify Students', 'إشعار الطلاب')}</span>
              </Link>
            )}
            {hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
              <button
                type="button"
                className="btn btn-primary d-flex align-items-center gap-2"
                id="btn-open-issue-certificate"
                onClick={handleOpenIssueModal}
                title={tx('Issue Official Certificate', 'إصدار شهادة رسمية')}
              >
                <i className="fa-solid fa-award"></i>
                <span>{tx('Issue Certificate', 'إصدار شهادة')}</span>
              </button>
            )}
          </div>
        }
      />

      {successMessage && (
        <div className="alert alert-success d-flex align-items-center justify-content-between p-3" role="alert">
          <div>
            <i className="fa-solid fa-circle-check me-2"></i>
            {successMessage}
          </div>
          <button type="button" className="btn-close" onClick={() => setSuccessMessage('')}></button>
        </div>
      )}

      {/* STAT CARDS */}
      <div className={styles.statsGrid}>
        <StatCard label={tx('Total Certificates', 'إجمالي الشهادات')} value={fmtNumber(stats.total)} icon="fa-certificate" tone="blue" helper={tx('Issued academic credentials', 'الشهادات الأكاديمية الصادرة')} />
        <StatCard label={tx('Active / Valid', 'النشطة / السارية')} value={fmtNumber(stats.issued)} icon="fa-circle-check" tone="teal" helper={tx('Fully verifiable credentials', 'شهادات قابلة للتحقق بالكامل')} />
        <StatCard label={tx('Restored', 'المستعادة')} value={fmtNumber(stats.restored)} icon="fa-rotate-left" tone="gold" helper={tx('Restored validity records', 'الشهادات المستعادة صلاحيتها')} />
        <StatCard label={tx('Revoked', 'المسحوبة')} value={fmtNumber(stats.revoked)} icon="fa-ban" tone={stats.revoked > 0 ? "coral" : "default"} helper={tx('Terminated credentials', 'الشهادات الملغاة')} />
      </div>

      {/* TOOLBAR */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <i className={`fa-solid fa-magnifying-glass ${styles.searchIcon}`} aria-hidden="true"></i>
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder={tx('Search by serial number, student name, email, or token...', 'ابحث بالرقم التسلسلي أو اسم الطالب أو البريد أو الرمز...')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            id="input-search-certificates"
          />
        </div>

        <div className={styles.filters}>
          <select
            className={styles.selectInput}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            id="select-cert-status"
          >
            <option value="">{tx('All Statuses', 'جميع الحالات')}</option>
            <option value={CERTIFICATE_STATUS.ISSUED}>{tx('Issued (Valid)', 'صادرة (سارية)')}</option>
            <option value={CERTIFICATE_STATUS.RESTORED}>{tx('Restored (Valid)', 'مستعادة (سارية)')}</option>
            <option value={CERTIFICATE_STATUS.REVOKED}>{tx('Revoked', 'مسحوبة')}</option>
          </select>

          <select
            className={styles.selectInput}
            value={programFilter}
            onChange={(e) => {
              setProgramFilter(e.target.value);
              setPage(1);
            }}
            id="select-cert-program"
          >
            <option value="">{tx('All Programs', 'جميع البرامج')}</option>
            {programs.map((p) => (
              <option key={p._id} value={p._id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* CERTIFICATES TABLE */}
      {loading ? (
        <LoadingState message={tx('Loading certificates...', 'جارٍ تحميل الشهادات...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchCertificates} />
      ) : certificates.length === 0 ? (
        <EmptyState
          title={tx('No Certificates Found', 'لا توجد شهادات')}
          message={tx('No institutional certificates match your selected filters. Issue certificates from qualifying PASS cohort evaluations.', 'لا توجد شهادات تطابق الفلاتر المحددة. يمكن إصدار الشهادات للطلاب المجتازين للتقييم.')}
        />
      ) : (
        <DataTable
          columns={columns}
          data={certificates}
          pagination={pagination}
          onPageChange={(p) => setPage(p)}
          id="table-certificates"
        />
      )}

      {/* CERTIFICATE DETAIL MODAL */}
      {selectedCert && (
        <Modal
          isOpen={Boolean(selectedCert)}
          onClose={() => setSelectedCert(null)}
          title={tx(`Certificate Credential — ${selectedCert.serialNumber}`, `بيانات الشهادة — ${selectedCert.serialNumber}`)}
          size="lg"
        >
          {selectedCert.status === CERTIFICATE_STATUS.REVOKED && (
            <div className={styles.revokedBanner}>
              <div className="fw-bold d-flex align-items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation"></i>
                {tx('THIS CERTIFICATE HAS BEEN OFFICIALLY REVOKED', 'تم سحب هذه الشهادة رسمياً')}
              </div>
              <div className="small">
                <strong>{tx('Revocation Date:', 'تاريخ السحب:')}</strong> {fmtDateTime(selectedCert.revokedAt)}
              </div>
              {selectedCert.revokedBy && (
                <div className="small">
                  <strong>{tx('Revoked By:', 'سُحبت بواسطة:')}</strong> {selectedCert.revokedBy.fullName} ({selectedCert.revokedBy.role})
                </div>
              )}
              {selectedCert.revocationReason && (
                <div className="small">
                  <strong>{tx('Reason:', 'السبب:')}</strong> {selectedCert.revocationReason}
                </div>
              )}
            </div>
          )}

          {selectedCert.status === CERTIFICATE_STATUS.RESTORED && (
            <div className="alert alert-success d-flex align-items-center gap-2 mb-3">
              <i className="fa-solid fa-rotate-left fa-lg"></i>
              <div>
                <div className="fw-bold">{tx('THIS CERTIFICATE HAS BEEN OFFICIALLY RESTORED', 'تمت استعادة صلاحية هذه الشهادة رسمياً')}</div>
                {selectedCert.restoredAt && (
                  <div className="small">
                    <strong>{tx('Restored Date:', 'تاريخ الاستعادة:')}</strong> {fmtDateTime(selectedCert.restoredAt)}
                  </div>
                )}
                {selectedCert.restoredBy && (
                  <div className="small">
                    <strong>{tx('Restored By:', 'أُعيدت بواسطة:')}</strong> {selectedCert.restoredBy.fullName} ({selectedCert.restoredBy.role})
                  </div>
                )}
                {selectedCert.restoreReason && (
                  <div className="small">
                    <strong>{tx('Reason:', 'السبب:')}</strong> {selectedCert.restoreReason}
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedCert.notes && (
            <div className="alert alert-secondary py-2 small mb-3">
              <i className="fa-solid fa-note-sticky me-1"></i>
              <strong>{tx('Administrative Notes:', 'ملاحظات إدارية:')}</strong> {selectedCert.notes}
            </div>
          )}

          <div className={styles.detailCard}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className={styles.serialNumber}>
                <i className="fa-solid fa-award text-warning"></i>
                {selectedCert.serialNumber}
              </span>
              <StatusBadge status={selectedCert.status} />
            </div>

            <div className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{tx('Student', 'الطالب')}</span>
                <span className={styles.detailValue}>{selectedCert.student?.fullName}</span>
                <span className="text-muted small">{selectedCert.student?.email}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{tx('Program', 'البرنامج')}</span>
                <span className={styles.detailValue}>{selectedCert.program?.title}</span>
                <span className="text-muted small">{divLabel(selectedCert.division)}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{tx('Cohort', 'المجموعة')}</span>
                <span className={styles.detailValue}>{selectedCert.cohort?.cohortNumber}</span>
                <span className="text-muted small">{selectedCert.cohort?.name}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailLabel}>{tx('Issued On', 'تاريخ الإصدار')}</span>
                <span className={styles.detailValue}>{fmtDate(selectedCert.issuedAt)}</span>
                {selectedCert.issuedBy && (
                  <span className="text-muted small">{tx('by', 'بواسطة')} {selectedCert.issuedBy.fullName}</span>
                )}
              </div>
            </div>
          </div>

          {/* REVOCATION & RESTORATION AUDIT TIMELINE */}
          {selectedCert.revocationHistory && selectedCert.revocationHistory.length > 0 && (
            <div className={styles.detailCard}>
              <h6 className="fw-bold text-dark mb-2 d-flex align-items-center gap-2">
                <i className="fa-solid fa-clock-rotate-left text-primary"></i>
                <span>{tx('Credential Audit & Lifecycle History', 'سجل تدقيق الشهادة ودورة حياتها')}</span>
              </h6>
              <div className="d-flex flex-column gap-2">
                {selectedCert.revocationHistory.map((rev, idx) => (
                  <div key={idx} className="p-2 border rounded bg-light small">
                    <div className="d-flex justify-content-between text-danger fw-semibold">
                      <span><i className="fa-solid fa-ban me-1"></i> {tx(`Revocation Event #${idx + 1}`, `واقعة سحب #${idx + 1}`)}</span>
                      <span>{fmtDateTime(rev.revokedAt)}</span>
                    </div>
                    <div><strong>{tx('Reason:', 'السبب:')}</strong> {rev.reason}</div>
                    {rev.revokedBy && <div className="text-muted">{tx('By:', 'بواسطة:')} {rev.revokedBy?.fullName || rev.revokedBy}</div>}
                    {rev.restoredAt && (
                      <div className="mt-2 pt-2 border-top text-success">
                        <div className="fw-semibold"><i className="fa-solid fa-rotate-left me-1"></i> {tx('Restored:', 'أُعيدت:')} {fmtDateTime(rev.restoredAt)}</div>
                        <div><strong>{tx('Reason:', 'السبب:')}</strong> {rev.restoreReason}</div>
                        {rev.restoredBy && <div className="text-muted">{tx('By:', 'بواسطة:')} {rev.restoredBy?.fullName || rev.restoredBy}</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EVALUATION METRICS */}
          {selectedCert.evaluation && (
            <div className={styles.detailCard}>
              <h6 className="fw-bold text-dark mb-2">{tx('Qualifying Learning Outcome Metrics', 'مؤشرات التأهيل ونتائج التعلّم')}</h6>
              <div className={styles.detailGrid}>
                <div className={styles.detailItem}>
                  <span className={styles.detailLabel}>{tx('Attendance Rate', 'نسبة الحضور')}</span>
                  <span className="text-success fw-bold">{selectedCert.evaluation.attendanceRate}%</span>
                </div>
                <div className={styles.detailItem}>
                  <span className={styles.detailLabel}>{tx('Average Score', 'متوسط الدرجة')}</span>
                  <span className="text-success fw-bold">{selectedCert.evaluation.averageScore}%</span>
                </div>
                <div className={styles.detailItem}>
                  <span className={styles.detailLabel}>{tx('Outcome Status', 'حالة النتيجة')}</span>
                  <StatusBadge status={selectedCert.evaluation.outcome} />
                </div>
              </div>
              <div className="text-muted small mt-2">
                <strong>{tx('Determination:', 'الأساس:')}</strong> {selectedCert.evaluation.outcomeReason}
              </div>
            </div>
          )}

          {/* PUBLIC VERIFICATION CREDENTIALS */}
          <div className={styles.detailCard}>
            <h6 className="fw-bold text-dark mb-2">{tx('Public Verification Credentials', 'بيانات التحقق العام')}</h6>
            <div className="mb-2">
              <span className={styles.detailLabel}>{tx('Tamper-Evident Verification Token', 'رمز التحقق المحمي')}</span>
              <div className={styles.tokenBox}>
                <span>{selectedCert.verificationToken}</span>
              </div>
            </div>

            <div className="d-flex align-items-center gap-2 mt-3">
              <Link
                to={`/verify/${selectedCert.verificationToken}`}
                target="_blank"
                className="btn btn-outline-info btn-sm"
              >
                <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> {tx('Open Verification Link', 'فتح رابط التحقق')}
              </Link>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => {
                  const url = `${window.location.origin}/verify/${selectedCert.verificationToken}`;
                  navigator.clipboard.writeText(url);
                  alert(tx('Verification link copied to clipboard!', 'تم نسخ رابط التحقق!'));
                }}
              >
                <i className="fa-solid fa-copy me-1"></i> {tx('Copy Link', 'نسخ الرابط')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm ms-auto"
                onClick={() => handleDownloadPdf(selectedCert)}
              >
                <i className="fa-solid fa-file-pdf me-1"></i> {tx('Download PDF', 'تحميل PDF')}
              </button>
            </div>
          </div>

          {/* OFFICIAL EMAIL DISPATCH STATUS */}
          {selectedCert.emailDispatch && (
            <div className={styles.detailCard}>
              <h6 className="fw-bold text-dark mb-2 d-flex align-items-center justify-content-between">
                <span>{tx('Official Email Dispatch', 'إرسال البريد الرسمي')}</span>
                {selectedCert.emailDispatch.sent ? (
                  <span className="badge bg-success-subtle text-success border border-success-subtle">
                    <i className="fa-solid fa-check me-1" /> {tx('Delivered via SMTP', 'تم التسليم عبر SMTP')}
                  </span>
                ) : selectedCert.emailDispatch.error ? (
                  <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                    <i className="fa-solid fa-triangle-exclamation me-1" /> {tx('Delivery Failed', 'فشل التسليم')}
                  </span>
                ) : (
                  <span className="badge bg-secondary-subtle text-secondary border border-secondary-subtle">
                    {tx('In-App Only', 'داخل التطبيق فقط')}
                  </span>
                )}
              </h6>
              {selectedCert.emailDispatch.sent && selectedCert.emailDispatch.sentAt && (
                <div className="small text-muted mb-2">
                  {tx('Dispatched:', 'تاريخ الإرسال:')} {fmtDateTime(selectedCert.emailDispatch.sentAt)}
                </div>
              )}
              {selectedCert.emailDispatch.error && (
                <div className="alert alert-danger py-2 small mb-2">
                  <strong>{tx('SMTP Error:', 'خطأ البريد:')}</strong> {selectedCert.emailDispatch.error}
                </div>
              )}
              {emailRetryFeedback && (
                <div className={`alert alert-${emailRetryFeedback.type} py-2 small mb-2`}>
                  {emailRetryFeedback.message}
                </div>
              )}
              {!selectedCert.emailDispatch.sent && selectedCert.emailDispatch.notificationId && (
                <button
                  type="button"
                  className="btn btn-outline-warning btn-sm"
                  disabled={retryingEmail}
                  onClick={handleRetryCertEmail}
                  id="btn-retry-cert-email"
                >
                  {retryingEmail ? (
                    <i className="fa-solid fa-spinner fa-spin me-1" />
                  ) : (
                    <i className="fa-solid fa-rotate-right me-1" />
                  )}
                  {tx('Retry Certificate Email Delivery', 'إعادة محاولة إرسال الشهادة بالبريد')}
                </button>
              )}
            </div>
          )}

          <div className="d-flex justify-content-end gap-2 mt-3">
            {hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => handleOpenEditMeta(selectedCert)}
              >
                <i className="fa-solid fa-pen-to-square me-1"></i> {tx('Edit Metadata', 'تعديل الملاحظات')}
              </button>
            )}
            {(selectedCert.status === CERTIFICATE_STATUS.ISSUED || selectedCert.status === CERTIFICATE_STATUS.RESTORED) && hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => handleOpenRevoke(selectedCert)}
              >
                <i className="fa-solid fa-ban me-1"></i> {tx('Revoke Certificate', 'سحب الشهادة')}
              </button>
            )}
            {selectedCert.status === CERTIFICATE_STATUS.REVOKED && hasPermission(user, PERMISSIONS.CERTIFICATES_MANAGE) && (
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={() => handleOpenRestore(selectedCert)}
              >
                <i className="fa-solid fa-rotate-left me-1"></i> {tx('Restore Certificate', 'استعادة الشهادة')}
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedCert(null)}>
              {tx('Close', 'إغلاق')}
            </button>
          </div>
        </Modal>
      )}

      {/* REVOKE REASON MODAL */}
      {certToRevoke && (
        <Modal
          isOpen={Boolean(certToRevoke)}
          onClose={() => {
            setCertToRevoke(null);
            setRevokeReason('');
            setRevokeError('');
          }}
          title={tx(`Revoke Certificate — ${certToRevoke.serialNumber}`, `سحب الشهادة — ${certToRevoke.serialNumber}`)}
          size="md"
        >
          <div className="alert alert-danger small d-flex align-items-center gap-2 mb-3">
            <i className="fa-solid fa-triangle-exclamation fa-lg"></i>
            <div>
              <strong>{tx('Administrative Revocation:', 'سحب إداري:')}</strong>{' '}
              {tx(
                'Revoking sets this certificate status to REVOKED and flags the public verification credential. If revoked mistakenly, authorized administrators may restore it.',
                'يؤدي السحب إلى تغيير حالة الشهادة إلى ملغاة وتحديث صفحة التحقق العامة. ويمكن للمسؤولين المخولين استعادتها إذا تم السحب بالخطأ.'
              )}
            </div>
          </div>

          {revokeError && <div className="alert alert-danger py-2 small mb-3">{revokeError}</div>}

          <div className="mb-3">
            <label className="form-label fw-semibold small text-dark">
              {tx('Reason for Revocation', 'سبب السحب')} <span className="text-danger">*</span>
            </label>
            <textarea
              className="form-control"
              rows={3}
              placeholder={tx('e.g. Disciplinary breach, falsified attendance record, administrative reissue...', 'مثال: مخالفة انضباطية، تزوير سجل حضور، إعادة إصدار إدارية...')}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              id="input-revoke-reason"
            />
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setCertToRevoke(null)}
              disabled={revoking}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={handleConfirmRevoke}
              disabled={revoking || !revokeReason.trim()}
              id="btn-confirm-revoke"
            >
              {revoking ? tx('Revoking...', 'جارٍ السحب...') : tx('Confirm Revocation', 'تأكيد السحب')}
            </button>
          </div>
        </Modal>
      )}

      {/* RESTORE CERTIFICATE MODAL */}
      {certToRestore && (
        <Modal
          isOpen={Boolean(certToRestore)}
          onClose={() => {
            setCertToRestore(null);
            setRestoreReason('');
            setRestoreError('');
          }}
          title={tx(`Restore Certificate — ${certToRestore.serialNumber}`, `استعادة الشهادة — ${certToRestore.serialNumber}`)}
          size="md"
        >
          <div className="alert alert-warning small d-flex align-items-center gap-2 mb-3">
            <i className="fa-solid fa-rotate-left fa-lg"></i>
            <div>
              <strong>{tx('Credential Restoration:', 'استعادة الشهادة:')}</strong>{' '}
              {tx(
                'Restoring this certificate will return its status to RESTORED (Active & Valid). The complete revocation and restoration history remains permanently preserved and auditable.',
                'ستعيد الاستعادة حالة الشهادة إلى سارية ونشطة، مع الاحتفاظ بسجل السحب والاستعادة بالكامل للتدقيق.'
              )}
            </div>
          </div>

          {restoreError && <div className="alert alert-danger py-2 small mb-3">{restoreError}</div>}

          <div className="mb-3">
            <label className="form-label fw-semibold small text-dark">
              {tx('Reason for Restoration', 'سبب الاستعادة')} <span className="text-danger">*</span>
            </label>
            <textarea
              className="form-control"
              rows={3}
              placeholder={tx('e.g. Administrative error corrected, disciplinary appeal approved, credential re-validated...', 'مثال: تصحيح خطأ إداري، قبول التماس، إعادة اعتماد الشهادة...')}
              value={restoreReason}
              onChange={(e) => setRestoreReason(e.target.value)}
              id="input-restore-reason"
            />
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setCertToRestore(null)}
              disabled={restoring}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={handleConfirmRestore}
              disabled={restoring || !restoreReason.trim()}
              id="btn-confirm-restore"
            >
              {restoring ? tx('Restoring...', 'جارٍ الاستعادة...') : tx('Confirm Restoration', 'تأكيد الاستعادة')}
            </button>
          </div>
        </Modal>
      )}

      {/* EDIT METADATA MODAL */}
      {certToEdit && (
        <Modal
          isOpen={Boolean(certToEdit)}
          onClose={() => {
            setCertToEdit(null);
            setEditNotes('');
            setEditMetaError('');
          }}
          title={tx(`Edit Certificate Metadata — ${certToEdit.serialNumber}`, `تعديل ملاحظات الشهادة — ${certToEdit.serialNumber}`)}
          size="md"
        >
          <div className="alert alert-info small d-flex align-items-center gap-2 mb-3">
            <i className="fa-solid fa-circle-info fa-lg"></i>
            <div>
              <strong>{tx('Controlled Metadata:', 'بيانات محكومة:')}</strong>{' '}
              {tx(
                'Serial numbers and cryptographic verification keys are immutable. You may attach administrative notes, corrections, or institutional remarks.',
                'الأرقام التسلسلية ورموز التحقق غير قابلة للتعديل. يمكنك فقط إرفاق ملاحظات إدارية أو تصحيحات.'
              )}
            </div>
          </div>

          {editMetaError && <div className="alert alert-danger py-2 small mb-3">{editMetaError}</div>}

          <div className="mb-3">
            <label className="form-label fw-semibold small text-dark">
              {tx('Administrative Notes & Remarks', 'الملاحظات الإدارية')}
            </label>
            <textarea
              className="form-control"
              rows={4}
              placeholder={tx('Add institutional notes or corrections...', 'أضف ملاحظات إدارية أو توضيحات...')}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              id="input-cert-notes"
            />
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setCertToEdit(null)}
              disabled={editingMeta}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleConfirmEditMeta}
              disabled={editingMeta}
              id="btn-confirm-edit-meta"
            >
              {editingMeta ? tx('Saving...', 'جارٍ الحفظ...') : tx('Save Metadata', 'حفظ الملاحظات')}
            </button>
          </div>
        </Modal>
      )}

      {/* ISSUE CERTIFICATE MODAL */}
      {showIssueModal && (
        <Modal
          isOpen={showIssueModal}
          onClose={() => {
            if (!issuing) {
              setShowIssueModal(false);
              setSelectedEvalId('');
            }
          }}
          title={tx('Issue Official Certificate', 'إصدار شهادة رسمية')}
          size="lg"
        >
          <div className="mb-3 text-secondary small">
            {tx(
              'Issue an institutional, verifiable Egyptian Space Agency Certificate of Completion. The selected student must have successfully completed and passed their program evaluation.',
              'إصدار شهادة إتمام رسمية قابلة للتحقق من أكاديمية وكالة الفضاء المصرية. يجب أن يكون الطالب قد اجتاز تقييم البرنامج بنجاح.'
            )}
          </div>

          {eligibleLoading ? (
            <LoadingState message={tx('Loading eligible student completions...', 'جارٍ تحميل الطلاب المؤهلين لإصدار الشهادات...')} />
          ) : eligibleError ? (
            <div className="alert alert-danger py-2 small mb-3">{eligibleError}</div>
          ) : eligibleList.length === 0 ? (
            <div className="alert alert-info d-flex align-items-center gap-2 py-3">
              <i className="fa-solid fa-circle-info fa-lg"></i>
              <div>
                <strong>{tx('No Unissued Eligible Candidates Found:', 'لا يوجد مرشحون مؤهلون بدون شهادات:')}</strong>{' '}
                {tx(
                  `All students who have passed cohort evaluations in ${divisionTitle} already possess active certificates, or no cohort evaluations have been completed yet.`,
                  `جميع الطلاب المجتازين في ${divisionTitle} لديهم شهادات صادرة بالفعل، أو لم تكتمل تقييمات المجموعات بعد.`
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-3">
                <label className="form-label fw-semibold text-dark small">
                  {tx('Select Eligible Candidate / Completion', 'اختر الطالب المؤهل')} <span className="text-danger">*</span>
                </label>
                <select
                  className="form-select"
                  id="select-eligible-completion"
                  value={selectedEvalId}
                  onChange={(e) => {
                    setSelectedEvalId(e.target.value);
                    setIssueError('');
                  }}
                  disabled={issuing}
                >
                  <option value="">{tx(`-- Choose an eligible completion (${eligibleList.length} candidate${eligibleList.length === 1 ? '' : 's'} available) --`, `-- اختر مرشحاً مؤهلاً (${eligibleList.length} متاح) --`)}</option>
                  {eligibleList.map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.student?.fullName || tx('Student', 'طالب')} ({e.student?.email}) — {e.program?.title} [{e.cohort?.cohortNumber}] · {tx('Score:', 'الدرجة:')} {e.averageScore}%
                    </option>
                  ))}
                </select>
              </div>

              {selectedEval && (
                <div className="card border bg-light p-3 mb-3">
                  <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-award text-warning"></i>
                    <span>{tx('Credential Verification Summary', 'ملخص التحقق من الأهلية')}</span>
                  </h6>
                  <div className="row g-3 small">
                    <div className="col-sm-6">
                      <div className="text-secondary fw-semibold">{tx('Student:', 'الطالب:')}</div>
                      <div className="fw-bold text-dark">{selectedEval.student?.fullName}</div>
                      <div className="text-muted">{selectedEval.student?.email}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary fw-semibold">{tx('Program:', 'البرنامج:')}</div>
                      <div className="fw-bold text-dark">{selectedEval.program?.title}</div>
                      <div className="text-muted">{tx('Division:', 'القطاع:')} {divLabel(selectedEval.division)} · {tx('Level:', 'المستوى:')} {selectedEval.program?.level}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary fw-semibold">{tx('Cohort & Delivery:', 'المجموعة:')}</div>
                      <div className="fw-bold text-dark">{selectedEval.cohort?.cohortNumber}</div>
                      <div className="text-muted">{selectedEval.cohort?.name}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary fw-semibold">{tx('Completion & Eligibility:', 'الإتمام والأهلية:')}</div>
                      <div className="d-flex align-items-center gap-2 mt-1">
                        <span className="badge bg-success">{tx('PASS', 'اجتاز')}</span>
                        <span className="text-dark fw-medium">{tx('Score:', 'الدرجة:')} {selectedEval.averageScore}%</span>
                        <span className="text-secondary">{tx('Attendance:', 'الحضور:')} {selectedEval.attendanceRate}%</span>
                      </div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary fw-semibold">{tx('Program Feedback:', 'تقييم البرنامج:')}</div>
                      <div className="d-flex align-items-center gap-2 mt-1 flex-wrap">
                        {selectedEval.feedbackCompleted ? (
                          <span className="badge bg-success-subtle text-success border border-success-subtle">
                            <i className="fa-solid fa-check me-1" />
                            {tx('Completed', 'مكتمل')} {selectedEval.feedbackSubmittedAt ? `(${fmtDate(selectedEval.feedbackSubmittedAt)})` : ''}
                          </span>
                        ) : (
                          <>
                            <span className="badge bg-warning-subtle text-warning border border-warning-subtle">
                              <i className="fa-solid fa-clock me-1" />
                              {tx('Feedback Pending', 'التقييم معلق')}
                            </span>
                            <button
                              type="button"
                              className="btn btn-outline-warning btn-sm py-0 px-2"
                              style={{ fontSize: '0.75rem' }}
                              onClick={() => handleSendFeedbackReminder(selectedEval)}
                              disabled={sendingReminderEvalId === selectedEval._id}
                              title={tx('Send personalized feedback completion reminder to student', 'إرسال تذكير للطالب لاستكمال التقييم')}
                            >
                              {sendingReminderEvalId === selectedEval._id ? (
                                <i className="fa-solid fa-spinner fa-spin me-1" />
                              ) : (
                                <i className="fa-solid fa-bell me-1" />
                              )}
                              {tx('Send Reminder', 'إرسال تذكير')}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="col-12 pt-2 border-top">
                      <div className="text-secondary fw-semibold">{tx('Certificate Type:', 'نوع الشهادة:')}</div>
                      <div className="fw-bold text-dark d-flex align-items-center gap-2 mt-1">
                        <i className="fa-solid fa-file-shield text-info"></i>
                        <span>{tx('Official Certificate of Completion (Verifiable Institutional Credential)', 'شهادة إتمام رسمية (وثيقة مؤسسية قابلة للتحقق)')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {reminderFeedback && (
                <div className={`alert alert-${reminderFeedback.type} py-2 px-3 small mb-3`}>
                  <i
                    className={`fa-solid ${
                      reminderFeedback.type === 'success'
                        ? 'fa-circle-check text-success'
                        : 'fa-circle-exclamation text-danger'
                    } me-2`}
                  />
                  {reminderFeedback.message}
                </div>
              )}

              <div className="alert alert-warning small d-flex align-items-center gap-2 mb-3">
                <i className="fa-solid fa-shield-halved fa-lg"></i>
                <div>
                  <strong>{tx('Institutional Confirmation:', 'تأكيد مؤسسي:')}</strong>{' '}
                  {tx(
                    'Issuing this credential will assign an immutable serial number, generate tamper-evident public verification credentials, and immediately send an official notification to the student.',
                    'سيؤدي إصدار هذه الشهادة إلى تخصيص رقم تسلسلي ثابت وإنشاء رمز تحقق عام وإرسال إشعار رسمي فوري للطالب.'
                  )}
                </div>
              </div>
            </div>
          )}

          {issueError && (
            <div className="alert alert-danger py-2 small mb-3 d-flex align-items-center gap-2">
              <i className="fa-solid fa-circle-exclamation"></i>
              <div>{issueError}</div>
            </div>
          )}

          <div className="d-flex justify-content-end gap-2 pt-3 border-top">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                setShowIssueModal(false);
                setSelectedEvalId('');
              }}
              disabled={issuing}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm d-flex align-items-center gap-2"
              id="btn-confirm-issue-certificate"
              onClick={handleConfirmIssue}
              disabled={!selectedEvalId || issuing}
            >
              {issuing ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                  <span>{tx('Issuing Certificate...', 'جارٍ إصدار الشهادة...')}</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-award"></i>
                  <span>{tx('Issue Certificate', 'إصدار الشهادة')}</span>
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
