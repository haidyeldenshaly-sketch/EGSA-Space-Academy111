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
import programService from '../../services/api/programService';
import adminService from '../../services/api/adminService';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISIONS, DIVISION_LABELS, ROLE_TO_DIVISION } from '../../constants/divisions';
import { PROGRAM_LEVEL, DELIVERY_MODE, PAYMENT_METHOD } from '../../constants/statuses';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './ProgramsPage.module.css';

export default function ProgramsPage() {
  const { tx, fmtDate, fmtDateTime, fmtNumber } = useI18n();
  const { division: routeDivision } = useParams();
  const { user } = useAuth();

  const divLabel = (d) => {
    if (d === 'PRE_UNIVERSITY') return tx('Pre-University', 'ما قبل الجامعي');
    if (d === 'UNIVERSITY') return tx('University', 'الجامعي');
    return DIVISION_LABELS[d] || d;
  };
  const levelLabel = (lvl) => {
    const l = String(lvl || '').toUpperCase();
    if (l === 'BEGINNER') return tx('Beginner', 'مبتدئ');
    if (l === 'INTERMEDIATE') return tx('Intermediate', 'متوسط');
    if (l === 'ADVANCED') return tx('Advanced', 'متقدم');
    return lvl;
  };
  const modeLabel = (m) => {
    const u = String(m || '').toUpperCase();
    if (u === 'ONSITE') return tx('Onsite', 'حضوري');
    if (u === 'ONLINE') return tx('Online', 'أونلاين');
    if (u === 'HYBRID') return tx('Hybrid', 'هجين');
    return m;
  };
  const currencyLabel = tx('EGP', 'ج.م');

  const STATUS_OPTIONS = [
    { value: '', label: tx('All Statuses', 'جميع الحالات') },
    { value: 'DRAFT', label: tx('Draft', 'مسودة') },
    { value: 'ACTIVE', label: tx('Active', 'نشط') },
    { value: 'ARCHIVED', label: tx('Archived', 'مؤرشف') },
  ];

  const DIVISION_OPTIONS = [
    { value: '', label: tx('All Divisions', 'جميع الأقسام') },
    { value: DIVISIONS.PRE_UNIVERSITY, label: tx('Pre-University', 'ما قبل الجامعي') },
    { value: DIVISIONS.UNIVERSITY, label: tx('University', 'الجامعي') },
  ];

  const LEVEL_OPTIONS = [
    { value: PROGRAM_LEVEL.BEGINNER, label: tx('Beginner', 'مبتدئ') },
    { value: PROGRAM_LEVEL.INTERMEDIATE, label: tx('Intermediate', 'متوسط') },
    { value: PROGRAM_LEVEL.ADVANCED, label: tx('Advanced', 'متقدم') },
  ];

  const DELIVERY_OPTIONS = [
    { value: DELIVERY_MODE.ONSITE, label: tx('Onsite (Academy Lab)', 'حضوري (معمل الأكاديمية)') },
    { value: DELIVERY_MODE.ONLINE, label: tx('Online (Virtual Class)', 'أونلاين (فصل افتراضي)') },
    { value: DELIVERY_MODE.HYBRID, label: tx('Hybrid (Lab + Online)', 'هجين (معمل + أونلاين)') },
  ];

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const currentDivision = routeDivision || ROLE_TO_DIVISION[user?.role];

  const [programs, setPrograms] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState(isSuperAdmin ? routeDivision || '' : currentDivision);
  const [instructorFilter, setInstructorFilter] = useState('');
  const [instructors, setInstructors] = useState([]);
  const [page, setPage] = useState(1);

  // Assign Instructor Modal State
  const [assigningProgram, setAssigningProgram] = useState(null);
  const [selectedInstructorId, setSelectedInstructorId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [assignSuccess, setAssignSuccess] = useState('');

  // Create / Edit Modal State
  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [editingProgramId, setEditingProgramId] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    division: currentDivision || DIVISIONS.PRE_UNIVERSITY,
    level: PROGRAM_LEVEL.BEGINNER,
    targetAudience: '',
    price: 0,
    capacity: 25,
    deliveryMode: DELIVERY_MODE.ONSITE,
    category: 'Space Engineering',
    transportationOption: 'NONE',
    registrationStartDate: '',
    registrationEndDate: '',
    startDate: '',
    endDate: '',
    reopeningDate: '',
    prerequisites: '',
    targetMajors: '',
    requiredEducation: '',
    assignedInstructor: '',
  });

  // Delete / Archive Program State
  const [deleteConfirmProgram, setDeleteConfirmProgram] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Detail Modal State
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailProgram, setDetailProgram] = useState(null);
  const [detailAuditLogs, setDetailAuditLogs] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Status Action Confirm Modal (Publish or Archive)
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'PUBLISH' | 'ARCHIVE', program: ... }
  const [actionLoading, setActionLoading] = useState(false);

  // Phase 9: Program Enrollments & Capacity State
  const [isEnrollmentsOpen, setIsEnrollmentsOpen] = useState(false);
  const [enrollmentProgram, setEnrollmentProgram] = useState(null);
  const [enrollmentsList, setEnrollmentsList] = useState([]);
  const [enrollmentsCapacity, setEnrollmentsCapacity] = useState(null);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false);
  const [enrollmentsError, setEnrollmentsError] = useState('');
  const [enrollmentStatusFilter, setEnrollmentStatusFilter] = useState('');

  // Cancellation State
  const [cancellingEnrollment, setCancellingEnrollment] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelSuccess, setCancelSuccess] = useState('');

  const fetchProgramEnrollments = async (progId, status = '') => {
    setEnrollmentsLoading(true);
    setEnrollmentsError('');
    try {
      const params = {};
      if (status) params.status = status;
      const res = await adminService.listProgramEnrollments(progId, params);
      setEnrollmentsList(res.data?.enrollments || []);
      setEnrollmentsCapacity(res.data?.capacity || null);
    } catch (err) {
      setEnrollmentsError(err.message || tx('Failed to load enrollments', 'تعذر تحميل التسجيلات'));
    } finally {
      setEnrollmentsLoading(false);
    }
  };

  const handleOpenEnrollments = async (prog) => {
    setEnrollmentProgram(prog);
    setIsEnrollmentsOpen(true);
    setEnrollmentStatusFilter('');
    setCancelSuccess('');
    setCancelError('');
    await fetchProgramEnrollments(prog._id, '');
  };

  const handleCancelEnrollment = async () => {
    if (!cancellingEnrollment) return;
    setCancelLoading(true);
    setCancelError('');
    try {
      const res = await adminService.cancelEnrollment(cancellingEnrollment._id, cancelReason.trim());
      const wasPromoted = Boolean(res.promotedEnrollment);
      const msg = wasPromoted
        ? tx(
            'Enrollment cancelled. Oldest waitlisted student was automatically promoted to reserved seat!',
            'تم إلغاء التسجيل. تم تصعيد أقدم طالب في قائمة الانتظار تلقائياً إلى مقعد محجوز!'
          )
        : tx('Enrollment successfully cancelled and seat released.', 'تم إلغاء التسجيل وتحرير المقعد بنجاح.');
      setCancelSuccess(msg);
      setCancellingEnrollment(null);
      setCancelReason('');

      // Refresh enrollments list & capacity
      if (enrollmentProgram) {
        await fetchProgramEnrollments(enrollmentProgram._id, enrollmentStatusFilter);
      }
    } catch (err) {
      setCancelError(err.message || tx('Failed to cancel enrollment', 'تعذر إلغاء التسجيل'));
    } finally {
      setCancelLoading(false);
    }
  };

  // Phase 10: Invoice & Payment in ProgramsPage
  const [generatingInvoiceEnrollment, setGeneratingInvoiceEnrollment] = useState(null);
  const [invoiceDueHours, setInvoiceDueHours] = useState(72);
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState('');
  const [invoiceSuccess, setInvoiceSuccess] = useState('');

  const [payingEnrollment, setPayingEnrollment] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState('');

  const handleGenerateInvoice = async () => {
    if (!generatingInvoiceEnrollment) return;
    setInvoiceLoading(true);
    setInvoiceError('');
    try {
      const res = await adminService.generateInvoice(generatingInvoiceEnrollment._id, {
        dueAtHours: Number(invoiceDueHours) || 72,
        notes: invoiceNotes.trim(),
      });
      setInvoiceSuccess(
        tx(
          `Invoice ${res.invoice?.invoiceNumber} successfully generated for ${res.invoice?.amount} EGP!`,
          `تم إصدار الفاتورة ${res.invoice?.invoiceNumber} بمبلغ ${fmtNumber(res.invoice?.amount)} ${currencyLabel} بنجاح!`
        )
      );
      setGeneratingInvoiceEnrollment(null);
      setInvoiceNotes('');
      // Refresh enrollments list
      if (enrollmentProgram) {
        await fetchProgramEnrollments(enrollmentProgram._id, enrollmentStatusFilter);
      }
    } catch (err) {
      setInvoiceError(err.message || tx('Failed to generate invoice', 'تعذر إصدار الفاتورة'));
    } finally {
      setInvoiceLoading(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payingEnrollment || !payingEnrollment.invoice) return;
    const amt = Number(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      setPaymentError(tx('Payment amount must be greater than zero', 'يجب أن يكون مبلغ الدفع أكبر من صفر'));
      return;
    }
    setPaymentLoading(true);
    setPaymentError('');
    try {
      const res = await adminService.recordPayment(payingEnrollment.invoice._id, {
        amount: amt,
        method: paymentMethod,
        reference: paymentReference.trim(),
        notes: paymentNotes.trim(),
      });
      const isConfirmed = res.isFullyPaid;
      setPaymentSuccess(
        isConfirmed
          ? tx(
              `Payment settled! Enrollment confirmed for ${payingEnrollment.student?.fullName || 'student'}.`,
              `تم سداد الدفعة! تأكد تسجيل الطالب ${payingEnrollment.student?.fullName || ''}.`
            )
          : tx(`Partial payment of ${amt} EGP recorded.`, `تم تسجيل دفعة جزئية بمبلغ ${fmtNumber(amt)} ${currencyLabel}.`)
      );
      setPayingEnrollment(null);
      // Refresh enrollments list
      if (enrollmentProgram) {
        await fetchProgramEnrollments(enrollmentProgram._id, enrollmentStatusFilter);
      }
    } catch (err) {
      setPaymentError(err.message || tx('Failed to record payment', 'تعذر تسجيل الدفع'));
    } finally {
      setPaymentLoading(false);
    }
  };

  const loadInstructors = useCallback(async () => {
    try {
      const activeDiv = isSuperAdmin ? divisionFilter : currentDivision;
      const res = await adminService.listInstructors(activeDiv && activeDiv !== 'all' ? activeDiv : undefined);
      setInstructors(res.data?.instructors || res.instructors || res.data || []);
    } catch (_) {}
  }, [currentDivision, divisionFilter, isSuperAdmin]);

  useEffect(() => {
    loadInstructors();
  }, [loadInstructors]);

  const handleOpenAssignModal = (prog) => {
    setAssigningProgram(prog);
    const currId = prog.assignedInstructor?._id || prog.assignedInstructor?.id || prog.assignedInstructor || (prog.assignedInstructors && (prog.assignedInstructors[0]?._id || prog.assignedInstructors[0]?.id)) || (prog.assignedInstructors && prog.assignedInstructors[0]) || '';
    setSelectedInstructorId(currId);
    setAssignReason('');
    setAssignError('');
    setAssignSuccess('');
  };

  const handleAssignInstructorSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!selectedInstructorId) {
      setAssignError(tx('Please select an instructor', 'يرجى اختيار محاضر'));
      return;
    }
    setAssignLoading(true);
    setAssignError('');
    setAssignSuccess('');
    try {
      await programService.assignInstructor(
        assigningProgram._id || assigningProgram.id,
        selectedInstructorId,
        assignReason.trim()
      );
      setAssignSuccess(
        tx(
          `Instructor assigned to ${assigningProgram.title} successfully!`,
          `تم تعيين المحاضر لبرنامج ${assigningProgram.title} بنجاح!`
        )
      );
      fetchPrograms();
      setTimeout(() => {
        setAssigningProgram(null);
      }, 1000);
    } catch (err) {
      setAssignError(err.message || tx('Failed to assign instructor', 'تعذر تعيين المحاضر'));
    } finally {
      setAssignLoading(false);
    }
  };

  const fetchPrograms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (instructorFilter) params.instructorId = instructorFilter;

      const activeDivision = isSuperAdmin ? divisionFilter : currentDivision;
      if (activeDivision && activeDivision !== 'all') {
        params.division = activeDivision;
      }

      const res = await programService.list(params);
      setPrograms(res.data?.programs || []);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err.message || tx('Failed to load programs', 'تعذر تحميل البرامج'));
    } finally {
      setLoading(false);
    }
  }, [currentDivision, divisionFilter, instructorFilter, isSuperAdmin, page, search, statusFilter]);

  useEffect(() => {
    fetchPrograms();
  }, [fetchPrograms]);

  // Open Create Modal
  const handleOpenCreate = () => {
    setFormData({
      title: '',
      description: '',
      division: (isSuperAdmin ? divisionFilter : currentDivision) || DIVISIONS.PRE_UNIVERSITY,
      level: PROGRAM_LEVEL.BEGINNER,
      targetAudience: '',
      price: 0,
      capacity: 25,
      deliveryMode: DELIVERY_MODE.ONSITE,
      category: 'Space Engineering',
      transportationOption: 'NONE',
      status: 'DRAFT',
      registrationStartDate: '',
      registrationEndDate: '',
      startDate: '',
      endDate: '',
      reopeningDate: '',
      prerequisites: '',
      targetMajors: '',
      requiredEducation: '',
      assignedInstructor: '',
    });
    setEditingProgramId(null);
    setFormError('');
    setModalMode('create');
  };

  // Open Edit Modal
  const handleOpenEdit = (prog) => {
    setFormData({
      title: prog.title || '',
      description: prog.description || '',
      division: prog.division || currentDivision || DIVISIONS.PRE_UNIVERSITY,
      level: prog.level || PROGRAM_LEVEL.BEGINNER,
      targetAudience: prog.targetAudience || '',
      price: prog.price ?? 0,
      capacity: prog.capacity ?? 25,
      deliveryMode: prog.deliveryMode || DELIVERY_MODE.ONSITE,
      category: prog.category || 'Space Engineering',
      transportationOption: prog.transportationOption || 'NONE',
      status: prog.status || 'DRAFT',
      registrationStartDate: prog.registrationStartDate ? prog.registrationStartDate.split('T')[0] : '',
      registrationEndDate: prog.registrationEndDate ? prog.registrationEndDate.split('T')[0] : '',
      startDate: prog.startDate ? prog.startDate.split('T')[0] : '',
      endDate: prog.endDate ? prog.endDate.split('T')[0] : '',
      reopeningDate: prog.reopeningDate ? prog.reopeningDate.split('T')[0] : '',
      prerequisites: prog.prerequisites || '',
      targetMajors: prog.targetMajors || '',
      requiredEducation: prog.requiredEducation || '',
      assignedInstructor: prog.assignedInstructor?._id || prog.assignedInstructor || (prog.assignedInstructors && prog.assignedInstructors[0]?._id) || (prog.assignedInstructors && prog.assignedInstructors[0]) || '',
    });
    setEditingProgramId(prog.id || prog._id);
    setFormError('');
    setModalMode('edit');
  };

  // Safe Delete / Archive Program
  const handleDeleteProgram = async () => {
    if (!deleteConfirmProgram) return;
    setDeleteLoading(true);
    try {
      const res = await adminService.deleteOrArchiveProgram(deleteConfirmProgram.id || deleteConfirmProgram._id);
      setDeleteConfirmProgram(null);
      alert(res.message || tx('Program successfully removed or safely archived.', 'تم حذف البرنامج أو أرشفته بأمان بنجاح.'));
      fetchPrograms();
    } catch (err) {
      alert(err.message || tx('Failed to delete/archive program', 'تعذر حذف أو أرشفة البرنامج'));
    } finally {
      setDeleteLoading(false);
    }
  };

  // Submit Create or Edit
  const handleFormSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setFormError('');

    if (!formData.title.trim() || formData.title.trim().length < 2) {
      setFormError(tx('Program title must be at least 2 characters', 'يجب أن لا يقل عنوان البرنامج عن حرفين'));
      return;
    }
    const capNum = Number(formData.capacity);
    if (!Number.isInteger(capNum) || capNum <= 0) {
      setFormError(tx('Capacity must be a positive integer greater than 0', 'يجب أن تكون السعة عدداً صحيحاً موجباً أكبر من صفر'));
      return;
    }
    const priceNum = Number(formData.price);
    if (isNaN(priceNum) || priceNum < 0) {
      setFormError(tx('Price must be a non-negative number', 'يجب أن يكون السعر رقماً غير سالب'));
      return;
    }

    setFormLoading(true);
    try {
      if (modalMode === 'create') {
        await programService.create(formData);
      } else {
        await programService.update(editingProgramId, formData);
      }
      setModalMode(null);
      fetchPrograms();
    } catch (err) {
      setFormError(err.message || tx('Failed to save program', 'تعذر حفظ البرنامج'));
    } finally {
      setFormLoading(false);
    }
  };

  // Open Detail Modal
  const handleOpenDetail = async (prog) => {
    setIsDetailOpen(true);
    setDetailProgram(prog);
    setDetailLoading(true);
    try {
      const res = await programService.getById(prog.id || prog._id);
      setDetailProgram(res.program);
      setDetailAuditLogs(res.auditLogs || []);
    } catch (err) {
      setDetailAuditLogs([]);
    } finally {
      setDetailLoading(false);
    }
  };

  // Confirm Status Action (Publish or Archive)
  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      const targetStatus =
        confirmAction.type === 'PUBLISH'
          ? 'ACTIVE'
          : confirmAction.type === 'UNPUBLISH'
          ? 'DRAFT'
          : 'ARCHIVED';
      await programService.updateStatus(confirmAction.program.id || confirmAction.program._id, targetStatus);
      setConfirmAction(null);
      fetchPrograms();
    } catch (err) {
      alert(err.message || tx('Failed to update program status', 'تعذر تحديث حالة البرنامج'));
    } finally {
      setActionLoading(false);
    }
  };

  // KPIs
  const totalCount = meta?.total ?? programs.length;
  const activeCount = programs.filter((p) => p.status === 'ACTIVE').length;
  const draftCount = programs.filter((p) => p.status === 'DRAFT').length;
  const archivedCount = programs.filter((p) => p.status === 'ARCHIVED').length;

  const columns = [
    {
      key: 'program',
      label: tx('Program', 'البرنامج'),
      render: (row) => (
        <div>
          <div className="fw-bold text-dark" style={{ fontSize: '0.92rem' }}>
            {row.title}
          </div>
          {row.description && (
            <div
              className="text-secondary text-truncate"
              style={{ fontSize: '0.78rem', maxWidth: '300px' }}
              title={row.description}
            >
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'division',
      label: tx('Division', 'القسم'),
      render: (row) => (
        <span className={styles.divisionTag}>
          <i
            className={`fa-solid ${
              row.division === DIVISIONS.PRE_UNIVERSITY ? 'fa-school text-info' : 'fa-graduation-cap text-warning'
            }`}
            aria-hidden="true"
          ></i>
          {divLabel(row.division) || '—'}
        </span>
      ),
    },
    {
      key: 'level',
      label: tx('Level & Mode', 'المستوى والنمط'),
      render: (row) => (
        <div>
          <span className={styles.levelTag}>{levelLabel(row.level || 'BEGINNER')}</span>
          <div className={styles.modeTag} style={{ marginTop: '0.2rem' }}>
            <i
              className={`fa-solid ${
                row.deliveryMode === 'ONLINE'
                  ? 'fa-laptop'
                  : row.deliveryMode === 'HYBRID'
                  ? 'fa-network-wired'
                  : 'fa-building'
              }`}
              aria-hidden="true"
            ></i>
            <span>{modeLabel(row.deliveryMode || 'ONSITE')}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'instructor',
      label: tx('Assigned Instructor', 'المحاضر المعين'),
      render: (row) => {
        const inst = row.assignedInstructor || (row.assignedInstructors && row.assignedInstructors[0]);
        if (!inst) {
          return (
            <span className="badge bg-light text-muted border">
              <i className="fa-solid fa-user-xmark me-1" aria-hidden="true"></i>{tx('Unassigned', 'غير معين')}
            </span>
          );
        }
        const name = typeof inst === 'object' ? (inst.fullName || inst.name) : tx('Assigned', 'معين');
        const email = typeof inst === 'object' ? inst.email : '';
        return (
          <div>
            <div className="fw-semibold text-dark" style={{ fontSize: '0.85rem' }}>
              <i className="fa-solid fa-user-astronaut text-primary me-1" aria-hidden="true"></i>
              {name}
            </div>
            {email && <div className="text-muted" style={{ fontSize: '0.75rem' }}>{email}</div>}
          </div>
        );
      },
    },
    {
      key: 'capacity',
      label: tx('Enrollment / Capacity', 'التسجيل / السعة'),
      render: (row) => (
        <div>
          <div className="fw-semibold text-dark" style={{ fontSize: '0.85rem' }}>
            <i className="fa-solid fa-users text-secondary me-1" aria-hidden="true"></i>
            {fmtNumber(row.enrolledCount !== undefined ? row.enrolledCount : (row.occupiedSeats || 0))} / {fmtNumber(row.capacity)} {tx('enrolled', 'مسجل')}
          </div>
          <div className="text-secondary" style={{ fontSize: '0.78rem' }}>
            {row.price > 0 ? `${fmtNumber(row.price)} ${currencyLabel}` : tx('Free / Sponsored', 'مجاني / برعاية')}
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
      key: 'actions',
      label: '',
      render: (row) => (
        <div className={styles.actionBtns}>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => handleOpenDetail(row)}
          >
            {tx('Details', 'التفاصيل')}
          </button>

          <button
            type="button"
            className="btn btn-outline-info btn-sm"
            onClick={() => handleOpenEnrollments(row)}
            title={tx('View program enrollments and capacity breakdown', 'عرض تسجيلات البرنامج وتفاصيل السعة')}
            id={`btn-enrollments-${row._id}`}
          >
            <i className="fa-solid fa-users me-1" aria-hidden="true"></i> {tx('Enrollments', 'التسجيلات')}
          </button>

          <button
            type="button"
            className="btn btn-outline-warning btn-sm"
            onClick={() => handleOpenAssignModal(row)}
            title={tx('Assign or reassign course instructor', 'تعيين أو إعادة تعيين محاضر المساق')}
            id={`btn-assign-inst-${row._id}`}
          >
            <i className="fa-solid fa-user-plus me-1" aria-hidden="true"></i> {tx('Instructor', 'المحاضر')}
          </button>

          {row.status !== 'ARCHIVED' && (
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => handleOpenEdit(row)}
            >
              {tx('Edit', 'تعديل')}
            </button>
          )}

          {row.status === 'DRAFT' && (
            <button
              type="button"
              className="btn btn-outline-success btn-sm"
              onClick={() => setConfirmAction({ type: 'PUBLISH', program: row })}
              title={tx('Publish program and open applications', 'نشر البرنامج وفتح باب التقديم')}
            >
              <i className="fa-solid fa-rocket me-1" aria-hidden="true"></i> {tx('Publish', 'نشر')}
            </button>
          )}

          {(row.status === 'ACTIVE' || row.status === 'PUBLISHED') && (
            <button
              type="button"
              className="btn btn-outline-warning btn-sm"
              onClick={() => setConfirmAction({ type: 'UNPUBLISH', program: row })}
              title={tx('Pause admissions and return program to Draft', 'إيقاف القبول مؤقتاً وإعادة البرنامج إلى مسودة')}
            >
              <i className="fa-solid fa-pause me-1" aria-hidden="true"></i> {tx('Pause', 'إيقاف مؤقت')}
            </button>
          )}

          {row.status === 'ACTIVE' && (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => setConfirmAction({ type: 'ARCHIVE', program: row })}
            >
              {tx('Archive', 'أرشفة')}
            </button>
          )}

          {row.status === 'DRAFT' && (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => setConfirmAction({ type: 'ARCHIVE', program: row })}
            >
              {tx('Archive', 'أرشفة')}
            </button>
          )}

          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={() => setDeleteConfirmProgram(row)}
            title={tx('Delete or safely archive program', 'حذف أو أرشفة البرنامج بأمان')}
            id={`btn-delete-prog-${row._id}`}
          >
            <i className="fa-solid fa-trash me-1" aria-hidden="true"></i> {tx('Delete', 'حذف')}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={tx('Training Programs', 'البرامج التدريبية')}
        subtitle={
          currentDivision
            ? tx(
                `Manage space academy curriculum and training programs for ${DIVISION_LABELS[currentDivision]} division.`,
                `إدارة مناهج أكاديمية الفضاء والبرامج التدريبية لقسم ${divLabel(currentDivision)}.`
              )
            : tx(
                'Manage space academy curriculum and training programs across all divisions.',
                'إدارة مناهج أكاديمية الفضاء والبرامج التدريبية عبر جميع الأقسام.'
              )
        }
        actions={
          <button
            type="button"
            className="btn btn-primary btn-sm d-flex align-items-center gap-1"
            onClick={handleOpenCreate}
          >
            <i className="fa-solid fa-plus" aria-hidden="true"></i>
            <span>{tx('Create Program', 'إنشاء برنامج')}</span>
          </button>
        }
      />

      {/* Summary KPI Cards */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconNavy}`}>
            <i className="fa-solid fa-book-open" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Total Programs', 'إجمالي البرامج')}</div>
            <div className={styles.summaryVal}>{fmtNumber(totalCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconSuccess}`}>
            <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Active Programs', 'البرامج النشطة')}</div>
            <div className={styles.summaryVal}>{fmtNumber(activeCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconWarning}`}>
            <i className="fa-solid fa-file-pen" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Drafts', 'المسودات')}</div>
            <div className={styles.summaryVal}>{fmtNumber(draftCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconDanger}`}>
            <i className="fa-solid fa-box-archive" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Archived', 'المؤرشفة')}</div>
            <div className={styles.summaryVal}>{fmtNumber(archivedCount)}</div>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className={styles.controlsBar}>
        <div className={styles.searchWrap}>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder={tx('Search programs by title or audience...', 'البحث عن البرامج بالعنوان أو الفئة المستهدفة...')}
          />
        </div>

        <div className={styles.filterGroup}>
          <FilterBar
            filters={[
              ...(isSuperAdmin && !routeDivision
                ? [
                    {
                      name: 'division',
                      value: divisionFilter,
                      onChange: (val) => {
                        setDivisionFilter(val);
                        setPage(1);
                      },
                      options: DIVISION_OPTIONS,
                    },
                  ]
                : []),
              {
                name: 'status',
                value: statusFilter,
                onChange: (val) => {
                  setStatusFilter(val);
                  setPage(1);
                },
                options: STATUS_OPTIONS,
              },
              {
                name: 'instructor',
                value: instructorFilter,
                onChange: (val) => {
                  setInstructorFilter(val);
                  setPage(1);
                },
                options: [
                  { value: '', label: tx('All Instructors', 'جميع المحاضرين') },
                  ...instructors.map((ins) => ({
                    value: ins.user?._id || ins.user?.id || ins.userId || ins._id || ins.id,
                    label: ins.user?.fullName || ins.fullName || ins.name || tx('Instructor', 'محاضر'),
                  })),
                ],
              },
            ]}
          />
        </div>
      </div>

      {/* Main Table or Loading / Error */}
      {loading && !programs.length ? (
        <LoadingState message={tx('Loading training programs...', 'جاري تحميل البرامج التدريبية...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchPrograms} />
      ) : (
        <DataTable
          columns={columns}
          rows={programs}
          emptyTitle={tx('No training programs found', 'لم يتم العثور على برامج تدريبية')}
          pagination={
            meta
              ? {
                  page: meta.page,
                  limit: meta.limit,
                  total: meta.total,
                  totalPages: meta.totalPages,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      )}

      {/* CREATE / EDIT PROGRAM MODAL */}
      <Modal
        isOpen={!!modalMode}
        onClose={() => !formLoading && setModalMode(null)}
        title={modalMode === 'create' ? tx('Create Training Program', 'إنشاء برنامج تدريبي') : `${tx('Edit Program:', 'تعديل البرنامج:')} ${formData.title}`}
        subtitle={
          modalMode === 'create'
            ? tx('Define curriculum details, capacity limits, and delivery format.', 'تحديد تفاصيل المنهج وحدود السعة ونمط التقديم.')
            : tx('Update existing program specifications and parameters.', 'تحديث مواصفات ومعايير البرنامج الحالي.')
        }
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setModalMode(null)}
              disabled={formLoading}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleFormSubmit}
              disabled={formLoading}
            >
              {formLoading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                  {tx('Saving...', 'جاري الحفظ...')}
                </>
              ) : modalMode === 'create' ? (
                tx('Create Program', 'إنشاء برنامج')
              ) : (
                tx('Save Changes', 'حفظ التغييرات')
              )}
            </button>
          </>
        }
      >
        {formError && <div className="alert alert-danger py-2 mb-3">{formError}</div>}
        <form onSubmit={handleFormSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Program Title', 'عنوان البرنامج')} <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-control"
              placeholder={tx('e.g. Spacecraft Orbital Dynamics & Telemetry', 'مثال: ديناميكا المدارات والقياس عن بعد للمركبات الفضائية')}
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              minLength={2}
            />
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Division Assignment', 'تعيين القسم')} <span className="text-danger">*</span>
              </label>
              {isSuperAdmin && !routeDivision && modalMode === 'create' ? (
                <select
                  className="form-select"
                  value={formData.division}
                  onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                >
                  <option value={DIVISIONS.PRE_UNIVERSITY}>{tx('Pre-University', 'ما قبل الجامعي')}</option>
                  <option value={DIVISIONS.UNIVERSITY}>{tx('University', 'الجامعي')}</option>
                </select>
              ) : (
                <input
                  type="text"
                  className="form-control bg-light"
                  value={divLabel(formData.division)}
                  disabled
                />
              )}
              <div className="form-text" style={{ fontSize: '0.78rem' }}>
                {isSuperAdmin && !routeDivision && modalMode === 'create'
                  ? tx('Select division where program curriculum applies.', 'اختر القسم الذي ينطبق عليه منهج البرنامج.')
                  : tx('Program division is scoped to current administrative boundary.', 'قسم البرنامج مقيد بالنطاق الإداري الحالي.')}
              </div>
            </div>

            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Curriculum Level', 'مستوى المنهج')}
              </label>
              <select
                className="form-select"
                value={formData.level}
                onChange={(e) => setFormData({ ...formData, level: e.target.value })}
              >
                {LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Capacity (Seats)', 'السعة (عدد المقاعد)')} <span className="text-danger">*</span>
              </label>
              <input
                type="number"
                className="form-control"
                min={1}
                step={1}
                placeholder="25"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                required
              />
            </div>

            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Price (EGP)', 'السعر (ج.م)')}
              </label>
              <input
                type="number"
                className="form-control"
                min={0}
                placeholder="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              />
            </div>

          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Application & Enrollment Status', 'حالة التقديم والتسجيل')} <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.status || 'DRAFT'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                <option value="DRAFT">{tx('Draft — Applications Closed (In Preparation)', 'مسودة — التقديم مغلق (قيد الإعداد)')}</option>
                <option value="ACTIVE">{tx('Active — Applications Open (Accepting Enrollees)', 'نشط — التقديم مفتوح (يقبل المتقدمين)')}</option>
                <option value="PUBLISHED">{tx('Published — Applications Open (Accepting Enrollees)', 'منشور — التقديم مفتوح (يقبل المتقدمين)')}</option>
                {modalMode === 'edit' && <option value="ARCHIVED">{tx('Archived — Permanently Closed', 'مؤرشف — مغلق نهائياً')}</option>}
              </select>
              <div className="form-text" style={{ fontSize: '0.78rem' }}>
                {formData.status === 'ACTIVE' || formData.status === 'PUBLISHED'
                  ? tx('Active / Published programs allow students to view tuition and submit enrollment applications.', 'تتيح البرامج النشطة / المنشورة للطلاب عرض الرسوم وتقديم طلبات الالتحاق.')
                  : tx('Draft programs keep applications closed to students while curriculum and schedules are prepared.', 'تُبقي برامج المسودة التقديم مغلقاً للطلاب لحين استكمال المنهج والجداول.')}
              </div>
            </div>

            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Delivery Format', 'نمط التقديم')}
              </label>
              <select
                className="form-select"
                value={formData.deliveryMode}
                onChange={(e) => setFormData({ ...formData, deliveryMode: e.target.value })}
              >
                {DELIVERY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Assigned Course Instructor', 'المحاضر المعين للمساق')}
            </label>
            <select
              className="form-select"
              value={formData.assignedInstructor || ''}
              onChange={(e) => setFormData({ ...formData, assignedInstructor: e.target.value })}
            >
              <option value="">{tx('— Select Instructor (Optional / TBD) —', '— اختر المحاضر (اختياري / يحدد لاحقاً) —')}</option>
              {instructors
                .filter((inst) => {
                  const instDiv = inst.user?.division || inst.division;
                  return isSuperAdmin || !instDiv || instDiv === formData.division;
                })
                .map((inst) => {
                  const instId = inst.user?._id || inst.user?.id || inst.userId || inst._id || inst.id;
                  const instName = inst.user?.fullName || inst.fullName || inst.name || tx('Instructor', 'محاضر');
                  const instEmail = inst.user?.email || inst.email || '';
                  return (
                    <option key={instId} value={instId}>
                      {instName} ({instEmail}) {inst.title ? `— ${inst.title}` : ''}
                    </option>
                  );
                })}
            </select>
            <div className="form-text" style={{ fontSize: '0.78rem' }}>
              {tx('Authoritative instructor assigned to lead this course and receive enrolled student cohorts.', 'المحاضر المعتمد المعين لقيادة هذا المساق واستلام دفعات الطلاب المسجلين.')}
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Program Category', 'تصنيف البرنامج')}
              </label>
              <select
                className="form-select"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              >
                <option value="Space Engineering">{tx('Space Engineering', 'هندسة الفضاء')}</option>
                <option value="Satellite Operations">{tx('Satellite Operations', 'تشغيل الأقمار الصناعية')}</option>
                <option value="Astronomy & Astrophysics">{tx('Astronomy & Astrophysics', 'الفلك والفيزياء الفلكية')}</option>
                <option value="Rocketry & Propulsion">{tx('Rocketry & Propulsion', 'الصواريخ والدفع')}</option>
                <option value="Earth Observation">{tx('Earth Observation', 'رصد الأرض')}</option>
                <option value="Space Architecture & Policy">{tx('Space Architecture & Policy', 'عمارة وسياسات الفضاء')}</option>
                <option value="General Space Exploration">{tx('General Space Exploration', 'استكشاف الفضاء العام')}</option>
              </select>
            </div>

            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Transportation Logistics', 'ترتيبات الانتقال')}
              </label>
              <select
                className="form-select"
                value={formData.transportationOption}
                onChange={(e) => setFormData({ ...formData, transportationOption: e.target.value })}
              >
                <option value="NONE">{tx('None / Self-Arranged', 'لا يوجد / انتقال ذاتي')}</option>
                <option value="BUS_SHUTTLE">{tx('Academy Shuttle Bus', 'حافلة الأكاديمية')}</option>
                <option value="METRO_CONNECT">{tx('Metro Feeder Hub Transfer', 'نقطة توصيل محطة المترو')}</option>
              </select>
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-4">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Registration Opens', 'بداية التسجيل')}
              </label>
              <input
                type="date"
                className="form-control"
                value={formData.registrationStartDate}
                onChange={(e) => setFormData({ ...formData, registrationStartDate: e.target.value })}
              />
            </div>
            <div className="col-sm-4">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Registration Closes', 'نهاية التسجيل')}
              </label>
              <input
                type="date"
                className="form-control"
                value={formData.registrationEndDate}
                onChange={(e) => setFormData({ ...formData, registrationEndDate: e.target.value })}
              />
            </div>
            <div className="col-sm-4">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Reopening / Waitlist Date', 'تاريخ إعادة الفتح / قائمة الانتظار')}
              </label>
              <input
                type="date"
                className="form-control"
                value={formData.reopeningDate}
                onChange={(e) => setFormData({ ...formData, reopeningDate: e.target.value })}
              />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Training Start Date', 'تاريخ بدء التدريب')}
              </label>
              <input
                type="date"
                className="form-control"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Training End Date', 'تاريخ انتهاء التدريب')}
              </label>
              <input
                type="date"
                className="form-control"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Required Education', 'المؤهل التعليمي المطلوب')}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. STEM High School / B.Sc. Engineering', 'مثال: ثانوية STEM / بكالوريوس هندسة')}
                value={formData.requiredEducation}
                onChange={(e) => setFormData({ ...formData, requiredEducation: e.target.value })}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Target Majors', 'التخصصات المستهدفة')}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. Aerospace, Electronics, Computer Science', 'مثال: الفضاء، الإلكترونيات، علوم الحاسب')}
                value={formData.targetMajors}
                onChange={(e) => setFormData({ ...formData, targetMajors: e.target.value })}
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Academic Prerequisites', 'المتطلبات الأكاديمية المسبقة')}
            </label>
            <input
              type="text"
              className="form-control"
              placeholder={tx('e.g. Basic Orbital Mechanics, C++ or Python proficiency', 'مثال: أساسيات ميكانيكا المدارات، إتقان C++ أو Python')}
              value={formData.prerequisites}
              onChange={(e) => setFormData({ ...formData, prerequisites: e.target.value })}
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Target Audience', 'الفئة المستهدفة')}
            </label>
            <input
              type="text"
              className="form-control"
              placeholder={tx('e.g. Undergraduate Engineering & Physics Students', 'مثال: طلاب الهندسة والفيزياء الجامعيون')}
              value={formData.targetAudience}
              onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
            />
          </div>

          <div className="mb-2">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Curriculum Description', 'وصف المنهج')}
            </label>
            <textarea
              className="form-control"
              rows={3}
              placeholder={tx('Outline course objectives, lab prerequisites, and expected outcomes...', 'وضّح أهداف المساق، متطلبات المعمل، والمخرجات المتوقعة...')}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            ></textarea>
          </div>
        </form>
      </Modal>

      {/* PROGRAM DETAILS & AUDIT TRAIL MODAL */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={tx('Program Specifications & Audit Trail', 'مواصفات البرنامج وسجل التدقيق')}
        size="lg"
        footer={
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsDetailOpen(false)}
          >
            {tx('Close', 'إغلاق')}
          </button>
        }
      >
        {detailLoading ? (
          <LoadingState message={tx('Loading program specifications...', 'جاري تحميل مواصفات البرنامج...')} />
        ) : detailProgram ? (
          <>
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>{tx('Program Overview', 'نظرة عامة على البرنامج')}</div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Title:', 'العنوان:')}</span>
                <span className={styles.detailValue}>{detailProgram.title}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Status:', 'الحالة:')}</span>
                <span className={styles.detailValue}>
                  <StatusBadge status={detailProgram.status} />
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Division Scope:', 'نطاق القسم:')}</span>
                <span className={styles.detailValue}>
                  {divLabel(detailProgram.division)}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Curriculum Level:', 'مستوى المنهج:')}</span>
                <span className={styles.detailValue}>{levelLabel(detailProgram.level)}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Delivery Mode:', 'نمط التقديم:')}</span>
                <span className={styles.detailValue}>{modeLabel(detailProgram.deliveryMode)}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Capacity:', 'السعة:')}</span>
                <span className={styles.detailValue}>{fmtNumber(detailProgram.capacity)} {tx('seats', 'مقعد')}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Enrollment Fee:', 'رسوم التسجيل:')}</span>
                <span className={styles.detailValue}>
                  {detailProgram.price > 0 ? `${fmtNumber(detailProgram.price)} ${currencyLabel}` : tx('Free / Sponsored', 'مجاني / برعاية')}
                </span>
              </div>
              {detailProgram.targetAudience && (
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Target Audience:', 'الفئة المستهدفة:')}</span>
                  <span className={styles.detailValue}>{detailProgram.targetAudience}</span>
                </div>
              )}
              {detailProgram.description && (
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Description:', 'الوصف:')}</span>
                  <span className={styles.detailValue}>{detailProgram.description}</span>
                </div>
              )}
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Created By:', 'أُنشئ بواسطة:')}</span>
                <span className={styles.detailValue}>
                  {detailProgram.createdBy?.fullName || tx('Administrator', 'المسؤول')} (
                  {detailProgram.createdBy?.email || 'esa.dev'})
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Created On:', 'تاريخ الإنشاء:')}</span>
                <span className={styles.detailValue}>
                  {detailProgram.createdAt ? fmtDateTime(detailProgram.createdAt) : '—'}
                </span>
              </div>
              {detailProgram.updatedBy && (
                <div className={styles.detailRow}>
                  <span className={styles.detailKey}>{tx('Last Updated By:', 'آخر تحديث بواسطة:')}</span>
                  <span className={styles.detailValue}>
                    {detailProgram.updatedBy?.fullName} ({detailProgram.updatedBy?.email})
                  </span>
                </div>
              )}
            </div>

            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                {tx('Audit Trail', 'سجل التدقيق')} ({fmtNumber(detailAuditLogs.length)})
              </div>
              {detailAuditLogs.length ? (
                <div className="table-responsive">
                  <table className={styles.auditTable}>
                    <thead>
                      <tr>
                        <th>{tx('Action', 'الإجراء')}</th>
                        <th>{tx('Actor', 'المنفذ')}</th>
                        <th>{tx('Timestamp', 'التاريخ والوقت')}</th>
                        <th>{tx('Division', 'القسم')}</th>
                        <th>{tx('Details / Notes', 'التفاصيل / الملاحظات')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailAuditLogs.map((log) => (
                        <tr key={log.id || log._id}>
                          <td>
                            <span className="badge bg-light text-dark border">
                              {log.action}
                            </span>
                          </td>
                          <td>{log.user?.fullName || log.actor?.fullName || tx('System', 'النظام')}</td>
                          <td>{fmtDateTime(log.timestamp)}</td>
                          <td>{log.division ? divLabel(log.division) : '—'}</td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--esa-text-secondary)' }}>
                            {log.reason || JSON.stringify(log.after || '')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-secondary p-3 text-center" style={{ fontSize: '0.85rem' }}>
                  {tx('No historical audit entries found for this program.', 'لم يتم العثور على قيود تدقيق تاريخية لهذا البرنامج.')}
                </div>
              )}
            </div>
          </>
        ) : null}
      </Modal>

      {/* CONFIRM STATUS ACTION MODAL (PUBLISH, PAUSE OR ARCHIVE) */}
      {confirmAction && (
        <ConfirmModal
          isOpen={!!confirmAction}
          onClose={() => !actionLoading && setConfirmAction(null)}
          onConfirm={handleConfirmAction}
          title={
            confirmAction.type === 'PUBLISH'
              ? tx('Publish Program', 'نشر البرنامج')
              : confirmAction.type === 'UNPUBLISH'
              ? tx('Pause Admissions (Return to Draft)', 'إيقاف القبول مؤقتاً (إعادة إلى مسودة)')
              : tx('Archive Program', 'أرشفة البرنامج')
          }
          message={
            confirmAction.type === 'PUBLISH' ? (
              <>
                {tx('Are you sure you want to publish', 'هل أنت متأكد من نشر')}{' '}
                <strong>{confirmAction.program.title}</strong>؟
                <br />
                <span className="text-success mt-2 d-block" style={{ fontSize: '0.85rem' }}>
                  {tx(
                    'This will transition status from Draft to Active, allowing students to discover and submit applications for this program.',
                    'سينقل هذا الحالة من مسودة إلى نشط، مما يتيح للطلاب استكشاف البرنامج وتقديم طلبات الالتحاق.'
                  )}
                </span>
              </>
            ) : confirmAction.type === 'UNPUBLISH' ? (
              <>
                {tx('Are you sure you want to pause admissions for', 'هل أنت متأكد من إيقاف القبول مؤقتاً لبرنامج')}{' '}
                <strong>{confirmAction.program.title}</strong>؟
                <br />
                <span className="text-warning mt-2 d-block" style={{ fontSize: '0.85rem' }}>
                  {tx(
                    'This will return the program status to Draft, closing student applications until published again.',
                    'سيعيد هذا حالة البرنامج إلى مسودة، مما يغلق تقديم الطلاب لحين إعادة نشره.'
                  )}
                </span>
              </>
            ) : (
              <>
                {tx('Are you sure you want to archive', 'هل أنت متأكد من أرشفة')}{' '}
                <strong>{confirmAction.program.title}</strong>؟
                <br />
                <span className="text-danger mt-2 d-block" style={{ fontSize: '0.85rem' }}>
                  <strong>{tx('Warning:', 'تحذير:')}</strong>{' '}
                  {tx(
                    'Archiving will permanently close admissions for this program. Per Academy business rules, archived programs cannot be reactivated. Historical records, applications, and audit trails will be preserved.',
                    'ستؤدي الأرشفة إلى إغلاق القبول لهذا البرنامج نهائياً. وفقاً لقواعد الأكاديمية، لا يمكن إعادة تفعيل البرامج المؤرشفة. سيتم الحفاظ على السجلات التاريخية والطلبات وسجلات التدقيق.'
                  )}
                </span>
              </>
            )
          }
          confirmText={
            confirmAction.type === 'PUBLISH'
              ? tx('Publish Program', 'نشر البرنامج')
              : confirmAction.type === 'UNPUBLISH'
              ? tx('Pause Admissions', 'إيقاف القبول')
              : tx('Archive Program', 'أرشفة البرنامج')
          }
          confirmTone={
            confirmAction.type === 'PUBLISH'
              ? 'success'
              : confirmAction.type === 'UNPUBLISH'
              ? 'warning'
              : 'danger'
          }
          loading={actionLoading}
          icon={
            confirmAction.type === 'PUBLISH'
              ? 'fa-rocket'
              : confirmAction.type === 'UNPUBLISH'
              ? 'fa-pause'
              : 'fa-box-archive'
          }
        />
      )}

      {/* CONFIRM DELETE / ARCHIVE PROGRAM MODAL */}
      {deleteConfirmProgram && (
        <ConfirmModal
          isOpen={!!deleteConfirmProgram}
          onClose={() => !deleteLoading && setDeleteConfirmProgram(null)}
          onConfirm={handleDeleteProgram}
          title={tx('Delete / Archive Program', 'حذف / أرشفة البرنامج')}
          message={
            <div>
              <p>
                {tx('Are you sure you want to delete or archive', 'هل أنت متأكد من رغبتك في حذف أو أرشفة')}{' '}
                <strong>{deleteConfirmProgram.title}</strong>؟
              </p>
              <div className="alert alert-warning py-2 px-3 mb-0" style={{ fontSize: '0.84rem' }}>
                <i className="fa-solid fa-shield-halved me-1" aria-hidden="true"></i>
                <strong>{tx('Safety Guarantee:', 'ضمان الأمان:')}</strong>{' '}
                {tx(
                  'If this program is referenced by existing student applications, cohorts, enrollments, invoices, or certificates, the system will safely archive it to preserve audit and operational integrity. Only completely unreferenced records will be purged.',
                  'إذا كان هذا البرنامج مرتبطاً بطلبات طلاب أو دفعات أو تسجيلات أو فواتير أو شهادات حالية، فسيقوم النظام بأرشفته بأمان للحفاظ على سلامة التدقيق والعمليات. يتم حذف السجلات غير المرتبطة نهائياً فقط.'
                )}
              </div>
            </div>
          }
          confirmText={tx('Proceed Delete/Archive', 'متابعة الحذف / الأرشفة')}
          confirmTone="danger"
          loading={deleteLoading}
          icon="fa-trash-can"
        />
      )}

      {/* ASSIGN / REASSIGN INSTRUCTOR MODAL */}
      {assigningProgram && (
        <Modal
          isOpen={!!assigningProgram}
          onClose={() => !assignLoading && setAssigningProgram(null)}
          title={`${tx('Assign Instructor —', 'تعيين محاضر —')} ${assigningProgram.title}`}
          subtitle={tx('Authoritative course instructor assignment across Student, Instructor, and Admin portals.', 'تعيين المحاضر المعتمد للمساق عبر بوابات الطالب والمحاضر والإدارة.')}
          size="md"
        >
          <form onSubmit={handleAssignInstructorSubmit}>
            <div className="alert alert-info py-2 px-3 mb-3" style={{ fontSize: '0.85rem' }}>
              <i className="fa-solid fa-circle-info me-1"></i>
              {tx(
                'Assigning or reassigning an instructor synchronizes the course curriculum and active student rosters across all portals.',
                'يؤدي تعيين أو إعادة تعيين المحاضر إلى مزامنة منهج المساق وقوائم الطلاب النشطين عبر جميع البوابات.'
              )}
            </div>

            {assignError && (
              <div className="alert alert-danger py-2 px-3 mb-3" style={{ fontSize: '0.84rem' }}>
                <i className="fa-solid fa-triangle-exclamation me-1"></i> {assignError}
              </div>
            )}

            {assignSuccess && (
              <div className="alert alert-success py-2 px-3 mb-3" style={{ fontSize: '0.84rem' }}>
                <i className="fa-solid fa-circle-check me-1"></i> {assignSuccess}
              </div>
            )}

            <div className="mb-3">
              <label htmlFor="assign-inst-select" className="form-label small fw-semibold">
                {tx('Select Instructor *', 'اختر المحاضر *')}
              </label>
              <select
                id="assign-inst-select"
                className="form-select form-select-sm"
                value={selectedInstructorId}
                onChange={(e) => setSelectedInstructorId(e.target.value)}
                disabled={assignLoading}
                required
              >
                <option value="">{tx('— Choose Instructor —', '— اختر المحاضر —')}</option>
                {instructors
                  .filter((inst) => {
                    const instDiv = inst.user?.division || inst.division;
                    return isSuperAdmin || !instDiv || instDiv === assigningProgram.division;
                  })
                  .map((inst) => {
                    const instId = inst.user?._id || inst.user?.id || inst.userId || inst._id || inst.id;
                    const instName = inst.user?.fullName || inst.fullName || inst.name || tx('Instructor', 'محاضر');
                    const instEmail = inst.user?.email || inst.email || '';
                    return (
                      <option key={instId} value={instId}>
                        {instName} ({instEmail}) {inst.title ? `— ${inst.title}` : ''}
                      </option>
                    );
                  })}
              </select>
              <div className="form-text" style={{ fontSize: '0.78rem' }}>
                {tx('Eligible instructors for the', 'المحاضرون المؤهلون لقسم')} <strong>{divLabel(assigningProgram.division)}</strong>.
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="assign-reason" className="form-label small fw-semibold">
                {tx('Assignment Reason / Notes', 'سبب التعيين / ملاحظات')}
              </label>
              <input
                type="text"
                id="assign-reason"
                className="form-control form-control-sm"
                placeholder={tx('e.g. Lead faculty assignment, Semester rotation', 'مثال: تعيين المحاضر الرئيسي، تدوير الفصل الدراسي')}
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
                disabled={assignLoading}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAssigningProgram(null)}
                disabled={assignLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm d-flex align-items-center gap-1"
                disabled={assignLoading || !selectedInstructorId}
                id="btn-confirm-assign-instructor"
              >
                {assignLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                    {tx('Assigning...', 'جاري التعيين...')}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-user-check me-1" aria-hidden="true"></i> {tx('Confirm Assignment', 'تأكيد التعيين')}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* PHASE 9: PROGRAM ENROLLMENTS & CAPACITY MODAL */}
      <Modal
        isOpen={isEnrollmentsOpen}
        onClose={() => setIsEnrollmentsOpen(false)}
        title={`${tx('Program Enrollments & Capacity —', 'تسجيلات وسعة البرنامج —')} ${enrollmentProgram?.title || ''}`}
        size="xl"
      >
        {/* Capacity Summary KPI Card */}
        {enrollmentsCapacity && (
          <div className="card border-0 shadow-sm p-3 mb-3" style={{ background: '#f8fafc', borderRadius: '10px' }}>
            <div className="row g-3 text-center align-items-center">
              <div className="col-6 col-md-3">
                <div className="text-secondary small fw-semibold text-uppercase">{tx('Occupied Seats', 'المقاعد المشغولة')}</div>
                <div className="fs-4 fw-bold text-primary">
                  {fmtNumber(enrollmentsCapacity.occupied)} / {fmtNumber(enrollmentsCapacity.capacity)}
                </div>
                <div className="small text-muted">
                  {fmtNumber(enrollmentsCapacity.pendingPayment)} {tx('pending', 'معلق')} + {fmtNumber(enrollmentsCapacity.confirmed)} {tx('confirmed', 'مؤكد')}
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary small fw-semibold text-uppercase">{tx('Waitlisted', 'قائمة الانتظار')}</div>
                <div className="fs-4 fw-bold text-warning">
                  {fmtNumber(enrollmentsCapacity.waitlisted)}
                </div>
                <div className="small text-muted">{tx('Awaiting seat release', 'بانتظار إتاحة مقعد')}</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary small fw-semibold text-uppercase">{tx('Available Seats', 'المقاعد المتاحة')}</div>
                <div className="fs-4 fw-bold text-success">
                  {fmtNumber(enrollmentsCapacity.available)}
                </div>
                <div className="small text-muted">{tx('Open capacity', 'سعة مفتوحة')}</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary small fw-semibold text-uppercase">{tx('Cancelled', 'ملغى')}</div>
                <div className="fs-4 fw-bold text-secondary">
                  {fmtNumber(enrollmentsCapacity.cancelled)}
                </div>
                <div className="small text-muted">{tx('Released seats', 'مقاعد محررة')}</div>
              </div>
            </div>
          </div>
        )}

        {cancelSuccess && (
          <div className="alert alert-success py-2 px-3 mb-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
            <i className="fa-solid fa-circle-check text-success fa-lg" aria-hidden="true"></i>
            <span>{cancelSuccess}</span>
          </div>
        )}

        {invoiceSuccess && (
          <div className="alert alert-success py-2 px-3 mb-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
            <i className="fa-solid fa-circle-check text-success fa-lg" aria-hidden="true"></i>
            <span>{invoiceSuccess}</span>
          </div>
        )}

        {paymentSuccess && (
          <div className="alert alert-success py-2 px-3 mb-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
            <i className="fa-solid fa-circle-check text-success fa-lg" aria-hidden="true"></i>
            <span>{paymentSuccess}</span>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="d-flex flex-wrap gap-2 mb-3">
          {[
            { val: '', label: tx('All Enrollments', 'جميع التسجيلات') },
            { val: 'PENDING_PAYMENT', label: tx('Pending Payment', 'بانتظار الدفع') },
            { val: 'CONFIRMED', label: tx('Confirmed', 'مؤكد') },
            { val: 'WAITLISTED', label: tx('Waitlisted', 'قائمة الانتظار') },
            { val: 'CANCELLED', label: tx('Cancelled', 'ملغى') },
          ].map((f) => (
            <button
              key={f.val}
              type="button"
              className={`btn btn-sm ${enrollmentStatusFilter === f.val ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => {
                setEnrollmentStatusFilter(f.val);
                fetchProgramEnrollments(enrollmentProgram._id, f.val);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Table or Empty/Loading State */}
        {enrollmentsLoading ? (
          <LoadingState message={tx('Retrieving program enrollments and capacity...', 'جاري استرداد تسجيلات وسعة البرنامج...')} />
        ) : enrollmentsError ? (
          <ErrorState message={enrollmentsError} onRetry={() => fetchProgramEnrollments(enrollmentProgram._id, enrollmentStatusFilter)} />
        ) : enrollmentsList.length === 0 ? (
          <div className="text-center py-5 text-secondary">
            <i className="fa-solid fa-users fa-3x mb-3 text-muted" aria-hidden="true"></i>
            <p className="mb-0">{tx('No enrollments found for this program matching the selected filter.', 'لم يتم العثور على تسجيلات لهذا البرنامج مطابقة للفلتر المحدد.')}</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0" style={{ fontSize: '0.85rem' }}>
              <thead className="table-light">
                <tr>
                  <th>{tx('Student', 'الطالب')}</th>
                  <th>{tx('Status', 'الحالة')}</th>
                  <th>{tx('Enrolled Date', 'تاريخ التسجيل')}</th>
                  <th>{tx('Details / Billing', 'التفاصيل / الفوترة')}</th>
                  <th className="text-end">{tx('Actions', 'الإجراءات')}</th>
                </tr>
              </thead>
              <tbody>
                {enrollmentsList.map((enr) => {
                  const isCancellable = ['PENDING_PAYMENT', 'CONFIRMED', 'WAITLISTED'].includes(enr.status);
                  const canGenerateInvoice =
                    enr.status === 'PENDING_PAYMENT' &&
                    (!enr.invoice || enr.invoice.status === 'EXPIRED' || enr.invoice.status === 'CANCELLED');
                  const canRecordPayment =
                    enr.status === 'PENDING_PAYMENT' && enr.invoice && enr.invoice.status === 'PENDING';

                  return (
                    <tr key={enr._id}>
                      <td>
                        <div className="fw-semibold text-dark">{enr.student?.fullName || tx('Student', 'طالب')}</div>
                        <div className="text-muted small">{enr.student?.email || '—'}</div>
                      </td>
                      <td>
                        <StatusBadge status={enr.status} />
                      </td>
                      <td>
                        {enr.enrolledAt ? fmtDate(enr.enrolledAt) : '—'}
                      </td>
                      <td className="text-secondary small">
                        {enr.status === 'CANCELLED' ? (
                          <span className="text-danger">{tx('Cancelled:', 'ملغى:')} {enr.cancelReason || tx('Admin action', 'إجراء إداري')}</span>
                        ) : enr.status === 'WAITLISTED' ? (
                          <span className="text-warning">{tx('On queue (FIFO priority)', 'في قائمة الانتظار (حسب الأولوية)')}</span>
                        ) : (
                          <div>
                            <span className="text-success fw-semibold">{tx('Reserved seat', 'مقعد محجوز')}</span>
                            {enr.invoice && (
                              <div className="mt-1 d-flex align-items-center gap-1">
                                <span className="font-monospace small">{enr.invoice.invoiceNumber}</span>
                                <StatusBadge status={enr.invoice.status} />
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="d-flex align-items-center justify-content-end gap-1">
                          {canGenerateInvoice && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => {
                                setInvoiceError('');
                                setInvoiceNotes('');
                                setInvoiceDueHours(72);
                                setGeneratingInvoiceEnrollment(enr);
                              }}
                              id={`btn-generate-invoice-${enr._id}`}
                            >
                              <i className="fa-solid fa-file-invoice me-1" aria-hidden="true"></i> {tx('Invoice', 'فاتورة')}
                            </button>
                          )}
                          {canRecordPayment && (
                            <button
                              type="button"
                              className="btn btn-outline-success btn-sm"
                              onClick={() => {
                                setPaymentError('');
                                setPaymentAmount(enr.invoice.amount);
                                setPaymentReference('');
                                setPaymentNotes('');
                                setPaymentMethod('BANK_TRANSFER');
                                setPayingEnrollment(enr);
                              }}
                              id={`btn-record-payment-${enr._id}`}
                            >
                              <i className="fa-solid fa-credit-card me-1" aria-hidden="true"></i> {tx('Pay', 'دفع')}
                            </button>
                          )}
                          {isCancellable && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => {
                                setCancelError('');
                                setCancelReason('');
                                setCancellingEnrollment(enr);
                              }}
                              id={`btn-cancel-enrollment-${enr._id}`}
                            >
                              <i className="fa-solid fa-xmark me-1" aria-hidden="true"></i> {tx('Cancel', 'إلغاء')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* CONFIRM CANCELLATION MODAL */}
      {cancellingEnrollment && (
        <ConfirmModal
          isOpen={!!cancellingEnrollment}
          onClose={() => !cancelLoading && setCancellingEnrollment(null)}
          onConfirm={handleCancelEnrollment}
          title={tx('Confirm Enrollment Cancellation', 'تأكيد إلغاء التسجيل')}
          message={
            <div>
              <p className="mb-2">
                {tx('Are you sure you want to cancel the enrollment for', 'هل أنت متأكد من إلغاء تسجيل')}{' '}
                <strong>{cancellingEnrollment.student?.fullName}</strong>؟
              </p>
              <div className="alert alert-warning py-2 px-3 mb-2" style={{ fontSize: '0.82rem' }}>
                <i className="fa-solid fa-triangle-exclamation me-1" aria-hidden="true"></i>
                {tx(
                  'Cancellation will release the reserved seat. If any eligible students are on the waiting list, the oldest waitlisted student will be automatically promoted to reserved seat (FIFO).',
                  'سيحرر الإلغاء المقعد المحجوز. وفي حال وجود طلاب مؤهلين في قائمة الانتظار، سيتم تصعيد أقدمهم تلقائياً إلى مقعد محجوز.'
                )}
              </div>
              <div className="mt-2">
                <label htmlFor="cancel-reason-input" className="form-label small fw-semibold">
                  {tx('Cancellation Reason:', 'سبب الإلغاء:')}
                </label>
                <input
                  type="text"
                  id="cancel-reason-input"
                  className="form-control form-control-sm"
                  placeholder={tx('e.g., Student withdrew, requested refund, or duplicate record', 'مثال: انسحاب الطالب، طلب استرداد، أو سجل مكرر')}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  disabled={cancelLoading}
                />
              </div>
              {cancelError && (
                <div className="alert alert-danger py-1 px-2 mt-2 mb-0" style={{ fontSize: '0.82rem' }}>
                  {cancelError}
                </div>
              )}
            </div>
          }
          confirmText={tx('Cancel Enrollment', 'إلغاء التسجيل')}
          confirmTone="danger"
          loading={cancelLoading}
          icon="fa-user-xmark"
        />
      )}

      {/* GENERATE INVOICE MODAL */}
      {generatingInvoiceEnrollment && (
        <Modal
          isOpen={!!generatingInvoiceEnrollment}
          onClose={() => !invoiceLoading && setGeneratingInvoiceEnrollment(null)}
          title={`${tx('Generate Invoice for', 'إصدار فاتورة لـ')} ${generatingInvoiceEnrollment.student?.fullName || tx('Student', 'الطالب')}`}
          size="md"
        >
          <div>
            <div className="alert alert-info py-2 px-3 mb-3" style={{ fontSize: '0.85rem' }}>
              <i className="fa-solid fa-circle-info me-1"></i>
              {tx('Generates an administrative billing invoice for this pending enrollment. Program price is locked from the official program curriculum', 'يصدر فاتورة مالية إدارية لهذا التسجيل المعلق. سعر البرنامج محدد من المنهج الرسمي للبرنامج')} (<strong>{fmtNumber(enrollmentProgram?.price || 0)} {currencyLabel}</strong>).
            </div>

            {invoiceError && (
              <div className="alert alert-danger py-1 px-2 mb-3" style={{ fontSize: '0.82rem' }}>
                {invoiceError}
              </div>
            )}

            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary">
                {tx('Program & Pricing', 'البرنامج والرسوم')}
              </label>
              <div className="p-2 rounded bg-light border fw-semibold">
                {enrollmentProgram?.title} — {fmtNumber(Number(enrollmentProgram?.price || 0))} {currencyLabel}
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="invoice-due-hours" className="form-label small fw-semibold">
                {tx('Payment Deadline Window (Hours) *', 'مهلة الدفع (بالساعات) *')}
              </label>
              <input
                type="number"
                id="invoice-due-hours"
                className="form-control form-control-sm"
                value={invoiceDueHours}
                onChange={(e) => setInvoiceDueHours(e.target.value)}
                min="1"
                max="720"
                disabled={invoiceLoading}
              />
              <div className="form-text small">
                {tx('Default: 72 hours. Unpaid invoices past this window are subject to the automated deadline sweep.', 'الافتراضي: 72 ساعة. الفواتير غير المدفوعة بعد الموعد تخضع للإلغاء الآلي.')}
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="invoice-notes" className="form-label small fw-semibold">
                {tx('Invoice Notes', 'ملاحظات الفاتورة')}
              </label>
              <textarea
                id="invoice-notes"
                className="form-control form-control-sm"
                rows={2}
                placeholder={tx('Optional billing remarks or payment terms...', 'ملاحظات فوترة اختيارية أو شروط الدفع...')}
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                disabled={invoiceLoading}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setGeneratingInvoiceEnrollment(null)}
                disabled={invoiceLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm d-flex align-items-center gap-1"
                onClick={handleGenerateInvoice}
                disabled={invoiceLoading}
                id="btn-confirm-generate-invoice"
              >
                {invoiceLoading ? (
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

      {/* RECORD PAYMENT MODAL */}
      {payingEnrollment && (
        <Modal
          isOpen={!!payingEnrollment}
          onClose={() => !paymentLoading && setPayingEnrollment(null)}
          title={`${tx('Record Payment for', 'تسجيل دفعة لـ')} ${payingEnrollment.student?.fullName || tx('Student', 'الطالب')}`}
          size="md"
        >
          <form onSubmit={handleRecordPayment}>
            <div className="alert alert-info py-2 px-3 mb-3" style={{ fontSize: '0.85rem' }}>
              <i className="fa-solid fa-circle-info me-1"></i>
              {tx('Recording payment will create an immutable transaction against Invoice', 'سيؤدي تسجيل الدفع إلى إنشاء معاملة غير قابلة للتعديل للفاتورة')}{' '}
              <strong>{payingEnrollment.invoice?.invoiceNumber}</strong>. {tx('Settling the full amount', 'سداد المبلغ الكامل')} (
              <strong>{fmtNumber(payingEnrollment.invoice?.amount)} {currencyLabel}</strong>) {tx('transitions this enrollment to CONFIRMED.', 'ينقل هذا التسجيل إلى مؤكد.')}
            </div>

            {paymentError && (
              <div className="alert alert-danger py-1 px-2 mb-3" style={{ fontSize: '0.82rem' }}>
                {paymentError}
              </div>
            )}

            <div className="mb-3">
              <label htmlFor="prog-payment-amount" className="form-label small fw-semibold">
                {tx('Payment Amount (EGP) *', 'مبلغ الدفع (ج.م) *')}
              </label>
              <input
                type="number"
                id="prog-payment-amount"
                className="form-control form-control-sm"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                min="1"
                step="any"
                required
                disabled={paymentLoading}
              />
            </div>

            <div className="mb-3">
              <label htmlFor="prog-payment-method" className="form-label small fw-semibold">
                {tx('Payment Method *', 'طريقة الدفع *')}
              </label>
              <select
                id="prog-payment-method"
                className="form-select form-select-sm"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                disabled={paymentLoading}
              >
                <option value={PAYMENT_METHOD.BANK_TRANSFER}>{tx('Bank Transfer', 'تحويل بنكي')}</option>
                <option value={PAYMENT_METHOD.CASH}>{tx('Cash (Receipt)', 'نقدي (إيصال)')}</option>
                <option value={PAYMENT_METHOD.CARD}>{tx('Credit/Debit Card (POS)', 'بطاقة ائتمان/خصم')}</option>
                <option value={PAYMENT_METHOD.OTHER}>{tx('Other / Sponsor', 'أخرى / جهة راعية')}</option>
              </select>
            </div>

            <div className="mb-3">
              <label htmlFor="prog-payment-ref" className="form-label small fw-semibold">
                {tx('Transaction Reference / Receipt #', 'مرجع المعاملة / رقم الإيصال')}
              </label>
              <input
                type="text"
                id="prog-payment-ref"
                className="form-control form-control-sm"
                placeholder={tx('e.g. TRF-10294, Cash Receipt #502', 'مثال: TRF-10294، إيصال نقدي #502')}
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                disabled={paymentLoading}
              />
            </div>

            <div className="mb-3">
              <label htmlFor="prog-payment-notes" className="form-label small fw-semibold">
                {tx('Notes', 'ملاحظات')}
              </label>
              <textarea
                id="prog-payment-notes"
                className="form-control form-control-sm"
                rows={2}
                placeholder={tx('Optional teller notes...', 'ملاحظات أمين الصندوق اختيارية...')}
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                disabled={paymentLoading}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPayingEnrollment(null)}
                disabled={paymentLoading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-success btn-sm d-flex align-items-center gap-1"
                disabled={paymentLoading}
                id="btn-confirm-prog-record-payment"
              >
                {paymentLoading ? (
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
