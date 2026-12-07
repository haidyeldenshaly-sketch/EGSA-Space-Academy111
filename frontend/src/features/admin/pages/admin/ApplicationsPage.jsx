import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterBar from '../../components/common/FilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import ConfirmModal from '../../components/common/ConfirmModal';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import adminService from '../../services/api/adminService';
import programService from '../../services/api/programService';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISIONS, DIVISION_LABELS, ROLE_TO_DIVISION } from '../../constants/divisions';
import { APPLICATION_STATUS, PAYMENT_METHOD } from '../../constants/statuses';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './ApplicationsPage.module.css';

const buildDecisionConfig = (tx) => ({
  ACCEPT: {
    decision: 'ACCEPT',
    title: tx('Accept Application', 'قبول الطلب'),
    targetStatus: 'ELIGIBLE_PAYMENT_PENDING',
    confirmText: tx('Accept & Grant Eligibility', 'قبول ومنح الأهلية'),
    confirmTone: 'success',
    icon: 'fa-check-circle',
    description: tx(
      'Accepting this application will transition its status to Eligible (Payment Pending). The applicant will be notified to proceed with payment and enrollment.',
      'سيؤدي قبول هذا الطلب إلى نقل حالته إلى مؤهل (بانتظار الدفع). سيتم إشعار المتقدم لمتابعة الدفع والتسجيل.'
    ),
    reasonPrompt: tx('Admission notes or criteria justification (optional):', 'ملاحظات القبول أو مبررات الاستيفاء (اختياري):'),
  },
  WAITLIST: {
    decision: 'WAITLIST',
    title: tx('Waitlist Application', 'إدراج الطلب بقائمة الانتظار'),
    targetStatus: 'WAITLISTED',
    confirmText: tx('Place on Waitlist', 'إدراج في قائمة الانتظار'),
    confirmTone: 'warning',
    icon: 'fa-clock',
    description: tx(
      'Placing this applicant on the waitlist will transition status to Waitlisted. They may be admitted later if capacity becomes available.',
      'سيؤدي إدراج هذا المتقدم في قائمة الانتظار إلى تغيير الحالة إلى قائمة الانتظار. قد يتم قبوله لاحقاً عند توفر سعة استيعابية.'
    ),
    reasonPrompt: tx('Waitlist rationale or cohort priority (optional):', 'سبب قائمة الانتظار أو أولوية الدفعة (اختياري):'),
  },
  REQUEST_INFO: {
    decision: 'REQUEST_INFO',
    title: tx('Request More Information', 'طلب معلومات إضافية'),
    targetStatus: 'NEEDS_INFORMATION',
    confirmText: tx('Request Information', 'طلب المعلومات'),
    confirmTone: 'warning',
    icon: 'fa-circle-question',
    description: tx(
      'Transition status to Needs Information. The applicant will be requested to submit additional documentation or clarifications before an admission decision is finalized.',
      'نقل الحالة إلى يتطلب معلومات. سيُطلب من المتقدم تقديم مستندات أو توضيحات إضافية قبل حسم قرار القبول.'
    ),
    reasonPrompt: tx('Specify the missing information or required documents (required):', 'حدد المعلومات الناقصة أو المستندات المطلوبة (إلزامي):'),
  },
  REJECT: {
    decision: 'REJECT',
    title: tx('Reject Application', 'رفض الطلب'),
    targetStatus: 'CANCELLED',
    confirmText: tx('Reject Application', 'رفض الطلب'),
    confirmTone: 'danger',
    icon: 'fa-ban',
    description: tx(
      'Warning: Rejecting this application transitions it to Cancelled status. Per Academy business rules, rejected applications are terminal for this workflow.',
      'تحذير: رفض هذا الطلب ينقله إلى حالة ملغي. وفقاً لقواعد الأكاديمية، تُعد الطلبات المرفوضة نهائية في هذا المسار.'
    ),
    reasonPrompt: tx('Reason for rejection (recorded in audit trail):', 'سبب الرفض (يُسجل في سجل التدقيق):'),
  },
});

export default function ApplicationsPage() {
  const { tx, fmtDate, fmtDateTime, fmtNumber, isAr } = useI18n();
  const { division: routeDivision } = useParams();
  const { user } = useAuth();

  const divLabel = (d) => {
    if (d === 'PRE_UNIVERSITY') return tx('Pre-University', 'ما قبل الجامعي');
    if (d === 'UNIVERSITY') return tx('University', 'الجامعي');
    return DIVISION_LABELS[d] || d;
  };
  const decisionBadgeLabel = (d) => {
    if (d === 'ACCEPT') return tx('ACCEPT', 'قبول');
    if (d === 'REJECT') return tx('REJECT', 'رفض');
    if (d === 'WAITLIST') return tx('WAITLIST', 'قائمة انتظار');
    if (d === 'REQUEST_INFO') return tx('REQUEST INFO', 'طلب معلومات');
    return d;
  };
  const readinessOutcomeLabel = (o) => {
    if (o === 'ELIGIBLE') return tx('ELIGIBLE', 'مؤهل');
    if (o === 'FOUNDATION_RECOMMENDED') return tx('FOUNDATION RECOMMENDED', 'موصى بمسار تأسيسي');
    if (o === 'MANUAL_REVIEW') return tx('MANUAL REVIEW', 'مراجعة يدوية');
    return o;
  };
  const currencyLabel = tx('EGP', 'ج.م');

  const STATUS_FILTER_OPTIONS = [
    { value: '', label: tx('All Statuses', 'جميع الحالات') },
    { value: APPLICATION_STATUS.SUBMITTED, label: tx('Submitted', 'تم التقديم') },
    { value: APPLICATION_STATUS.MANUAL_REVIEW, label: tx('Manual Review', 'مراجعة يدوية') },
    { value: APPLICATION_STATUS.NEEDS_INFORMATION, label: tx('Needs Information', 'يتطلب معلومات') },
    { value: APPLICATION_STATUS.ELIGIBLE_PAYMENT_PENDING, label: tx('Eligible (Payment Pending)', 'مؤهل (بانتظار الدفع)') },
    { value: APPLICATION_STATUS.WAITLISTED, label: tx('Waitlisted', 'قائمة الانتظار') },
    { value: APPLICATION_STATUS.CONFIRMED, label: tx('Confirmed', 'مؤكد') },
    { value: APPLICATION_STATUS.CANCELLED, label: tx('Cancelled / Rejected', 'ملغي / مرفوض') },
  ];

  const DIVISION_FILTER_OPTIONS = [
    { value: '', label: tx('All Divisions', 'جميع الأقسام') },
    { value: DIVISIONS.PRE_UNIVERSITY, label: tx('Pre-University', 'ما قبل الجامعي') },
    { value: DIVISIONS.UNIVERSITY, label: tx('University', 'الجامعي') },
  ];

  const DECISION_CONFIG = buildDecisionConfig(tx);

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const currentDivision = routeDivision || ROLE_TO_DIVISION[user?.role];

  const [applications, setApplications] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState(isSuperAdmin ? routeDivision || '' : currentDivision);
  const [page, setPage] = useState(1);

  // Available programs for filter
  const [availablePrograms, setAvailablePrograms] = useState([]);

  // Detail Modal State
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailApp, setDetailApp] = useState(null);
  const [detailAuditLogs, setDetailAuditLogs] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Review Note State
  const [noteInput, setNoteInput] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteError, setNoteError] = useState('');

  // Decision Modal State
  const [confirmDecision, setConfirmDecision] = useState(null); // DECISION_CONFIG entry
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionError, setDecisionError] = useState('');

  // Readiness Assessment State
  const [readinessData, setReadinessData] = useState(null);
  const [readinessHistory, setReadinessHistory] = useState([]);
  const [showReadinessConfirm, setShowReadinessConfirm] = useState(false);
  const [readinessEvaluating, setReadinessEvaluating] = useState(false);
  const [readinessError, setReadinessError] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  // Enrollment State (Phase 9)
  const [showEnrollConfirm, setShowEnrollConfirm] = useState(false);
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollSuccessMessage, setEnrollSuccessMessage] = useState('');
  const [enrollError, setEnrollError] = useState('');

  // Invoice & Payment State (Phase 10)
  const [detailEnrollment, setDetailEnrollment] = useState(null);
  const [detailInvoice, setDetailInvoice] = useState(null);
  const [showAppInvoiceModal, setShowAppInvoiceModal] = useState(false);
  const [appInvoiceDueHours, setAppInvoiceDueHours] = useState(72);
  const [appInvoiceNotes, setAppInvoiceNotes] = useState('');
  const [appInvoiceLoading, setAppInvoiceLoading] = useState(false);
  const [appInvoiceError, setAppInvoiceError] = useState('');

  const [showAppPaymentModal, setShowAppPaymentModal] = useState(false);
  const [appPaymentAmount, setAppPaymentAmount] = useState('');
  const [appPaymentMethod, setAppPaymentMethod] = useState('BANK_TRANSFER');
  const [appPaymentReference, setAppPaymentReference] = useState('');
  const [appPaymentNotes, setAppPaymentNotes] = useState('');
  const [appPaymentLoading, setAppPaymentLoading] = useState(false);
  const [appPaymentError, setAppPaymentError] = useState('');

  // Supporting Document state
  const [docBlobUrl, setDocBlobUrl] = useState(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState('');

  const handleFetchDocument = async (id) => {
    setDocLoading(true);
    setDocError('');
    if (docBlobUrl) {
      URL.revokeObjectURL(docBlobUrl);
      setDocBlobUrl(null);
    }
    try {
      const blob = await adminService.fetchApplicationDocumentBlob(id);
      const url = URL.createObjectURL(blob);
      setDocBlobUrl(url);
    } catch (err) {
      setDocError(err.message || tx('Failed to load document', 'تعذر تحميل المستند'));
    } finally {
      setDocLoading(false);
    }
  };

  // Fetch available programs for dropdown
  useEffect(() => {
    let isMounted = true;
    async function loadPrograms() {
      try {
        const activeDivision = isSuperAdmin ? divisionFilter : currentDivision;
        const params = { limit: 100 };
        if (activeDivision && activeDivision !== 'all') {
          params.division = activeDivision;
        }
        const res = await programService.list(params);
        if (isMounted) {
          setAvailablePrograms(res.data?.programs || []);
        }
      } catch (err) {
        console.error('Failed to load filter programs:', err);
      }
    }
    loadPrograms();
    return () => {
      isMounted = false;
    };
  }, [currentDivision, divisionFilter, isSuperAdmin]);

  // Fetch Applications
  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (programFilter) params.program = programFilter;

      const activeDivision = isSuperAdmin ? divisionFilter : currentDivision;
      if (activeDivision && activeDivision !== 'all') {
        params.division = activeDivision;
      }

      const res = await adminService.listApplications(activeDivision, params);
      setApplications(res.data?.applications || []);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err.message || tx('Failed to load applications', 'تعذر تحميل الطلبات'));
    } finally {
      setLoading(false);
    }
  }, [currentDivision, divisionFilter, isSuperAdmin, page, programFilter, search, statusFilter]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  // Open Detail Modal
  const handleOpenDetail = async (appId) => {
    setIsDetailOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setNoteInput('');
    setNoteError('');
    setReadinessData(null);
    setReadinessHistory([]);
    setReadinessError('');
    setShowHistory(false);
    setEnrollSuccessMessage('');
    setEnrollError('');
    try {
      const data = await adminService.getApplication(appId);
      setDetailApp(data.application);
      setDetailAuditLogs(data.auditLogs || []);
      setDetailEnrollment(data.enrollment || null);
      setDetailInvoice(data.invoice || null);
      if (data.latestReadiness) {
        setReadinessData(data.latestReadiness);
      }
      try {
        const histRes = await adminService.getReadinessHistory(appId);
        setReadinessHistory(histRes.history || []);
        if (histRes.latest) {
          setReadinessData(histRes.latest);
        }
      } catch (hErr) {
        console.warn('Could not load readiness history:', hErr.message);
      }
    } catch (err) {
      setDetailError(err.message || tx('Failed to load application details', 'تعذر تحميل تفاصيل الطلب'));
    } finally {
      setDetailLoading(false);
    }
  };

  // Run or Re-run Readiness Evaluation
  const handleExecuteReadinessEvaluation = async () => {
    if (!detailApp) return;
    setReadinessEvaluating(true);
    setReadinessError('');
    try {
      const res = await adminService.evaluateReadiness(detailApp._id);
      setReadinessData(res.readinessResult);
      setDetailApp((prev) => ({
        ...prev,
        ...res.application,
        eligibilityStatus: res.readinessResult.outcome,
        status: res.application.status,
      }));

      // Refresh readiness history and audit trail
      const histRes = await adminService.getReadinessHistory(detailApp._id);
      setReadinessHistory(histRes.history || []);

      const refreshed = await adminService.getApplication(detailApp._id);
      setDetailAuditLogs(refreshed.auditLogs || []);

      setShowReadinessConfirm(false);
      fetchApplications();
    } catch (err) {
      setReadinessError(err.message || tx('Failed to evaluate readiness', 'تعذر تقييم الجاهزية'));
    } finally {
      setReadinessEvaluating(false);
    }
  };

  // Enroll Student (Phase 9)
  const handleExecuteEnroll = async () => {
    if (!detailApp) return;
    setEnrollLoading(true);
    setEnrollError('');
    setEnrollSuccessMessage('');
    try {
      const res = await adminService.enrollApplication(detailApp._id);
      const isWaitlisted = res.enrollment?.status === 'WAITLISTED';
      const msg = isWaitlisted
        ? tx(
            `Program capacity reached (${res.capacity?.occupied}/${res.capacity?.capacity}). Student successfully placed on waiting list (Waitlist count: ${res.capacity?.waitlisted}).`,
            `تم الوصول إلى سعة البرنامج القصوى (${fmtNumber(res.capacity?.occupied)}/${fmtNumber(res.capacity?.capacity)}). تم إدراج الطالب بنجاح في قائمة الانتظار (عدد القائمة: ${fmtNumber(res.capacity?.waitlisted)}).`
          )
        : tx(
            `Seat successfully reserved! Enrollment status: ${res.enrollment?.status} (${res.capacity?.occupied}/${res.capacity?.capacity} occupied).`,
            `تم حجز المقعد بنجاح! حالة التسجيل: ${res.enrollment?.status} (${fmtNumber(res.capacity?.occupied)}/${fmtNumber(res.capacity?.capacity)} مشغول).`
          );
      setEnrollSuccessMessage(msg);
      setShowEnrollConfirm(false);

      // Re-fetch application details and audit logs
      const refreshed = await adminService.getApplication(detailApp._id);
      setDetailApp(refreshed.application);
      setDetailAuditLogs(refreshed.auditLogs || []);
      setDetailEnrollment(refreshed.enrollment || null);
      setDetailInvoice(refreshed.invoice || null);
      fetchApplications();
    } catch (err) {
      setEnrollError(err.message || tx('Failed to enroll student', 'تعذر تسجيل الطالب'));
    } finally {
      setEnrollLoading(false);
    }
  };

  // Phase 10: Generate Invoice for Detail Enrollment
  const handleAppGenerateInvoice = async () => {
    if (!detailEnrollment) return;
    setAppInvoiceLoading(true);
    setAppInvoiceError('');
    try {
      const res = await adminService.generateInvoice(detailEnrollment._id, {
        dueAtHours: Number(appInvoiceDueHours) || 72,
        notes: appInvoiceNotes.trim(),
      });
      setDetailInvoice(res.invoice);
      setShowAppInvoiceModal(false);
      setAppInvoiceNotes('');
      const refreshed = await adminService.getApplication(detailApp._id);
      setDetailAuditLogs(refreshed.auditLogs || []);
    } catch (err) {
      setAppInvoiceError(err.message || tx('Failed to generate invoice', 'تعذر إصدار الفاتورة'));
    } finally {
      setAppInvoiceLoading(false);
    }
  };

  // Phase 10: Record Payment for Detail Invoice
  const handleAppRecordPayment = async (e) => {
    e.preventDefault();
    if (!detailInvoice) return;
    const amt = Number(appPaymentAmount);
    if (isNaN(amt) || amt <= 0) {
      setAppPaymentError(tx('Payment amount must be greater than zero', 'يجب أن يكون مبلغ الدفع أكبر من صفر'));
      return;
    }
    setAppPaymentLoading(true);
    setAppPaymentError('');
    try {
      const res = await adminService.recordPayment(detailInvoice._id, {
        amount: amt,
        method: appPaymentMethod,
        reference: appPaymentReference.trim(),
        notes: appPaymentNotes.trim(),
      });
      setDetailInvoice(res.invoice);
      if (res.enrollment) {
        setDetailEnrollment(res.enrollment);
      }
      setShowAppPaymentModal(false);
      const refreshed = await adminService.getApplication(detailApp._id);
      setDetailApp(refreshed.application);
      setDetailAuditLogs(refreshed.auditLogs || []);
      fetchApplications();
    } catch (err) {
      setAppPaymentError(err.message || tx('Failed to record payment', 'تعذر تسجيل الدفع'));
    } finally {
      setAppPaymentLoading(false);
    }
  };

  // Add Review Note
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteInput.trim() || !detailApp) return;

    setNoteSubmitting(true);
    setNoteError('');
    try {
      const res = await adminService.addApplicationNote(detailApp._id, noteInput.trim());
      setDetailApp((prev) => ({
        ...prev,
        reviewNotes: res.reviewNotes || [...(prev.reviewNotes || []), res.note],
      }));
      setNoteInput('');

      // Refresh audit logs in detail
      const refreshed = await adminService.getApplication(detailApp._id);
      setDetailAuditLogs(refreshed.auditLogs || []);
    } catch (err) {
      setNoteError(err.message || tx('Failed to add review note', 'تعذر إضافة ملاحظة المراجعة'));
    } finally {
      setNoteSubmitting(false);
    }
  };

  // Trigger Decision Confirmation
  const handleInitiateDecision = (decisionKey) => {
    const config = DECISION_CONFIG[decisionKey];
    if (!config) return;
    setConfirmDecision(config);
    setDecisionReason('');
    setDecisionError('');
  };

  // Confirm Decision Execution
  const handleExecuteDecision = async () => {
    if (!confirmDecision || !detailApp) return;

    if (confirmDecision.decision === 'REQUEST_INFO' && !decisionReason.trim()) {
      setDecisionError(tx('Please specify the requested information or documents', 'يرجى تحديد المعلومات أو المستندات المطلوبة'));
      return;
    }

    setDecisionLoading(true);
    setDecisionError('');
    try {
      const res = await adminService.updateApplicationDecision(
        detailApp._id,
        confirmDecision.decision,
        decisionReason.trim()
      );

      // Update detail application state
      setDetailApp(res.application);

      // Re-fetch detail to get updated audit trail and populated records
      const refreshed = await adminService.getApplication(detailApp._id);
      setDetailApp(refreshed.application);
      setDetailAuditLogs(refreshed.auditLogs || []);

      // Close decision confirm modal
      setConfirmDecision(null);
      setDecisionReason('');

      // Refresh applications table in background
      fetchApplications();
    } catch (err) {
      setDecisionError(err.message || tx('Failed to record decision', 'تعذر تسجيل القرار'));
    } finally {
      setDecisionLoading(false);
    }
  };

  // KPI Calculations
  const totalCount = meta?.total ?? applications.length;
  const pendingCount = applications.filter((a) =>
    ['SUBMITTED', 'MANUAL_REVIEW', 'NEEDS_INFORMATION'].includes(a.status)
  ).length;
  const eligibleCount = applications.filter((a) =>
    ['ELIGIBLE_PAYMENT_PENDING', 'CONFIRMED'].includes(a.status)
  ).length;
  const waitlistOrCancelledCount = applications.filter((a) =>
    ['WAITLISTED', 'CANCELLED'].includes(a.status)
  ).length;

  // Filter configuration for FilterBar
  const filterList = [
    {
      name: 'status',
      value: statusFilter,
      onChange: (val) => {
        setStatusFilter(val);
        setPage(1);
      },
      options: STATUS_FILTER_OPTIONS,
    },
    {
      name: 'program',
      value: programFilter,
      onChange: (val) => {
        setProgramFilter(val);
        setPage(1);
      },
      options: [
        { value: '', label: tx('All Programs', 'جميع البرامج') },
        ...availablePrograms.map((p) => ({ value: p._id || p.id, label: p.title })),
      ],
    },
  ];

  if (isSuperAdmin) {
    filterList.unshift({
      name: 'division',
      value: divisionFilter,
      onChange: (val) => {
        setDivisionFilter(val);
        setProgramFilter('');
        setPage(1);
      },
      options: DIVISION_FILTER_OPTIONS,
    });
  }

  // Check if detail application is in a decided / terminal state
  const isDecidedOrTerminal =
    detailApp &&
    ['ELIGIBLE_PAYMENT_PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(
      detailApp.status
    );

  // Table Columns
  const columns = [
    {
      key: 'applicant',
      label: tx('Applicant', 'المتقدم'),
      render: (row) => {
        const student = row.student;
        const name = student?.fullName || tx('Unknown Student', 'طالب غير معروف');
        const email = student?.email || '—';
        const initials = name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);

        return (
          <div className={styles.applicantCell}>
            <div className={styles.avatar}>{initials}</div>
            <div>
              <div className={styles.applicantName}>{name}</div>
              <div className={styles.applicantEmail}>{email}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'program',
      label: tx('Program', 'البرنامج'),
      render: (row) => (
        <div>
          <div className={styles.programTitle}>{row.program?.title || tx('Unknown Program', 'برنامج غير معروف')}</div>
          <div className={styles.programDivision}>
            {divLabel(row.program?.division || row.division)}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: tx('Status', 'الحالة'),
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'decision',
      label: tx('Decision', 'القرار'),
      render: (row) => {
        if (!row.decision) {
          return <span className={styles.pendingBadge}>{tx('PENDING REVIEW', 'بانتظار المراجعة')}</span>;
        }
        return (
          <span
            className={`badge ${
              row.decision === 'ACCEPT'
                ? 'bg-success'
                : row.decision === 'REJECT'
                ? 'bg-danger'
                : 'bg-warning text-dark'
            }`}
            style={{ fontSize: '0.75rem' }}
          >
            {decisionBadgeLabel(row.decision)}
          </span>
        );
      },
    },
    {
      key: 'submittedAt',
      label: tx('Submitted Date', 'تاريخ التقديم'),
      render: (row) => {
        const date = row.submittedAt || row.createdAt;
        return date ? fmtDate(date) : '—';
      },
    },
    {
      key: 'actions',
      label: tx('Actions', 'الإجراءات'),
      align: isAr ? 'left' : 'right',
      render: (row) => (
        <div className={styles.actionBtns}>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => handleOpenDetail(row._id || row.id)}
            aria-label={`${tx('Review application for', 'مراجعة طلب')} ${row.student?.fullName || tx('student', 'الطالب')}`}
          >
            <i className="fa-solid fa-file-lines me-1" aria-hidden="true"></i> {tx('Review', 'مراجعة')}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={
          isSuperAdmin
            ? tx('All Academy Applications', 'جميع طلبات الأكاديمية')
            : `${divLabel(currentDivision)} ${tx('Applications', 'الطلبات')}`
        }
        subtitle={tx(
          'Review student submissions, inspect academic credentials, record review notes, and make admission decisions.',
          'مراجعة طلبات الطلاب، فحص المؤهلات الأكاديمية، تسجيل ملاحظات المراجعة، واتخاذ قرارات القبول.'
        )}
        badge={
          isSuperAdmin
            ? tx('SUPER ADMIN AUDIT', 'تدقيق المشرف العام')
            : `${divLabel(currentDivision)} ${tx('SCOPED', 'مقيد بالنطاق')}`
        }
      />

      {/* KPI METRIC CARDS */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconNavy}`}>
            <i className="fa-solid fa-folder-open" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Total Applications', 'إجمالي الطلبات')}</div>
            <div className={styles.summaryVal}>{fmtNumber(totalCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconWarning}`}>
            <i className="fa-solid fa-hourglass-half" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Pending Review', 'بانتظار المراجعة')}</div>
            <div className={styles.summaryVal}>{fmtNumber(pendingCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconSuccess}`}>
            <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Eligible / Confirmed', 'مؤهل / مؤكد')}</div>
            <div className={styles.summaryVal}>{fmtNumber(eligibleCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconDanger}`}>
            <i className="fa-solid fa-box-archive" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Waitlisted / Cancelled', 'قائمة الانتظار / ملغي')}</div>
            <div className={styles.summaryVal}>{fmtNumber(waitlistOrCancelledCount)}</div>
          </div>
        </div>
      </div>

      {/* CONTROLS BAR: SEARCH & FILTERS */}
      <div className={styles.controlsBar}>
        <div className={styles.searchWrap}>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder={tx('Search by student name or email...', 'البحث باسم الطالب أو البريد الإلكتروني...')}
          />
        </div>

        <div className={styles.filterGroup}>
          <FilterBar filters={filterList} />
        </div>
      </div>

      {/* ERROR / LOADING / TABLE */}
      {error && (
        <ErrorState
          title={tx('Failed to Load Applications', 'تعذر تحميل الطلبات')}
          message={error}
          onRetry={fetchApplications}
        />
      )}

      {loading && !error && (
        <LoadingState message={tx('Loading applications and applicant profiles...', 'جاري تحميل الطلبات وملفات المتقدمين...')} />
      )}

      {!loading && !error && (
        <DataTable
          columns={columns}
          rows={applications}
          emptyTitle={tx('No applications found matching the selected division and filters.', 'لم يتم العثور على طلبات مطابقة للقسم والفلاتر المحددة.')}
          pagination={
            meta && meta.totalPages > 1
              ? {
                  page: meta.page,
                  totalPages: meta.totalPages,
                  total: meta.total,
                  onPageChange: (p) => setPage(p),
                }
              : null
          }
        />
      )}

      {/* APPLICATION DETAIL & REVIEW MODAL */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={
          detailApp
            ? `${tx('Application Review:', 'مراجعة الطلب:')} ${detailApp.student?.fullName || tx('Applicant', 'المتقدم')}`
            : tx('Application Review', 'مراجعة الطلب')
        }
        size="lg"
      >
        {detailLoading ? (
          <LoadingState message={tx('Retrieving full applicant profile, program specs, and audit trail...', 'جاري استرداد الملف الكامل للمتقدم ومواصفات البرنامج وسجل التدقيق...')} />
        ) : detailError ? (
          <ErrorState message={detailError} onRetry={() => handleOpenDetail(detailApp?._id)} />
        ) : detailApp ? (
          <div>
            {/* DECISION ACTION BAR (IF NOT DECIDED/TERMINAL) */}
            <div className={styles.decisionActionBar}>
              <div className={styles.decisionBarTitle}>
                <i className="fa-solid fa-gavel me-1" aria-hidden="true"></i> {tx('Admission Decision Workflow', 'مسار قرار القبول')}
              </div>
              {!isDecidedOrTerminal ? (
                <div className="d-flex flex-wrap gap-2 w-100">
                  <button
                    type="button"
                    className="btn btn-success btn-sm d-flex align-items-center gap-1"
                    onClick={() => handleInitiateDecision('ACCEPT')}
                    id="btn-decision-accept"
                  >
                    <i className="fa-solid fa-check" aria-hidden="true"></i> {tx('Accept Application', 'قبول الطلب')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-warning btn-sm d-flex align-items-center gap-1"
                    onClick={() => handleInitiateDecision('WAITLIST')}
                    id="btn-decision-waitlist"
                  >
                    <i className="fa-solid fa-clock" aria-hidden="true"></i> {tx('Waitlist', 'قائمة الانتظار')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-warning btn-sm d-flex align-items-center gap-1"
                    onClick={() => handleInitiateDecision('REQUEST_INFO')}
                    id="btn-decision-request-info"
                  >
                    <i className="fa-solid fa-circle-question" aria-hidden="true"></i> {tx('Request More Info', 'طلب معلومات إضافية')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm d-flex align-items-center gap-1 ms-auto"
                    onClick={() => handleInitiateDecision('REJECT')}
                    id="btn-decision-reject"
                  >
                    <i className="fa-solid fa-ban" aria-hidden="true"></i> {tx('Reject Application', 'رفض الطلب')}
                  </button>
                </div>
              ) : (
                <div
                  className="alert alert-secondary py-2 px-3 mb-0 w-100 d-flex align-items-center gap-2"
                  style={{ fontSize: '0.85rem' }}
                >
                  <i className="fa-solid fa-lock" aria-hidden="true"></i>
                  <span>
                    {tx('This application has reached a decided or terminal state (', 'وصل هذا الطلب إلى حالة نهائية أو مقرر فيها (')}
                    <strong>{detailApp.status}</strong>
                    {tx('). Subsequent transitions or decision actions cannot be executed.', '). لا يمكن تنفيذ انتقالات أو إجراءات قرار لاحقة.')}
                  </span>
                </div>
              )}
            </div>

            {/* ENROLLMENT ACTION BAR (PHASE 9) */}
            {detailApp.status === 'ELIGIBLE_PAYMENT_PENDING' && (
              <div
                className="alert alert-success d-flex flex-column flex-md-row align-items-md-center justify-content-between p-3 mb-3 w-100 border border-success shadow-sm"
                style={{ borderRadius: '8px' }}
              >
                <div>
                  <div className="fw-bold text-success d-flex align-items-center gap-2">
                    <i className="fa-solid fa-user-check"></i>
                    <span>{tx('Application Accepted — Eligible for Enrollment', 'تم قبول الطلب — مؤهل للتسجيل')}</span>
                  </div>
                  <div className="text-secondary small mt-1">
                    {tx(
                      `This candidate has been officially accepted. Enrolling will reserve a seat if capacity is available (${detailApp.program?.capacity || 25} max capacity), or place them on the waiting list if full.`,
                      `تم قبول هذا المرشح رسمياً. سيحجز التسجيل مقعداً في حال توفر سعة (${fmtNumber(detailApp.program?.capacity || 25)} الحد الأقصى للسعة)، أو يدرجه في قائمة الانتظار إذا اكتملت.`
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-success btn-sm d-flex align-items-center gap-2 mt-2 mt-md-0 shadow-sm px-3 py-2 fw-semibold"
                  onClick={() => {
                    setEnrollError('');
                    setEnrollSuccessMessage('');
                    setShowEnrollConfirm(true);
                  }}
                  disabled={enrollLoading}
                  id="btn-enroll-student"
                >
                  <i className="fa-solid fa-user-plus" aria-hidden="true"></i>
                  <span>{tx('Enroll Student', 'تسجيل الطالب')}</span>
                </button>
              </div>
            )}

            {enrollSuccessMessage && (
              <div className="alert alert-success py-2 px-3 mb-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
                <i className="fa-solid fa-circle-check text-success fa-lg" aria-hidden="true"></i>
                <span>{enrollSuccessMessage}</span>
              </div>
            )}

            {enrollError && (
              <div className="alert alert-danger py-2 px-3 mb-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
                <i className="fa-solid fa-circle-exclamation text-danger fa-lg" aria-hidden="true"></i>
                <span>{enrollError}</span>
              </div>
            )}

            {/* APPLICANT & SUBMISSION OVERVIEW */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-user-astronaut me-1" aria-hidden="true"></i> {tx('Applicant Information', 'بيانات المتقدم')}
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Applicant Name:', 'اسم المتقدم:')}</span>
                <span className={styles.detailValue}>
                  {detailApp.student?.fullName || tx('Unknown Student', 'طالب غير معروف')}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Email Address:', 'البريد الإلكتروني:')}</span>
                <span className={styles.detailValue}>{detailApp.student?.email || '—'}</span>
              </div>
              {detailApp.student?.phone && (
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Phone Number:', 'رقم الهاتف:')}</span>
                  <span className={styles.detailValue}>{detailApp.student.phone}</span>
                </div>
              )}
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Application Status:', 'حالة الطلب:')}</span>
                <span className={styles.detailValue}>
                  <StatusBadge status={detailApp.status} />
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Submitted At:', 'تاريخ التقديم:')}</span>
                <span className={styles.detailValue}>
                  {detailApp.submittedAt || detailApp.createdAt
                    ? fmtDateTime(detailApp.submittedAt || detailApp.createdAt)
                    : '—'}
                </span>
              </div>
              {detailApp.decision && (
                <>
                  <div className={styles.detailRow}>
                    <span className={styles.detailKey}>{tx('Decision Made:', 'القرار المتخذ:')}</span>
                    <span className={styles.detailValue}>
                      <span className="badge bg-primary me-2">{decisionBadgeLabel(detailApp.decision)}</span>
                      {detailApp.decisionReason && <em>"{detailApp.decisionReason}"</em>}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailKey}>{tx('Reviewed By:', 'تمت المراجعة بواسطة:')}</span>
                    <span className={styles.detailValue}>
                      {detailApp.reviewedBy?.fullName || tx('Academy Reviewer', 'مراجع الأكاديمية')} (
                      {detailApp.reviewedBy?.email || '—'})
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailKey}>{tx('Reviewed At:', 'تاريخ المراجعة:')}</span>
                    <span className={styles.detailValue}>
                      {detailApp.reviewedAt ? fmtDateTime(detailApp.reviewedAt) : '—'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* SUPPORTING VERIFICATION DOCUMENT */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-file-shield me-1" aria-hidden="true"></i> {tx('Supporting Verification Document', 'مستند التحقق الداعم')}
              </div>
              {detailApp.supportingDocument?.filename ? (
                <div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailKey}>{tx('Document Type:', 'نوع المستند:')}</span>
                    <span className={styles.detailValue}>
                      {detailApp.supportingDocument.documentType || tx('Verification Screenshot', 'لقطة شاشة للتحقق')}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailKey}>{tx('File Name:', 'اسم الملف:')}</span>
                    <span className={styles.detailValue}>
                      {detailApp.supportingDocument.originalName} (
                      {detailApp.supportingDocument.size
                        ? `${fmtNumber(Math.round(detailApp.supportingDocument.size / 1024))} ${tx('KB', 'ك.ب')}`
                        : '—'}
                      )
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailKey}>{tx('Uploaded At:', 'تاريخ الرفع:')}</span>
                    <span className={styles.detailValue}>
                      {detailApp.supportingDocument.uploadedAt
                        ? fmtDateTime(detailApp.supportingDocument.uploadedAt)
                        : '—'}
                    </span>
                  </div>
                  <div className="mt-2">
                    {!docBlobUrl ? (
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1"
                        onClick={() => handleFetchDocument(detailApp._id)}
                        disabled={docLoading}
                      >
                        {docLoading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                            {tx('Loading Document...', 'جاري تحميل المستند...')}
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-eye me-1"></i> {tx('Open & Review Document', 'فتح ومراجعة المستند')}
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="border rounded p-2 bg-light text-center mt-2">
                        {detailApp.supportingDocument.mimetype?.startsWith('image/') ? (
                          <img
                            src={docBlobUrl}
                            alt={tx('Applicant Supporting Document', 'المستند الداعم للمتقدم')}
                            className="img-fluid rounded border shadow-sm"
                            style={{ maxHeight: '400px', objectFit: 'contain' }}
                          />
                        ) : (
                          <iframe
                            src={docBlobUrl}
                            title={tx('Applicant Supporting Document PDF', 'ملف PDF الداعم للمتقدم')}
                            className="w-100 rounded border"
                            style={{ height: '400px' }}
                          />
                        )}
                        <div className="mt-2 d-flex justify-content-center gap-2">
                          <a
                            href={docBlobUrl}
                            download={detailApp.supportingDocument.originalName || 'application_document'}
                            className="btn btn-outline-secondary btn-sm"
                          >
                            <i className="fa-solid fa-download me-1"></i> {tx('Download', 'تنزيل')}
                          </a>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => {
                              URL.revokeObjectURL(docBlobUrl);
                              setDocBlobUrl(null);
                            }}
                          >
                            {tx('Hide Preview', 'إخفاء المعاينة')}
                          </button>
                        </div>
                      </div>
                    )}
                    {docError && <div className="text-danger small mt-1">{docError}</div>}
                  </div>
                </div>
              ) : (
                <div className="text-muted small py-1">
                  <i className="fa-solid fa-circle-info me-1"></i> {tx('No supporting document or screenshot attached to this application.', 'لا يوجد مستند داعم أو لقطة شاشة مرفقة بهذا الطلب.')}
                </div>
              )}
            </div>

            {/* PROGRAM SPECIFICATIONS */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-graduation-cap me-1" aria-hidden="true"></i> {tx('Program Details', 'تفاصيل البرنامج')}
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Program Title:', 'عنوان البرنامج:')}</span>
                <span className={styles.detailValue}>{detailApp.program?.title || '—'}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Division:', 'القسم:')}</span>
                <span className={styles.detailValue}>
                  {divLabel(detailApp.program?.division || detailApp.division)}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Level & Mode:', 'المستوى ونمط التدريب:')}</span>
                <span className={styles.detailValue}>
                  {detailApp.program?.level || tx('Beginner', 'مبتدئ')} /{' '}
                  {detailApp.program?.deliveryMode || tx('Onsite', 'حضوري')}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Capacity:', 'السعة:')}</span>
                <span className={styles.detailValue}>
                  {fmtNumber(detailApp.program?.capacity ?? 25)} {tx('Students', 'طالب')}
                </span>
              </div>
              {detailApp.program?.description && (
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Description:', 'الوصف:')}</span>
                  <span className={styles.detailValue} style={{ fontWeight: 400 }}>
                    {detailApp.program.description}
                  </span>
                </div>
              )}
            </div>

            {/* ENROLLMENT & BILLING DETAILS (PHASE 10) */}
            {detailEnrollment && (
              <div className={styles.detailSection}>
                <div className={styles.detailTitle}>
                  <i className="fa-solid fa-file-invoice-dollar me-1" aria-hidden="true"></i> {tx('Enrollment & Billing Status', 'حالة التسجيل والفوترة')}
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Enrollment Status:', 'حالة التسجيل:')}</span>
                  <span className={styles.detailValue}>
                    <StatusBadge status={detailEnrollment.status} />
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Enrolled Date:', 'تاريخ التسجيل:')}</span>
                  <span className={styles.detailValue}>
                    {detailEnrollment.enrolledAt ? fmtDateTime(detailEnrollment.enrolledAt) : '—'}
                  </span>
                </div>

                {detailInvoice ? (
                  <>
                    <div className={styles.detailRow}>
                      <span className={styles.detailKey}>{tx('Invoice Number:', 'رقم الفاتورة:')}</span>
                      <span className={styles.detailValue} style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                        {detailInvoice.invoiceNumber}
                      </span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailKey}>{tx('Invoice Amount:', 'قيمة الفاتورة:')}</span>
                      <span className={styles.detailValue} style={{ fontWeight: 700, color: 'var(--esa-cosmos-blue, #3A6985)' }}>
                        {fmtNumber(Number(detailInvoice.amount))} {detailInvoice.currency || currencyLabel}
                      </span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailKey}>{tx('Invoice Status:', 'حالة الفاتورة:')}</span>
                      <span className={styles.detailValue}>
                        <StatusBadge status={detailInvoice.status} />
                      </span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailKey}>{tx('Payment Deadline:', 'الموعد النهائي للدفع:')}</span>
                      <span className={styles.detailValue}>
                        {detailInvoice.dueAt ? fmtDateTime(detailInvoice.dueAt) : '—'}
                      </span>
                    </div>
                    {detailInvoice.status === 'PENDING' && (
                      <div className="mt-3">
                        <button
                          type="button"
                          className="btn btn-success btn-sm d-flex align-items-center gap-1"
                          onClick={() => {
                            setAppPaymentAmount(detailInvoice.amount);
                            setAppPaymentReference('');
                            setAppPaymentNotes('');
                            setAppPaymentError('');
                            setShowAppPaymentModal(true);
                          }}
                          id="btn-app-record-payment"
                        >
                          <i className="fa-solid fa-credit-card me-1" aria-hidden="true"></i> {tx('Record Payment', 'تسجيل دفعة')}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  detailEnrollment.status === 'PENDING_PAYMENT' && (
                    <div className="mt-3">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm d-flex align-items-center gap-1"
                        onClick={() => {
                          setAppInvoiceError('');
                          setAppInvoiceNotes('');
                          setAppInvoiceDueHours(72);
                          setShowAppInvoiceModal(true);
                        }}
                        id="btn-app-generate-invoice"
                      >
                        <i className="fa-solid fa-file-invoice me-1" aria-hidden="true"></i> {tx('Generate Invoice', 'إصدار فاتورة')}
                      </button>
                    </div>
                  )
                )}
              </div>
            )}

            {/* READINESS ASSESSMENT & COURSE RECOMMENDATION */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-microchip me-1" aria-hidden="true"></i> {tx('AI Readiness Assessment & Recommendation', 'تقييم الجاهزية بالذكاء الاصطناعي والتوصية')}
              </div>

              {readinessError && (
                <div className="alert alert-danger py-2 px-3 mb-3" style={{ fontSize: '0.85rem' }}>
                  <i className="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i> {readinessError}
                </div>
              )}

              <div className={styles.readinessContainer}>
                {/* STATUS & OUTCOME BANNER */}
                <div
                  className={`${styles.readinessBanner} ${
                    readinessData?.outcome === 'ELIGIBLE'
                      ? styles.readinessBannerEligible
                      : readinessData?.outcome === 'FOUNDATION_RECOMMENDED'
                      ? styles.readinessBannerFoundation
                      : readinessData?.outcome === 'MANUAL_REVIEW'
                      ? styles.readinessBannerManual
                      : styles.readinessBannerPending
                  }`}
                >
                  <div>
                    <div className={styles.readinessOutcomeTitle}>
                      {readinessData?.outcome === 'ELIGIBLE' ? (
                        <>
                          <i className="fa-solid fa-circle-check fa-lg text-success" aria-hidden="true"></i>
                          <span>{tx('Readiness Outcome: ELIGIBLE', 'نتيجة الجاهزية: مؤهل')}</span>
                        </>
                      ) : readinessData?.outcome === 'FOUNDATION_RECOMMENDED' ? (
                        <>
                          <i className="fa-solid fa-compass fa-lg text-warning" aria-hidden="true"></i>
                          <span>{tx('Readiness Outcome: FOUNDATION RECOMMENDED', 'نتيجة الجاهزية: موصى بمسار تأسيسي')}</span>
                        </>
                      ) : readinessData?.outcome === 'MANUAL_REVIEW' ? (
                        <>
                          <i className="fa-solid fa-user-clock fa-lg text-primary" aria-hidden="true"></i>
                          <span>{tx('Readiness Outcome: MANUAL REVIEW REQUIRED', 'نتيجة الجاهزية: يتطلب مراجعة يدوية')}</span>
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-hourglass-start fa-lg text-secondary" aria-hidden="true"></i>
                          <span>{tx('Readiness Outcome: NOT EVALUATED', 'نتيجة الجاهزية: لم يُقيّم بعد')}</span>
                        </>
                      )}

                      {readinessData?.score != null && (
                        <span className={styles.readinessScorePill}>
                          <i className="fa-solid fa-chart-simple" aria-hidden="true"></i>
                          {tx('Score:', 'الدرجة:')} {readinessData.score}%
                        </span>
                      )}
                    </div>

                    <div className={styles.readinessMetaRow}>
                      {readinessData ? (
                        <>
                          <span>
                            <i className="fa-solid fa-calendar-day me-1" aria-hidden="true"></i>
                            {tx('Evaluated:', 'تاريخ التقييم:')} {fmtDate(readinessData.evaluatedAt || readinessData.createdAt)}
                          </span>
                          <span>
                            <i className="fa-solid fa-user-shield me-1" aria-hidden="true"></i>
                            {tx('Evaluator:', 'المُقيّم:')} {readinessData.evaluatedBy?.fullName || tx('System', 'النظام')} ({readinessData.evaluatorRole || 'ADMIN'})
                          </span>
                        </>
                      ) : (
                        <span>
                          <i className="fa-solid fa-info-circle me-1" aria-hidden="true"></i>
                          {tx(
                            'Run deterministic readiness evaluation to assess academic preparation and course prerequisites.',
                            'قم بتشغيل تقييم الجاهزية لتقييم التحضير الأكاديمي ومتطلبات المساق المسبقة.'
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ACTION BUTTON */}
                  <div>
                    {isDecidedOrTerminal ? (
                      <span className="badge bg-secondary py-2 px-3 d-flex align-items-center gap-1" title={tx('Terminal state locked', 'الحالة النهائية مقفلة')}>
                        <i className="fa-solid fa-lock" aria-hidden="true"></i> {tx('Decision Locked', 'القرار مقفل')} ({detailApp.status})
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`btn btn-sm ${readinessData ? 'btn-outline-primary' : 'btn-primary'} d-flex align-items-center gap-1`}
                        onClick={() => {
                          setReadinessError('');
                          setShowReadinessConfirm(true);
                        }}
                        disabled={readinessEvaluating}
                        id="btn-run-readiness"
                      >
                        <i className={`fa-solid ${readinessData ? 'fa-rotate' : 'fa-play'} me-1`} aria-hidden="true"></i>
                        {readinessData ? tx('Re-run Assessment', 'إعادة التقييم') : tx('Run Assessment', 'تشغيل التقييم')}
                      </button>
                    )}
                  </div>
                </div>

                {/* CRITERIA BREAKDOWN */}
                {readinessData?.criteriaEvaluated && readinessData.criteriaEvaluated.length > 0 && (
                  <div>
                    <h6 className="fw-bold mb-2" style={{ fontSize: '0.85rem', color: '#334155' }}>
                      <i className="fa-solid fa-list-check me-1" aria-hidden="true"></i> {tx('Criteria Breakdown & Prerequisite Verification', 'تفصيل المعايير والتحقق من المتطلبات المسبقة')}
                    </h6>
                    <div className={styles.criteriaGrid}>
                      {readinessData.criteriaEvaluated.map((crit, idx) => (
                        <div
                          key={idx}
                          className={`${styles.criterionCard} ${crit.met ? styles.criterionCardMet : styles.criterionCardNotMet}`}
                        >
                          <div className={styles.criterionHeader}>
                            <span className={styles.criterionName}>{crit.criterion}</span>
                            <span className={`badge ${crit.met ? 'bg-success' : 'bg-danger'}`} style={{ fontSize: '0.7rem' }}>
                              {crit.met ? tx('MET', 'مستوفى') : tx('NOT MET', 'غير مستوفى')}
                            </span>
                          </div>
                          <div className={styles.criterionNotes}>{crit.notes}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SPECIAL FOUNDATION GAP ALERT */}
                {readinessData?.outcome === 'FOUNDATION_RECOMMENDED' && (
                  <div className={styles.gapAlert}>
                    <i className="fa-solid fa-triangle-exclamation mt-1" aria-hidden="true"></i>
                    <div>
                      <strong>{tx('Identified Academic Preparation Gaps:', 'فجوات الإعداد الأكاديمي المحددة:')}</strong>
                      <p className="mb-0 mt-1" style={{ fontSize: '0.82rem' }}>
                        {tx(
                          'Applicant demonstrates verified division alignment but requires preparatory coursework to bridge foundational STEM concepts and laboratory skills before attempting this program level.',
                          'يُظهر المتقدم مواءمة موثقة للقسم، ولكنه يحتاج إلى مساقات تمهيدية لسد الفجوات في المفاهيم الأساسية ومهارات المختبر قبل الالتحاق بهذا المستوى.'
                        )}
                      </p>
                    </div>
                  </div>
                )}

                {/* SPECIAL MANUAL REVIEW ALERT */}
                {readinessData?.outcome === 'MANUAL_REVIEW' && (
                  <div className="alert alert-info py-2 px-3 mb-0 d-flex align-items-start gap-2" style={{ fontSize: '0.84rem' }}>
                    <i className="fa-solid fa-circle-info mt-1" aria-hidden="true"></i>
                    <div>
                      <strong>{tx('Human Review Required:', 'المراجعة البشرية مطلوبة:')}</strong>{' '}
                      {tx(
                        'Automated clearance could not be safely finalized due to unverified profile credentials or institutional tier alignment. This application must be reviewed manually by an admissions administrator.',
                        'تعذر إنهاء الموافقة الآلية بأمان بسبب مؤهلات ملف غير موثقة أو مواءمة المستوى المؤسسي. يجب مراجعة هذا الطلب يدوياً من قِبل مسؤول القبول.'
                      )}
                    </div>
                  </div>
                )}

                {/* EXPLAINABLE COURSE RECOMMENDATION */}
                <div className={styles.recommendationCard}>
                  <div className={styles.recommendationTitle}>
                    <i className="fa-solid fa-compass me-1" aria-hidden="true"></i> {tx('Explainable Course Recommendation', 'توصية المساق المفسّرة')}
                  </div>
                  <div className={styles.recommendationBody}>
                    {readinessData?.recommendationReason ||
                      tx(
                        'Run readiness assessment to generate an explainable, deterministic course recommendation based on verified applicant background and program criteria.',
                        'شغّل تقييم الجاهزية لإنشاء توصية مفسّرة للمساق بناءً على خلفية المتقدم الموثقة ومعايير البرنامج.'
                      )}
                  </div>
                </div>

                {/* READINESS HISTORY */}
                {readinessHistory.length > 0 && (
                  <div className="mt-1">
                    <button
                      type="button"
                      className={styles.historyToggleBtn}
                      onClick={() => setShowHistory(!showHistory)}
                      id="btn-toggle-readiness-history"
                    >
                      <i className={`fa-solid ${showHistory ? 'fa-chevron-down' : isAr ? 'fa-chevron-left' : 'fa-chevron-right'}`} aria-hidden="true"></i>
                      <span>
                        {tx(
                          `Readiness Evaluation History (${readinessHistory.length} record${readinessHistory.length > 1 ? 's' : ''})`,
                          `سجل تقييمات الجاهزية (${fmtNumber(readinessHistory.length)} سجل)`
                        )}
                      </span>
                    </button>

                    {showHistory && (
                      <div className={styles.historyTimeline}>
                        {readinessHistory.map((hist, hIdx) => (
                          <div key={hist._id || hIdx} className={styles.historyItem}>
                            <div className={styles.historyItemHeader}>
                              <div className="d-flex align-items-center gap-2">
                                <span
                                  className={`badge ${
                                    hist.outcome === 'ELIGIBLE'
                                      ? 'bg-success'
                                      : hist.outcome === 'FOUNDATION_RECOMMENDED'
                                      ? 'bg-warning text-dark'
                                      : 'bg-info text-dark'
                                  }`}
                                  style={{ fontSize: '0.72rem' }}
                                >
                                  {readinessOutcomeLabel(hist.outcome)}
                                </span>
                                <span className="fw-semibold">{tx('Score:', 'الدرجة:')} {hist.score != null ? `${hist.score}%` : '—'}</span>
                              </div>
                              <span className="text-secondary" style={{ fontSize: '0.72rem' }}>
                                {fmtDateTime(hist.evaluatedAt || hist.createdAt)}
                              </span>
                            </div>
                            <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                              {tx('Evaluated by:', 'تم التقييم بواسطة:')} {hist.evaluatedBy?.fullName || tx('Admin', 'المسؤول')} ({hist.evaluatorRole || 'ADMIN'})
                              {' • '}
                              {tx('Criteria Met:', 'المعايير المستوفاة:')} {fmtNumber(hist.criteriaEvaluated?.filter((c) => c.met).length || 0)}/
                              {fmtNumber(hist.criteriaEvaluated?.length || 0)}
                            </div>
                            {hist.recommendationReason && (
                              <div className="text-muted mt-1" style={{ fontSize: '0.72rem', fontStyle: 'italic' }}>
                                {hist.recommendationReason}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* REVIEW NOTES (APPEND-ONLY) */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-clipboard-list me-1" aria-hidden="true"></i> {tx('Review Notes', 'ملاحظات المراجعة')} (
                {fmtNumber(detailApp.reviewNotes?.length || 0)})
              </div>

              {detailApp.reviewNotes && detailApp.reviewNotes.length > 0 ? (
                <div className={styles.notesList}>
                  {detailApp.reviewNotes.map((note, index) => (
                    <div key={note._id || index} className={styles.noteCard}>
                      <div className={styles.noteHeader}>
                        <span className={styles.noteAuthor}>
                          <i className="fa-solid fa-user-pen me-1" aria-hidden="true"></i>
                          {note.authorName || note.author?.fullName || tx('Reviewer', 'المراجع')} (
                          {note.authorRole || note.author?.role || tx('Admin', 'مسؤول')})
                        </span>
                        <span className={styles.noteTime}>
                          {note.timestamp ? fmtDateTime(note.timestamp) : tx('Just now', 'الآن')}
                        </span>
                      </div>
                      <div className={styles.noteText}>{note.note}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-secondary mb-3" style={{ fontSize: '0.85rem' }}>
                  {tx('No review notes recorded yet for this applicant.', 'لم تُسجل أي ملاحظات مراجعة لهذا المتقدم حتى الآن.')}
                </div>
              )}

              {/* ADD REVIEW NOTE FORM */}
              <form onSubmit={handleAddNote} className="mt-3">
                {noteError && (
                  <div className="alert alert-danger py-1 px-2 mb-2" style={{ fontSize: '0.82rem' }}>
                    {noteError}
                  </div>
                )}
                <div className={styles.addNoteBox}>
                  <textarea
                    className={`form-control form-control-sm ${styles.addNoteInput}`}
                    rows={2}
                    placeholder={tx('Add an internal review note, candidate evaluation, or academic assessment...', 'أضف ملاحظة مراجعة داخلية أو تقييم المرشح أو تقييم أكاديمي...')}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    disabled={noteSubmitting}
                    id="input-review-note"
                  />
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={noteSubmitting || !noteInput.trim()}
                    id="btn-add-note"
                  >
                    {noteSubmitting ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-1"
                          role="status"
                          aria-hidden="true"
                        ></span>
                        {tx('Adding...', 'جاري الإضافة...')}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-plus me-1" aria-hidden="true"></i> {tx('Add Note', 'إضافة ملاحظة')}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* AUDIT TRAIL */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-clock-rotate-left me-1" aria-hidden="true"></i> {tx('Audit Trail', 'سجل التدقيق')} (
                {fmtNumber(detailAuditLogs.length)})
              </div>
              {detailAuditLogs.length > 0 ? (
                <div className="table-responsive">
                  <table className={styles.auditTable}>
                    <thead>
                      <tr>
                        <th>{tx('Action', 'الإجراء')}</th>
                        <th>{tx('Actor', 'المنفذ')}</th>
                        <th>{tx('Timestamp', 'التاريخ والوقت')}</th>
                        <th>{tx('Division', 'القسم')}</th>
                        <th>{tx('Details / Rationale', 'التفاصيل / السبب')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailAuditLogs.map((log) => (
                        <tr key={log.id || log._id}>
                          <td>
                            <span className="badge bg-light text-dark border">{log.action}</span>
                          </td>
                          <td>{log.user?.fullName || log.actor?.fullName || tx('System', 'النظام')}</td>
                          <td>{fmtDateTime(log.timestamp)}</td>
                          <td>{log.division ? divLabel(log.division) : '—'}</td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--esa-text-secondary)' }}>
                            {log.reason || (log.after ? JSON.stringify(log.after) : '—')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-secondary p-2 text-center" style={{ fontSize: '0.85rem' }}>
                  {tx('No historical audit entries found for this application.', 'لم يتم العثور على قيود تدقيق تاريخية لهذا الطلب.')}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* CONFIRM DECISION MODAL */}
      {confirmDecision && (
        <ConfirmModal
          isOpen={!!confirmDecision}
          onClose={() => !decisionLoading && setConfirmDecision(null)}
          onConfirm={handleExecuteDecision}
          title={confirmDecision.title}
          message={
            <div>
              <p className="mb-2">{confirmDecision.description}</p>
              <div className="mb-2">
                <strong>{tx('Target Status:', 'الحالة المستهدفة:')} </strong>
                <span className="badge bg-secondary">{confirmDecision.targetStatus}</span>
              </div>
              <div className="mt-3">
                <label
                  htmlFor="decision-reason-input"
                  className="form-label fw-bold"
                  style={{ fontSize: '0.85rem' }}
                >
                  {confirmDecision.reasonPrompt}
                </label>
                <textarea
                  id="decision-reason-input"
                  className="form-control form-control-sm"
                  rows={2}
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  placeholder={tx('Enter decision rationale...', 'أدخل مبرر القرار...')}
                  disabled={decisionLoading}
                />
              </div>
              {decisionError && (
                <div className="alert alert-danger py-1 px-2 mt-2 mb-0" style={{ fontSize: '0.82rem' }}>
                  {decisionError}
                </div>
              )}
            </div>
          }
          confirmText={confirmDecision.confirmText}
          confirmTone={confirmDecision.confirmTone}
          loading={decisionLoading}
          icon={confirmDecision.icon}
        />
      )}

      {/* CONFIRM READINESS ASSESSMENT MODAL */}
      {showReadinessConfirm && (
        <ConfirmModal
          isOpen={showReadinessConfirm}
          onClose={() => !readinessEvaluating && setShowReadinessConfirm(false)}
          onConfirm={handleExecuteReadinessEvaluation}
          title={readinessData ? tx('Re-run Readiness Assessment', 'إعادة تشغيل تقييم الجاهزية') : tx('Run Readiness Assessment', 'تشغيل تقييم الجاهزية')}
          message={
            <div>
              <p className="mb-2">
                {tx(
                  "Evaluate applicant's academic profile and prerequisites against program requirements using deterministic Academy criteria.",
                  'تقييم الملف الأكاديمي للمتقدم والمتطلبات المسبقة مقارنة بمتطلبات البرنامج وفق معايير الأكاديمية المعتمدة.'
                )}
              </p>
              <div
                className="alert alert-secondary py-2 px-3 mb-0"
                style={{ fontSize: '0.82rem', background: '#f8fafc', border: '1px solid #e2e8f0' }}
              >
                <i className="fa-solid fa-circle-info me-1 text-primary"></i>
                {tx(
                  'Every evaluation generates a new historical ReadinessResult entry and records an audit log (READINESS_EVALUATED). Existing admission decisions remain protected.',
                  'ينشئ كل تقييم سجلاً تاريخياً جديداً لنتيجة الجاهزية ويسجل قيد تدقيق (READINESS_EVALUATED). تبقى قرارات القبول الحالية محمية.'
                )}
              </div>
              {readinessError && (
                <div className="alert alert-danger py-1 px-2 mt-2 mb-0" style={{ fontSize: '0.82rem' }}>
                  {readinessError}
                </div>
              )}
            </div>
          }
          confirmText={readinessData ? tx('Re-run Assessment', 'إعادة التقييم') : tx('Run Assessment', 'تشغيل التقييم')}
          confirmTone="primary"
          loading={readinessEvaluating}
          icon="fa-microchip"
        />
      )}

      {/* CONFIRM ENROLLMENT MODAL (PHASE 9) */}
      {showEnrollConfirm && (
        <ConfirmModal
          isOpen={showEnrollConfirm}
          onClose={() => !enrollLoading && setShowEnrollConfirm(false)}
          onConfirm={handleExecuteEnroll}
          title={tx('Confirm Student Enrollment', 'تأكيد تسجيل الطالب')}
          message={
            <div>
              <p className="mb-2">
                {tx('This action will reserve a seat for', 'سيحجز هذا الإجراء مقعداً لـ')}{' '}
                <strong>{detailApp.student?.fullName || tx('the student', 'الطالب')}</strong>{' '}
                {tx('in', 'في')} <strong>{detailApp.program?.title}</strong>{' '}
                {tx('if capacity is available.', 'إذا توفرت سعة استيعابية.')}
              </p>
              <div
                className="alert alert-info py-2 px-3 mb-0"
                style={{ fontSize: '0.82rem' }}
              >
                <i className="fa-solid fa-circle-info me-1"></i>
                {tx(
                  'This action will reserve a seat if capacity is available. If capacity has reached maximum, the applicant will be placed on the FIFO waiting list.',
                  'سيحجز هذا الإجراء مقعداً إذا توفرت سعة. وفي حال اكتمال السعة القصوى، سيتم إدراج المتقدم في قائمة الانتظار حسب الأولوية.'
                )}
              </div>
              {enrollError && (
                <div className="alert alert-danger py-1 px-2 mt-2 mb-0" style={{ fontSize: '0.82rem' }}>
                  {enrollError}
                </div>
              )}
            </div>
          }
          confirmText={tx('Confirm & Enroll', 'تأكيد وتسجيل')}
          confirmTone="success"
          loading={enrollLoading}
          icon="fa-user-plus"
        />
      )}

      {/* GENERATE INVOICE MODAL (PHASE 10) */}
      {showAppInvoiceModal && (
        <Modal
          isOpen={showAppInvoiceModal}
          onClose={() => !appInvoiceLoading && setShowAppInvoiceModal(false)}
          title={`${tx('Generate Invoice for', 'إصدار فاتورة لـ')} ${detailApp?.student?.fullName || tx('Student', 'الطالب')}`}
          size="md"
        >
          <div>
            <div className="alert alert-info py-2 px-3 mb-3" style={{ fontSize: '0.85rem' }}>
              <i className="fa-solid fa-circle-info me-1"></i>
              {tx('Generates an administrative invoice for this pending enrollment. Program price is locked from the official curriculum', 'يصدر فاتورة إدارية لهذا التسجيل المعلق. سعر البرنامج محدد من المنهج الرسمي')} (<strong>{fmtNumber(detailApp?.program?.price || 0)} {currencyLabel}</strong>).
            </div>

            {appInvoiceError && (
              <div className="alert alert-danger py-1 px-2 mb-3" style={{ fontSize: '0.82rem' }}>
                {appInvoiceError}
              </div>
            )}

            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary">
                {tx('Program & Pricing', 'البرنامج والرسوم')}
              </label>
              <div className="p-2 rounded bg-light border fw-semibold">
                {detailApp?.program?.title} — {fmtNumber(Number(detailApp?.program?.price || 0))} {currencyLabel}
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="app-invoice-due-hours" className="form-label small fw-semibold">
                {tx('Payment Deadline Window (Hours) *', 'مهلة الدفع (بالساعات) *')}
              </label>
              <input
                type="number"
                id="app-invoice-due-hours"
                className="form-control form-control-sm"
                value={appInvoiceDueHours}
                onChange={(e) => setAppInvoiceDueHours(e.target.value)}
                min="1"
                max="720"
                disabled={appInvoiceLoading}
              />
              <div className="form-text small">
                {tx('Default: 72 hours. Unpaid invoices past deadline are subject to the automated release sweep.', 'الافتراضي: 72 ساعة. الفواتير غير المدفوعة بعد الموعد تخضع للإلغاء الآلي.')}
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="app-invoice-notes" className="form-label small fw-semibold">
                {tx('Invoice Notes', 'ملاحظات الفاتورة')}
              </label>
              <textarea
                id="app-invoice-notes"
                className="form-control form-control-sm"
                rows={2}
                placeholder={tx('Optional billing remarks...', 'ملاحظات فوترة اختيارية...')}
                value={appInvoiceNotes}
                onChange={(e) => setAppInvoiceNotes(e.target.value)}
                disabled={appInvoiceLoading}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAppInvoiceModal(false)}
                disabled={appInvoiceLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm d-flex align-items-center gap-1"
                onClick={handleAppGenerateInvoice}
                disabled={appInvoiceLoading}
                id="btn-confirm-app-generate-invoice"
              >
                {appInvoiceLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                    {tx('Generating...', 'جاري الإصدار...')}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-file-invoice me-1" aria-hidden="true"></i> {tx('Generate Invoice', 'إصدار فاتورة')}
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* RECORD PAYMENT MODAL (PHASE 10) */}
      {showAppPaymentModal && (
        <Modal
          isOpen={showAppPaymentModal}
          onClose={() => !appPaymentLoading && setShowAppPaymentModal(false)}
          title={`${tx('Record Payment — Invoice', 'تسجيل دفعة — فاتورة')} ${detailInvoice?.invoiceNumber}`}
          size="md"
        >
          <form onSubmit={handleAppRecordPayment}>
            <div className="alert alert-info py-2 px-3 mb-3" style={{ fontSize: '0.85rem' }}>
              <i className="fa-solid fa-circle-info me-1"></i>
              {tx('Recording payment will create an immutable transaction record against this invoice. Settling the full amount', 'سيؤدي تسجيل الدفع إلى إنشاء سجل معاملة غير قابل للتعديل لهذه الفاتورة. سداد المبلغ الكامل')} (<strong>{fmtNumber(detailInvoice?.amount)} {currencyLabel}</strong>) {tx("will mark the invoice PAID and confirm the student's enrollment.", 'سيجعل الفاتورة مدفوعة ويؤكد تسجيل الطالب.')}
            </div>

            {appPaymentError && (
              <div className="alert alert-danger py-1 px-2 mb-3" style={{ fontSize: '0.82rem' }}>
                {appPaymentError}
              </div>
            )}

            <div className="mb-3">
              <label htmlFor="app-payment-amount" className="form-label small fw-semibold">
                {tx('Payment Amount (EGP) *', 'مبلغ الدفع (ج.م) *')}
              </label>
              <input
                type="number"
                id="app-payment-amount"
                className="form-control form-control-sm"
                value={appPaymentAmount}
                onChange={(e) => setAppPaymentAmount(e.target.value)}
                min="1"
                step="any"
                required
                disabled={appPaymentLoading}
              />
            </div>

            <div className="mb-3">
              <label htmlFor="app-payment-method" className="form-label small fw-semibold">
                {tx('Payment Method *', 'طريقة الدفع *')}
              </label>
              <select
                id="app-payment-method"
                className="form-select form-select-sm"
                value={appPaymentMethod}
                onChange={(e) => setAppPaymentMethod(e.target.value)}
                disabled={appPaymentLoading}
              >
                <option value={PAYMENT_METHOD.BANK_TRANSFER}>{tx('Bank Transfer', 'تحويل بنكي')}</option>
                <option value={PAYMENT_METHOD.CASH}>{tx('Cash (Receipt)', 'نقدي (إيصال)')}</option>
                <option value={PAYMENT_METHOD.CARD}>{tx('Credit/Debit Card (POS)', 'بطاقة ائتمان/خصم')}</option>
                <option value={PAYMENT_METHOD.OTHER}>{tx('Other / Sponsor', 'أخرى / جهة راعية')}</option>
              </select>
            </div>

            <div className="mb-3">
              <label htmlFor="app-payment-ref" className="form-label small fw-semibold">
                {tx('Transaction Reference / Receipt #', 'مرجع المعاملة / رقم الإيصال')}
              </label>
              <input
                type="text"
                id="app-payment-ref"
                className="form-control form-control-sm"
                placeholder={tx('e.g. TRF-10294, Cash Receipt #502', 'مثال: TRF-10294، إيصال نقدي #502')}
                value={appPaymentReference}
                onChange={(e) => setAppPaymentReference(e.target.value)}
                disabled={appPaymentLoading}
              />
            </div>

            <div className="mb-3">
              <label htmlFor="app-payment-notes" className="form-label small fw-semibold">
                {tx('Notes', 'ملاحظات')}
              </label>
              <textarea
                id="app-payment-notes"
                className="form-control form-control-sm"
                rows={2}
                placeholder={tx('Optional teller notes...', 'ملاحظات أمين الصندوق اختيارية...')}
                value={appPaymentNotes}
                onChange={(e) => setAppPaymentNotes(e.target.value)}
                disabled={appPaymentLoading}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAppPaymentModal(false)}
                disabled={appPaymentLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-success btn-sm d-flex align-items-center gap-1"
                disabled={appPaymentLoading}
                id="btn-confirm-app-record-payment"
              >
                {appPaymentLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                    {tx('Recording...', 'جاري التسجيل...')}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check me-1" aria-hidden="true"></i> {tx('Confirm Payment', 'تأكيد الدفع')}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
