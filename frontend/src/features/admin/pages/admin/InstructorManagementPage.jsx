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
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISIONS, DIVISION_LABELS, ROLE_TO_DIVISION } from '../../constants/divisions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './InstructorManagementPage.module.css';

export default function InstructorManagementPage() {
  const { division: routeDivision } = useParams();
  const { user } = useAuth();
  const { tx, fmtDate, fmtDateTime, fmtNumber } = useI18n();

  const STATUS_OPTIONS = [
    { value: '', label: tx('All Statuses', 'جميع الحالات') },
    { value: 'true', label: tx('Active', 'نشط') },
    { value: 'false', label: tx('Inactive', 'غير نشط') },
  ];

  const DIVISION_OPTIONS = [
    { value: '', label: tx('All Divisions', 'جميع القطاعات') },
    { value: DIVISIONS.PRE_UNIVERSITY, label: tx('Pre-University', 'ما قبل الجامعي') },
    { value: DIVISIONS.UNIVERSITY, label: tx('University', 'الجامعي') },
  ];

  const divLabel = (d) =>
    d === DIVISIONS.PRE_UNIVERSITY ? tx('Pre-University', 'ما قبل الجامعي') : d === DIVISIONS.UNIVERSITY ? tx('University', 'الجامعي') : (DIVISION_LABELS[d] || d || '—');

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const currentDivision = routeDivision || ROLE_TO_DIVISION[user?.role];

  const [instructors, setInstructors] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState(isSuperAdmin ? routeDivision || '' : currentDivision);
  const [page, setPage] = useState(1);

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    password: '',
    division: currentDivision || DIVISIONS.PRE_UNIVERSITY,
    title: '',
    specialization: '',
    phone: '',
    bio: '',
  });

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editInstructor, setEditInstructor] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [editForm, setEditForm] = useState({
    fullName: '',
    title: '',
    specialization: '',
    phone: '',
    bio: '',
    division: '',
  });

  // Detail Modal State
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailInstructor, setDetailInstructor] = useState(null);
  const [detailAuditLogs, setDetailAuditLogs] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Status Toggle Confirm Modal
  const [confirmInstructor, setConfirmInstructor] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Course Access Sync State
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  const fetchInstructors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== '') params.isActive = statusFilter;

      const activeDivision = isSuperAdmin ? divisionFilter : currentDivision;
      const res = await adminService.listInstructors(activeDivision, params);
      setInstructors(res.data?.instructors || []);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err.message || tx('Failed to load instructors', 'تعذر تحميل قائمة المدربين'));
    } finally {
      setLoading(false);
    }
  }, [currentDivision, divisionFilter, isSuperAdmin, page, search, statusFilter, tx]);

  useEffect(() => {
    fetchInstructors();
  }, [fetchInstructors]);

  // Handle open create modal
  const handleOpenCreate = () => {
    setCreateForm({
      fullName: '',
      email: '',
      password: '',
      division: (isSuperAdmin ? divisionFilter : currentDivision) || DIVISIONS.PRE_UNIVERSITY,
      title: tx('Space Systems Instructor', 'مدرب أنظمة الفضاء'),
      specialization: '',
      phone: '',
      bio: '',
    });
    setCreateError('');
    setIsCreateOpen(true);
  };

  // Handle open edit modal
  const handleOpenEdit = (inst) => {
    setEditInstructor(inst);
    setEditForm({
      fullName: inst.user?.fullName || '',
      title: inst.title || '',
      specialization: inst.specialization || '',
      phone: inst.phone || '',
      bio: inst.bio || '',
      division: inst.division || DIVISIONS.PRE_UNIVERSITY,
    });
    setEditError('');
    setIsEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editInstructor) return;
    setEditLoading(true);
    setEditError('');
    try {
      await adminService.updateInstructor(editInstructor._id, editForm);
      setIsEditOpen(false);
      setEditInstructor(null);
      fetchInstructors();
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || tx('Failed to update instructor profile', 'تعذر تحديث ملف المدرب'));
    } finally {
      setEditLoading(false);
    }
  };

  // Submit Create Instructor
  const handleCreateSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setCreateError('');

    if (!createForm.fullName.trim() || createForm.fullName.trim().length < 2) {
      setCreateError(tx('Full Name must be at least 2 characters', 'يجب أن يتكون الاسم الكامل من حرفين على الأقل'));
      return;
    }
    if (!createForm.email.trim() || !/^\S+@\S+\.\S+$/.test(createForm.email.trim())) {
      setCreateError(tx('A valid email address is required', 'يلزم إدخال بريد إلكتروني صالح'));
      return;
    }
    if (!createForm.password || createForm.password.length < 8) {
      setCreateError(tx('Password must be at least 8 characters', 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل'));
      return;
    }

    setCreateLoading(true);
    try {
      await adminService.createInstructor(createForm);
      setIsCreateOpen(false);
      fetchInstructors();
    } catch (err) {
      setCreateError(err.message || tx('Failed to create instructor', 'تعذر إنشاء حساب المدرب'));
    } finally {
      setCreateLoading(false);
    }
  };

  // Handle Open Detail Modal
  const handleOpenDetail = async (inst) => {
    setIsDetailOpen(true);
    setDetailInstructor(inst);
    setDetailLoading(true);
    try {
      const res = await adminService.getInstructor(inst.id || inst._id);
      setDetailInstructor(res.instructor);
      setDetailAuditLogs(res.auditLogs || []);
    } catch (err) {
      setDetailAuditLogs([]);
    } finally {
      setDetailLoading(false);
    }
  };

  // Handle Status Toggle Confirmation
  const handleConfirmStatusToggle = async () => {
    if (!confirmInstructor) return;
    setStatusLoading(true);
    try {
      const newStatus = !confirmInstructor.isActive;
      await adminService.updateInstructorStatus(confirmInstructor.id || confirmInstructor._id, newStatus);
      setConfirmInstructor(null);
      fetchInstructors();
    } catch (err) {
      alert(err.message || tx('Failed to update instructor status', 'تعذر تحديث حالة المدرب'));
    } finally {
      setStatusLoading(false);
    }
  };

  // Handle Course Access Synchronization
  const handleSyncAllAccess = async () => {
    setSyncLoading(true);
    setSyncMessage('');
    try {
      const res = await adminService.syncAllInstructorsAccess();
      setSyncMessage(res.message || tx('Instructor course access periods synchronized.', 'تمت مزامنة فترات وصول المدربين للدورات.'));
      fetchInstructors();
      setTimeout(() => setSyncMessage(''), 5000);
    } catch (err) {
      alert(err.message || tx('Failed to sync instructor access periods', 'تعذر مزامنة فترات وصول المدربين'));
    } finally {
      setSyncLoading(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'IN';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const totalCount = meta?.total ?? instructors.length;
  const activeCount = instructors.filter((i) => i.isActive).length;
  const inactiveCount = instructors.filter((i) => !i.isActive).length;

  const columns = [
    {
      key: 'instructor',
      label: tx('Instructor', 'المدرب'),
      render: (row) => (
        <div className={styles.userCell}>
          <div className={styles.avatar}>{getInitials(row.user?.fullName)}</div>
          <div>
            <div className={styles.userName}>{row.user?.fullName || '—'}</div>
            <div className={styles.userEmail}>{row.user?.email || '—'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'specialization',
      label: tx('Title & Specialization', 'اللقب والتخصص'),
      render: (row) => (
        <div>
          <div className="fw-semibold text-dark" style={{ fontSize: '0.88rem' }}>
            {row.title || tx('Instructor', 'مدرب')}
          </div>
          <div className="text-secondary" style={{ fontSize: '0.8rem' }}>
            {row.specialization || tx('Space Academy Curriculum', 'مناهج أكاديمية الفضاء')}
          </div>
        </div>
      ),
    },
    {
      key: 'division',
      label: tx('Assigned Division', 'القطاع المعيّن'),
      render: (row) => (
        <span className={styles.divisionTag}>
          <i
            className={`fa-solid ${
              row.division === DIVISIONS.PRE_UNIVERSITY ? 'fa-school text-info' : 'fa-graduation-cap text-warning'
            }`}
            aria-hidden="true"
          ></i>
          {divLabel(row.division)}
        </span>
      ),
    },
    {
      key: 'status',
      label: tx('Status', 'الحالة'),
      render: (row) => <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'createdAt',
      label: tx('Provisioned On', 'تاريخ الإنشاء'),
      render: (row) => (
        <span className="text-secondary" style={{ fontSize: '0.85rem' }}>
          {row.user?.createdAt ? fmtDate(row.user.createdAt) : '—'}
        </span>
      ),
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
            className="btn btn-outline-primary btn-sm"
            onClick={() => handleOpenEdit(row)}
            title={tx('Edit instructor profile and faculty credentials', 'تعديل ملف المدرب وبيانات هيئة التدريس')}
          >
            {tx('Edit', 'تعديل')}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${row.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
            onClick={() => setConfirmInstructor(row)}
          >
            {row.isActive ? tx('Deactivate', 'تعطيل') : tx('Activate', 'تفعيل')}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={tx('Instructor Management', 'إدارة المدربين')}
        subtitle={
          currentDivision
            ? tx(`Manage space academy instructors assigned to ${divLabel(currentDivision)} division.`, `إدارة مدربي أكاديمية الفضاء المعينين لقطاع ${divLabel(currentDivision)}.`)
            : tx('Manage space academy instructors across all divisions.', 'إدارة مدربي أكاديمية الفضاء عبر جميع القطاعات.')
        }
        actions={
          <div className="d-flex gap-2">
            <button
              type="button"
              id="btn-sync-all-instructor-access"
              className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1"
              onClick={handleSyncAllAccess}
              disabled={syncLoading}
              title={tx('Recalculate and synchronize course-limited access windows based on active cohort assignments', 'إعادة احتساب ومزامنة فترات الوصول للدورات بناءً على المجموعات النشطة')}
            >
              <i className={`fa-solid fa-arrows-rotate ${syncLoading ? 'fa-spin' : ''}`} aria-hidden="true"></i>
              <span>{syncLoading ? tx('Syncing...', 'جارٍ المزامنة...') : tx('Sync Access Period', 'مزامنة فترات الوصول')}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm d-flex align-items-center gap-1"
              onClick={handleOpenCreate}
            >
              <i className="fa-solid fa-user-plus" aria-hidden="true"></i>
              <span>{tx('Create Instructor', 'إنشاء مدرب')}</span>
            </button>
          </div>
        }
      />

      {syncMessage && (
        <div className="alert alert-success alert-dismissible fade show d-flex align-items-center gap-2 mb-3" role="alert">
          <i className="fa-solid fa-circle-check"></i>
          <div>{syncMessage}</div>
          <button type="button" className="btn-close" onClick={() => setSyncMessage('')}></button>
        </div>
      )}

      {/* KPI Cards */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconNavy}`}>
            <i className="fa-solid fa-chalkboard-user" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Total Instructors', 'إجمالي المدربين')}</div>
            <div className={styles.summaryVal}>{fmtNumber(totalCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconSuccess}`}>
            <i className="fa-solid fa-user-check" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Active Accounts', 'الحسابات النشطة')}</div>
            <div className={styles.summaryVal}>{fmtNumber(activeCount)}</div>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconDanger}`}>
            <i className="fa-solid fa-user-slash" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Deactivated', 'المعطلة')}</div>
            <div className={styles.summaryVal}>{fmtNumber(inactiveCount)}</div>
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
            placeholder={tx('Search by instructor name or email...', 'ابحث باسم المدرب أو البريد الإلكتروني...')}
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
            ]}
          />
        </div>
      </div>

      {/* Main Table or Loading / Error */}
      {loading && !instructors.length ? (
        <LoadingState message={tx('Loading instructors...', 'جارٍ تحميل المدربين...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchInstructors} />
      ) : (
        <DataTable
          columns={columns}
          rows={instructors}
          emptyTitle={tx('No instructors found', 'لم يتم العثور على مدربين')}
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

      {/* CREATE INSTRUCTOR MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => !createLoading && setIsCreateOpen(false)}
        title={tx('Provision New Instructor', 'إضافة مدرب جديد')}
        subtitle={tx('Create an instructor account with division curriculum assignment.', 'إنشاء حساب مدرب مع تحديد القطاع التدريبي.')}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setIsCreateOpen(false)}
              disabled={createLoading}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleCreateSubmit}
              disabled={createLoading}
            >
              {createLoading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                  {tx('Provisioning...', 'جارٍ الإنشاء...')}
                </>
              ) : (
                tx('Create Instructor', 'إنشاء المدرب')
              )}
            </button>
          </>
        }
      >
        {createError && <div className="alert alert-danger py-2 mb-3">{createError}</div>}
        <form onSubmit={handleCreateSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Full Name', 'الاسم الكامل')} <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-control"
              placeholder={tx('e.g. Dr. Ayman Mahmoud', 'مثال: د. أيمن محمود')}
              value={createForm.fullName}
              onChange={(e) => {
                const val = e.target.value;
                setCreateForm((prev) => ({ ...prev, fullName: val }));
              }}
              required
              minLength={2}
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Email Address', 'البريد الإلكتروني')} <span className="text-danger">*</span>
            </label>
            <input
              type="email"
              className="form-control"
              placeholder="e.g. ayman.instructor@esa.dev"
              value={createForm.email}
              onChange={(e) => {
                const val = e.target.value;
                setCreateForm((prev) => ({ ...prev, email: val }));
              }}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Initial Password', 'كلمة المرور الأولية')} <span className="text-danger">*</span>
            </label>
            <input
              type="password"
              className="form-control"
              placeholder={tx('Minimum 8 characters', '8 أحرف على الأقل')}
              value={createForm.password}
              onChange={(e) => {
                const val = e.target.value;
                setCreateForm((prev) => ({ ...prev, password: val }));
              }}
              required
              minLength={8}
            />
          </div>

          <div className="row g-2 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Academic Title', 'اللقب الأكاديمي')}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. Senior Space Robotics Instructor', 'مثال: مدرب أول روبوتات الفضاء')}
                value={createForm.title}
                onChange={(e) => {
                  const val = e.target.value;
                  setCreateForm((prev) => ({ ...prev, title: val }));
                }}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Specialization', 'التخصص')}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. Satellite Telecommunications', 'مثال: اتصالات الأقمار الصناعية')}
                value={createForm.specialization}
                onChange={(e) => {
                  const val = e.target.value;
                  setCreateForm((prev) => ({ ...prev, specialization: val }));
                }}
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Assigned Division', 'القطاع المعيّن')} <span className="text-danger">*</span>
            </label>
            {isSuperAdmin && !routeDivision ? (
              <select
                className="form-select"
                value={createForm.division}
                onChange={(e) => {
                  const val = e.target.value;
                  setCreateForm((prev) => ({ ...prev, division: val }));
                }}
              >
                <option value={DIVISIONS.PRE_UNIVERSITY}>{tx('Pre-University', 'ما قبل الجامعي')}</option>
                <option value={DIVISIONS.UNIVERSITY}>{tx('University', 'الجامعي')}</option>
              </select>
            ) : (
              <input
                type="text"
                className="form-control bg-light"
                value={divLabel(createForm.division)}
                disabled
              />
            )}
            <div className="form-text" style={{ fontSize: '0.78rem' }}>
              {isSuperAdmin && !routeDivision
                ? tx('Select the academy division where this instructor will teach.', 'اختر قطاع الأكاديمية الذي سيقوم هذا المدرب بالتدريس فيه.')
                : tx('Instructor division is automatically bound to your administrative scope.', 'يتم ربط قطاع المدرب تلقائياً بنطاقك الإداري.')}
            </div>
          </div>
        </form>
      </Modal>

      {/* DETAILS & AUDIT TRAIL MODAL */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={tx('Instructor Details & Audit Trail', 'تفاصيل المدرب وسجل التدقيق')}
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
          <LoadingState message={tx('Loading instructor details...', 'جارٍ تحميل تفاصيل المدرب...')} />
        ) : detailInstructor ? (
          <>
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>{tx('Instructor Profile', 'ملف المدرب')}</div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Full Name:', 'الاسم الكامل:')}</span>
                <span className={styles.detailValue}>{detailInstructor.user?.fullName}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Email Address:', 'البريد الإلكتروني:')}</span>
                <span className={styles.detailValue}>{detailInstructor.user?.email}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Academic Title:', 'اللقب الأكاديمي:')}</span>
                <span className={styles.detailValue}>{detailInstructor.title || '—'}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Specialization:', 'التخصص:')}</span>
                <span className={styles.detailValue}>{detailInstructor.specialization || '—'}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Division Scope:', 'نطاق القطاع:')}</span>
                <span className={styles.detailValue}>
                  {divLabel(detailInstructor.division)}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Account Status:', 'حالة الحساب:')}</span>
                <span className={styles.detailValue}>
                  <StatusBadge status={detailInstructor.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Provisioned At:', 'تاريخ الإنشاء:')}</span>
                <span className={styles.detailValue}>
                  {detailInstructor.user?.createdAt
                    ? fmtDateTime(detailInstructor.user.createdAt)
                    : '—'}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailKey}>{tx('Provisioned By:', 'أنشئ بواسطة:')}</span>
                <span className={styles.detailValue}>
                  {detailInstructor.user?.createdBy ? tx('Super Admin', 'المسؤول الأعلى') : tx('System Initial Seed', 'الإعداد الأولي للنظام')}
                </span>
              </div>
            </div>

            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                {tx(`Audit Trail (${detailAuditLogs.length})`, `سجل التدقيق (${detailAuditLogs.length})`)}
              </div>
              {detailAuditLogs.length ? (
                <div className="table-responsive">
                  <table className={styles.auditTable}>
                    <thead>
                      <tr>
                        <th>{tx('Action', 'الإجراء')}</th>
                        <th>{tx('Actor', 'المنفّذ')}</th>
                        <th>{tx('Timestamp', 'التوقيت')}</th>
                        <th>{tx('Division', 'القطاع')}</th>
                        <th>{tx('Reason / Notes', 'السبب / الملاحظات')}</th>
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
                          <td>{log.actor?.fullName || tx('System', 'النظام')}</td>
                          <td>{fmtDateTime(log.timestamp)}</td>
                          <td>{log.division || '—'}</td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--esa-text-secondary)' }}>
                            {log.reason || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-secondary p-3 text-center" style={{ fontSize: '0.85rem' }}>
                  {tx('No historical audit entries found for this instructor.', 'لا توجد سجلات تدقيق سابقة لهذا المدرب.')}
                </div>
              )}
            </div>
          </>
        ) : null}
      </Modal>

      {/* CONFIRM STATUS TOGGLE MODAL */}
      {confirmInstructor && (
        <ConfirmModal
          isOpen={!!confirmInstructor}
          onClose={() => !statusLoading && setConfirmInstructor(null)}
          onConfirm={handleConfirmStatusToggle}
          title={confirmInstructor.isActive ? tx('Deactivate Instructor', 'تعطيل المدرب') : tx('Activate Instructor', 'تفعيل المدرب')}
          message={
            confirmInstructor.isActive ? (
              <>
                {tx('Are you sure you want to deactivate', 'هل أنت متأكد أنك تريد تعطيل حساب')}{' '}
                <strong>{confirmInstructor.user?.fullName}</strong>؟
                <br />
                <span className="text-danger mt-1 d-block" style={{ fontSize: '0.85rem' }}>
                  {tx('This instructor will immediately lose access and be rejected on login with a 403 Forbidden status.', 'سيفقد هذا المدرب الوصول فوراً وسيتم رفض دخوله بحالة 403.')}
                </span>
              </>
            ) : (
              <>
                {tx('Are you sure you want to reactivate', 'هل أنت متأكد أنك تريد إعادة تفعيل حساب')}{' '}
                <strong>{confirmInstructor.user?.fullName}</strong>؟
                <br />
                <span className="text-success mt-1 d-block" style={{ fontSize: '0.85rem' }}>
                  {tx('This instructor will regain system access to manage assigned courses and training programs.', 'سيستعيد هذا المدرب الوصول لإدارة الدورات والبرامج التدريبية المعينة له.')}
                </span>
              </>
            )
          }
          confirmText={confirmInstructor.isActive ? tx('Deactivate Instructor', 'تعطيل المدرب') : tx('Activate Instructor', 'تفعيل المدرب')}
          confirmTone={confirmInstructor.isActive ? 'danger' : 'success'}
          loading={statusLoading}
          icon={confirmInstructor.isActive ? 'fa-user-slash' : 'fa-user-check'}
        />
      )}

      {/* EDIT INSTRUCTOR MODAL */}
      {isEditOpen && (
        <Modal
          title={tx(`Edit Instructor — ${editInstructor?.user?.fullName || ''}`, `تعديل المدرب — ${editInstructor?.user?.fullName || ''}`)}
          isOpen={isEditOpen}
          onClose={() => !editLoading && setIsEditOpen(false)}
        >
          <form onSubmit={handleSaveEdit} className="d-flex flex-column gap-3">
            {editError && <div className="alert alert-danger py-2 small mb-0">{editError}</div>}

            <div className="row g-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold text-dark">{tx('Full Name *', 'الاسم الكامل *')}</label>
                <input
                  type="text"
                  required
                  className="form-control form-control-sm"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold text-dark">{tx('Academic / Professional Title', 'اللقب الأكاديمي / المهني')}</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder={tx('e.g. Lead Orbital Mechanics Specialist', 'مثال: أخصائي رئيسي ميكانيكا المدارات')}
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                />
              </div>
            </div>

            <div className="row g-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold text-dark">{tx('Specialization / Domain', 'التخصص / المجال')}</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder={tx('e.g. CubeSat Subsystems & Payloads', 'مثال: أنظمة الأقمار الصغيرة والحمولات')}
                  value={editForm.specialization}
                  onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold text-dark">{tx('Contact Phone', 'رقم الهاتف')}</label>
                <input
                  type="tel"
                  className="form-control form-control-sm"
                  placeholder="+20 100 123 4567"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
            </div>

            {isSuperAdmin && (
              <div>
                <label className="form-label small fw-semibold text-dark">{tx('Assigned Division', 'القطاع المعيّن')}</label>
                <select
                  className="form-select form-select-sm"
                  value={editForm.division}
                  onChange={(e) => setEditForm({ ...editForm, division: e.target.value })}
                >
                  <option value={DIVISIONS.PRE_UNIVERSITY}>{tx('Pre-University Division', 'قطاع ما قبل الجامعي')}</option>
                  <option value={DIVISIONS.UNIVERSITY}>{tx('University Division', 'القطاع الجامعي')}</option>
                </select>
              </div>
            )}

            <div>
              <label className="form-label small fw-semibold text-dark">{tx('Professional Biography', 'السيرة المهنية')}</label>
              <textarea
                className="form-control form-control-sm"
                rows={3}
                placeholder={tx('Background and research focus in space sciences...', 'الخبرة والتركيز البحثي في علوم الفضاء...')}
                value={editForm.bio}
                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 mt-3 pt-2 border-top">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={editLoading}
                onClick={() => setIsEditOpen(false)}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1"
                disabled={editLoading}
              >
                {editLoading && <i className="fa-solid fa-spinner fa-spin"></i>}
                {editLoading ? tx('Saving Changes...', 'جارٍ الحفظ...') : tx('Save Changes', 'حفظ التغييرات')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
