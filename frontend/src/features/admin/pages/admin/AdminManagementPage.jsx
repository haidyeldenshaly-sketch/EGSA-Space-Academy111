import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterBar from '../../components/common/FilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import Modal from '../../components/common/Modal';
import ConfirmModal from '../../components/common/ConfirmModal';
import adminService from '../../services/api/adminService';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISIONS, DIVISION_LABELS, ROLE_TO_DIVISION } from '../../constants/divisions';
import { PERMISSION_GROUPS, ALL_PERMISSIONS } from '../../constants/permissions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './AdminManagementPage.module.css';

export default function AdminManagementPage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { tx, isAr, fmtDate, fmtDateTime } = useI18n();

  const ROLE_OPTIONS = [
    { value: '', label: tx('All Roles', 'جميع الأدوار') },
    { value: ROLES.PRE_UNIVERSITY_ADMIN, label: tx('Pre-University Admin', 'مسؤول ما قبل الجامعي') },
    { value: ROLES.UNIVERSITY_ADMIN, label: tx('University Admin', 'مسؤول القطاع الجامعي') },
  ];

  const DIVISION_OPTIONS = [
    { value: '', label: tx('All Divisions', 'جميع القطاعات') },
    { value: DIVISIONS.PRE_UNIVERSITY, label: tx('Pre-University', 'ما قبل الجامعي') },
    { value: DIVISIONS.UNIVERSITY, label: tx('University', 'الجامعي') },
  ];

  const STATUS_OPTIONS = [
    { value: '', label: tx('All Statuses', 'جميع الحالات') },
    { value: 'true', label: tx('Active', 'نشط') },
    { value: 'false', label: tx('Inactive', 'غير نشط') },
  ];
  const [administrators, setAdministrators] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modals state: Create
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: ROLES.PRE_UNIVERSITY_ADMIN,
    division: DIVISIONS.PRE_UNIVERSITY,
    permissions: [...ALL_PERMISSIONS],
  });
  const [createError, setCreateError] = useState('');
  const [createLoading, setCreateLoading] = useState(false);

  // Modals state: Edit
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editAdmin, setEditAdmin] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    role: ROLES.PRE_UNIVERSITY_ADMIN,
    division: DIVISIONS.PRE_UNIVERSITY,
    permissions: [],
    isActive: true,
  });
  const [editError, setEditError] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // Status toggle confirmation
  const [confirmAdmin, setConfirmAdmin] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Detail view
  const [detailAdmin, setDetailAdmin] = useState(null);
  const [detailAuditLogs, setDetailAuditLogs] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const fetchAdministrators = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;
      if (divisionFilter) params.division = divisionFilter;
      if (statusFilter !== '') params.isActive = statusFilter;

      const res = await adminService.listAdministrators(params);
      setAdministrators(res.data?.administrators || []);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err.message || tx('Failed to load administrators', 'تعذر تحميل قائمة المسؤولين'));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, divisionFilter, statusFilter, tx]);

  useEffect(() => {
    fetchAdministrators();
  }, [fetchAdministrators]);

  // Debounced search reset to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Create Form Handlers
  const handleRoleChangeInForm = (newRole) => {
    const boundDivision = ROLE_TO_DIVISION[newRole] || DIVISIONS.PRE_UNIVERSITY;
    setCreateForm((prev) => ({
      ...prev,
      role: newRole,
      division: boundDivision,
    }));
  };

  const toggleCreatePermission = (permKey) => {
    setCreateForm((prev) => {
      const perms = prev.permissions || [];
      if (perms.includes(permKey)) {
        return { ...prev, permissions: perms.filter((p) => p !== permKey) };
      } else {
        return { ...prev, permissions: [...perms, permKey] };
      }
    });
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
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
      await adminService.createAdministrator(createForm);
      setIsCreateOpen(false);
      setCreateForm({
        fullName: '',
        email: '',
        password: '',
        role: ROLES.PRE_UNIVERSITY_ADMIN,
        division: DIVISIONS.PRE_UNIVERSITY,
        permissions: [...ALL_PERMISSIONS],
      });
      fetchAdministrators();
    } catch (err) {
      setCreateError(err.message || tx('Failed to create administrator', 'تعذر إنشاء حساب المسؤول'));
    } finally {
      setCreateLoading(false);
    }
  };

  // Edit Handlers
  const handleOpenEdit = (admin) => {
    setEditAdmin(admin);
    setEditError('');
    setEditForm({
      fullName: admin.fullName || '',
      email: admin.email || '',
      role: admin.role || ROLES.PRE_UNIVERSITY_ADMIN,
      division: admin.division || DIVISIONS.PRE_UNIVERSITY,
      permissions: Array.isArray(admin.permissions) ? [...admin.permissions] : [...ALL_PERMISSIONS],
      isActive: admin.isActive !== false,
    });
    setIsEditOpen(true);
  };

  const toggleEditPermission = (permKey) => {
    setEditForm((prev) => {
      const perms = prev.permissions || [];
      if (perms.includes(permKey)) {
        return { ...prev, permissions: perms.filter((p) => p !== permKey) };
      } else {
        return { ...prev, permissions: [...perms, permKey] };
      }
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editAdmin) return;
    setEditError('');

    // Self-elevation guard
    const isSelf = String(editAdmin.id || editAdmin._id) === String(currentUser?._id || currentUser?.id);
    if (isSelf) {
      setEditError(tx('Self-elevation protected: You cannot alter your own administrative permissions.', 'حماية الصلاحيات: لا يمكنك تعديل صلاحياتك الإدارية الخاصة.'));
      return;
    }

    setEditLoading(true);
    try {
      await adminService.updateAdministrator(editAdmin.id, editForm);
      setIsEditOpen(false);
      setEditAdmin(null);
      fetchAdministrators();
    } catch (err) {
      setEditError(err.message || tx('Failed to update administrator', 'تعذر تحديث بيانات المسؤول'));
    } finally {
      setEditLoading(false);
    }
  };

  // Status Toggle Handlers
  const handleConfirmStatusToggle = async () => {
    if (!confirmAdmin) return;
    setStatusLoading(true);
    try {
      await adminService.updateAdministratorStatus(confirmAdmin.id, !confirmAdmin.isActive);
      setConfirmAdmin(null);
      fetchAdministrators();
    } catch (err) {
      alert(err.message || tx('Failed to update administrator status', 'تعذر تحديث حالة المسؤول'));
    } finally {
      setStatusLoading(false);
    }
  };

  // Detail View Handlers
  const handleOpenDetail = async (admin) => {
    setIsDetailOpen(true);
    setDetailAdmin(admin);
    setDetailLoading(true);
    try {
      const res = await adminService.getAdministrator(admin.id);
      setDetailAdmin(res.administrator);
      setDetailAuditLogs(res.auditLogs || []);
    } catch (err) {
      setDetailAuditLogs([]);
    } finally {
      setDetailLoading(false);
    }
  };

  // Helper formatting
  const getInitials = (name) => {
    if (!name) return 'A';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const formatRoleLabel = (role) => {
    if (role === ROLES.PRE_UNIVERSITY_ADMIN) return tx('Pre-University Admin', 'مسؤول ما قبل الجامعي');
    if (role === ROLES.UNIVERSITY_ADMIN) return tx('University Admin', 'مسؤول القطاع الجامعي');
    if (role === ROLES.SUPER_ADMIN) return tx('Super Admin', 'المسؤول الأعلى');
    return role?.replace(/_/g, ' ') || tx('Admin', 'مسؤول');
  };

  const formatDivLabel = (div) => {
    if (div === DIVISIONS.PRE_UNIVERSITY) return tx('Pre-University', 'ما قبل الجامعي');
    if (div === DIVISIONS.UNIVERSITY) return tx('University', 'الجامعي');
    return DIVISION_LABELS[div] || div || tx('Global', 'عام');
  };

  // Summary Metrics calculated from list or meta
  const totalCount = meta?.total ?? administrators.length;
  const activeCount = administrators.filter((a) => a.isActive).length;
  const inactiveCount = administrators.filter((a) => !a.isActive).length;

  const columns = [
    {
      key: 'administrator',
      label: tx('Administrator', 'المسؤول'),
      render: (row) => (
        <div className={styles.userCell}>
          <div className={styles.avatar}>{getInitials(row.fullName)}</div>
          <div>
            <div className={styles.userName}>{row.fullName}</div>
            <div className={styles.userEmail}>{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: tx('Role', 'الدور'),
      render: (row) => (
        <span className={styles.roleTag}>
          <i className="fa-solid fa-shield-halved me-1 text-secondary" aria-hidden="true"></i>
          {formatRoleLabel(row.role)}
        </span>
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
          {formatDivLabel(row.division)}
        </span>
      ),
    },
    {
      key: 'permissions',
      label: tx('Permissions', 'الصلاحيات'),
      render: (row) => {
        const permsCount = row.permissions?.length ?? 0;
        if (permsCount === 0) {
          return <span className="badge bg-secondary-subtle text-secondary">{tx('Default (All)', 'افتراضي (الكل)')}</span>;
        }
        return (
          <span className="badge bg-info-subtle text-info border border-info-subtle" title={tx(`${permsCount} permissions assigned`, `تم منح ${permsCount} صلاحية`)}>
            <i className="fa-solid fa-key me-1"></i>{tx(`${permsCount} Granted`, `${permsCount} ممنوحة`)}
          </span>
        );
      },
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
          {row.createdAt ? fmtDate(row.createdAt) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (row) => {
        const isSelf = String(row.id || row._id) === String(currentUser?._id || currentUser?.id);
        return (
          <div className={styles.actionBtns}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => handleOpenDetail(row)}
              title={tx('View Administrator Details & Audit Trail', 'عرض تفاصيل المسؤول وسجل التدقيق')}
              aria-label={tx(`View details for ${row.fullName}`, `عرض تفاصيل ${row.fullName}`)}
            >
              <i className="fa-solid fa-eye me-1" aria-hidden="true"></i>{tx('View Details', 'التفاصيل')}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => handleOpenEdit(row)}
              title={isSelf ? tx('Self-elevation protected', 'محمي من التعديل الذاتي') : tx('Edit Administrator & Permissions', 'تعديل المسؤول والصلاحيات')}
              aria-label={tx(`Edit ${row.fullName}`, `تعديل ${row.fullName}`)}
              disabled={isSelf}
            >
              <i className="fa-solid fa-user-pen" aria-hidden="true"></i>
              <span className="d-none d-lg-inline ms-1">{tx('Edit', 'تعديل')}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${row.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
              onClick={() => setConfirmAdmin(row)}
              title={row.isActive ? tx('Deactivate Administrator', 'تعطيل المسؤول') : tx('Activate Administrator', 'تفعيل المسؤول')}
              aria-label={row.isActive ? tx(`Deactivate ${row.fullName}`, `تعطيل ${row.fullName}`) : tx(`Activate ${row.fullName}`, `تفعيل ${row.fullName}`)}
              disabled={isSelf}
            >
              <i className={`fa-solid ${row.isActive ? 'fa-user-slash' : 'fa-user-check'}`} aria-hidden="true"></i>
              <span className="d-none d-xl-inline ms-1">{row.isActive ? tx('Deactivate', 'تعطيل') : tx('Activate', 'تفعيل')}</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title={tx('Administrator Management & Permissions', 'إدارة المسؤولين والصلاحيات')}
        subtitle={tx('Provision division administrators, configure granular operational permissions, and audit platform security.', 'إنشاء حسابات مسؤولي القطاعات، وضبط الصلاحيات التشغيلية التفصيلية، ومراجعة أمان المنصة.')}
        actions={
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => navigate('/admin')}
              title={tx('Return to Administration Gateway', 'العودة إلى بوابة الإدارة')}
              aria-label={tx('Back to Administration Gateway', 'العودة إلى بوابة الإدارة')}
            >
              <i className={`fa-solid ${isAr ? 'fa-arrow-right' : 'fa-arrow-left'} me-1.5`} aria-hidden="true"></i>
              {tx('Back to Gateway', 'العودة للبوابة')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setCreateError('');
                setIsCreateOpen(true);
              }}
            >
              <i className="fa-solid fa-user-plus me-1" aria-hidden="true"></i>
              {tx('Create Administrator', 'إنشاء مسؤول')}
            </button>
          </div>
        }
      />

      {/* Summary KPI Cards */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconNavy}`}>
            <i className="fa-solid fa-user-shield" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Total Admins', 'إجمالي المسؤولين')}</div>
            <div className={styles.summaryVal}>{totalCount}</div>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconSuccess}`}>
            <i className="fa-solid fa-user-check" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Active Accounts', 'الحسابات النشطة')}</div>
            <div className={styles.summaryVal}>{activeCount}</div>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconDanger}`}>
            <i className="fa-solid fa-user-slash" aria-hidden="true"></i>
          </div>
          <div>
            <div className={styles.summaryLabel}>{tx('Deactivated', 'المعطلة')}</div>
            <div className={styles.summaryVal}>{inactiveCount}</div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className={styles.controlsBar}>
        <div className={styles.searchWrap}>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={tx('Search administrator by name or email...', 'ابحث عن مسؤول بالاسم أو البريد الإلكتروني...')}
          />
        </div>
        <div className={styles.filterGroup}>
          <FilterBar
            filters={[
              {
                name: 'division',
                value: divisionFilter,
                onChange: (val) => {
                  setDivisionFilter(val);
                  setPage(1);
                },
                options: DIVISION_OPTIONS,
              },
              {
                name: 'role',
                value: roleFilter,
                onChange: (val) => {
                  setRoleFilter(val);
                  setPage(1);
                },
                options: ROLE_OPTIONS,
              },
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
      {loading && !administrators.length ? (
        <LoadingState message={tx('Loading administrators...', 'جارٍ تحميل المسؤولين...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAdministrators} />
      ) : (
        <DataTable
          columns={columns}
          rows={administrators}
          emptyTitle={tx('No administrators found', 'لم يتم العثور على مسؤولين')}
          onRowClick={handleOpenDetail}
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

      {/* CREATE ADMINISTRATOR MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => !createLoading && setIsCreateOpen(false)}
        title={tx('Provision New Administrator', 'إنشاء مسؤول جديد')}
        subtitle={tx('Create a division administrator account with direct scope and permission assignment.', 'إنشاء حساب مسؤول قطاع مع تحديد النطاق وتعيين الصلاحيات مباشرة.')}
        size="lg"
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
                tx('Create Administrator', 'إنشاء المسؤول')
              )}
            </button>
          </>
        }
      >
        {createError && <div className="alert alert-danger py-2 mb-3">{createError}</div>}
        <form onSubmit={handleCreateSubmit}>
          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Full Name', 'الاسم الكامل')} <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. Dr. Ayman Mahmoud', 'مثال: د. أيمن محمود')}
                value={createForm.fullName}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, fullName: e.target.value }))}
                required
                minLength={2}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Email Address', 'البريد الإلكتروني')} <span className="text-danger">*</span>
              </label>
              <input
                type="email"
                className="form-control"
                placeholder="e.g. ayman.admin@esa.dev"
                value={createForm.email}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Initial Password', 'كلمة المرور الأولية')} <span className="text-danger">*</span>
              </label>
              <input
                type="password"
                className="form-control"
                placeholder={tx('Minimum 8 characters', '8 أحرف على الأقل')}
                value={createForm.password}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, password: e.target.value }))}
                required
                minLength={8}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Administrative Role', 'الدور الإداري')} <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={createForm.role}
                onChange={(e) => handleRoleChangeInForm(e.target.value)}
              >
                <option value={ROLES.PRE_UNIVERSITY_ADMIN}>{tx('Pre-University Admin', 'مسؤول ما قبل الجامعي')}</option>
                <option value={ROLES.UNIVERSITY_ADMIN}>{tx('University Admin', 'مسؤول القطاع الجامعي')}</option>
              </select>
            </div>
          </div>

          <div className="mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <label className="form-label fw-semibold mb-0" style={{ fontSize: '0.85rem' }}>
                {tx(`Granular Permissions (${createForm.permissions?.length || 0} selected)`, `الصلاحيات التفصيلية (${createForm.permissions?.length || 0} محددة)`)}
              </label>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-link p-0 text-decoration-none"
                  onClick={() => setCreateForm((prev) => ({ ...prev, permissions: [...ALL_PERMISSIONS] }))}
                >
                  {tx('Select All', 'تحديد الكل')}
                </button>
                <span className="text-muted">|</span>
                <button
                  type="button"
                  className="btn btn-sm btn-link p-0 text-decoration-none text-muted"
                  onClick={() => setCreateForm((prev) => ({ ...prev, permissions: [] }))}
                >
                  {tx('Clear All', 'إلغاء التحديد')}
                </button>
              </div>
            </div>
            <div className={styles.permContainer}>
              {PERMISSION_GROUPS.map((grp) => (
                <div key={grp.group} className="mb-2">
                  <div className={styles.permGroupTitle}>{grp.group}</div>
                  <div className="row g-2">
                    {grp.permissions.map((p) => {
                      const checked = createForm.permissions?.includes(p.key);
                      return (
                        <div key={p.key} className="col-sm-6">
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id={`create_perm_${p.key}`}
                              checked={checked}
                              onChange={() => toggleCreatePermission(p.key)}
                            />
                            <label className="form-check-label" htmlFor={`create_perm_${p.key}`} style={{ fontSize: '0.82rem' }}>
                              {p.label}
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* EDIT ADMINISTRATOR & PERMISSIONS MODAL */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => !editLoading && setIsEditOpen(false)}
        title={tx(`Edit Administrator: ${editAdmin?.fullName || ''}`, `تعديل المسؤول: ${editAdmin?.fullName || ''}`)}
        subtitle={tx('Update identity, role, and granular platform authority.', 'تحديث البيانات الشخصية والدور والصلاحيات التفصيلية على المنصة.')}
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setIsEditOpen(false)}
              disabled={editLoading}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleEditSubmit}
              disabled={editLoading}
            >
              {editLoading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                  {tx('Saving Changes...', 'جارٍ الحفظ...')}
                </>
              ) : (
                tx('Save Changes', 'حفظ التغييرات')
              )}
            </button>
          </>
        }
      >
        {editError && <div className="alert alert-danger py-2 mb-3">{editError}</div>}
        <form onSubmit={handleEditSubmit}>
          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Full Name', 'الاسم الكامل')}
              </label>
              <input
                type="text"
                className="form-control"
                value={editForm.fullName}
                onChange={(e) => setEditForm((prev) => ({ ...prev, fullName: e.target.value }))}
                required
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Email Address', 'البريد الإلكتروني')}
              </label>
              <input
                type="email"
                className="form-control"
                value={editForm.email}
                onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Role', 'الدور')}
              </label>
              <select
                className="form-select"
                value={editForm.role}
                onChange={(e) => {
                  const newRole = e.target.value;
                  const boundDivision = ROLE_TO_DIVISION[newRole] || DIVISIONS.PRE_UNIVERSITY;
                  setEditForm((prev) => ({ ...prev, role: newRole, division: boundDivision }));
                }}
              >
                <option value={ROLES.PRE_UNIVERSITY_ADMIN}>{tx('Pre-University Admin', 'مسؤول ما قبل الجامعي')}</option>
                <option value={ROLES.UNIVERSITY_ADMIN}>{tx('University Admin', 'مسؤول القطاع الجامعي')}</option>
              </select>
            </div>
            <div className="col-sm-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Account Status', 'حالة الحساب')}
              </label>
              <select
                className="form-select"
                value={String(editForm.isActive)}
                onChange={(e) => setEditForm((prev) => ({ ...prev, isActive: e.target.value === 'true' }))}
              >
                <option value="true">{tx('Active', 'نشط')}</option>
                <option value="false">{tx('Disabled / Inactive', 'معطّل / غير نشط')}</option>
              </select>
            </div>
          </div>

          <div className="mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <label className="form-label fw-semibold mb-0" style={{ fontSize: '0.85rem' }}>
                {tx(`Granular Permissions (${editForm.permissions?.length || 0} granted)`, `الصلاحيات التفصيلية (${editForm.permissions?.length || 0} ممنوحة)`)}
              </label>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-link p-0 text-decoration-none"
                  onClick={() => setEditForm((prev) => ({ ...prev, permissions: [...ALL_PERMISSIONS] }))}
                >
                  {tx('Grant All', 'منح الكل')}
                </button>
                <span className="text-muted">|</span>
                <button
                  type="button"
                  className="btn btn-sm btn-link p-0 text-decoration-none text-muted"
                  onClick={() => setEditForm((prev) => ({ ...prev, permissions: [] }))}
                >
                  {tx('Revoke All', 'سحب الكل')}
                </button>
              </div>
            </div>
            <div className={styles.permContainer}>
              {PERMISSION_GROUPS.map((grp) => (
                <div key={grp.group} className="mb-2">
                  <div className={styles.permGroupTitle}>{grp.group}</div>
                  <div className="row g-2">
                    {grp.permissions.map((p) => {
                      const checked = editForm.permissions?.includes(p.key);
                      return (
                        <div key={p.key} className="col-sm-6">
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id={`edit_perm_${p.key}`}
                              checked={checked}
                              onChange={() => toggleEditPermission(p.key)}
                            />
                            <label className="form-check-label" htmlFor={`edit_perm_${p.key}`} style={{ fontSize: '0.82rem' }}>
                              {p.label}
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* CONFIRM STATUS TOGGLE MODAL */}
      <ConfirmModal
        isOpen={!!confirmAdmin}
        onClose={() => setConfirmAdmin(null)}
        onConfirm={handleConfirmStatusToggle}
        title={confirmAdmin?.isActive ? tx('Deactivate Administrator', 'تعطيل المسؤول') : tx('Activate Administrator', 'تفعيل المسؤول')}
        confirmText={confirmAdmin?.isActive ? tx('Deactivate Account', 'تعطيل الحساب') : tx('Activate Account', 'تفعيل الحساب')}
        confirmTone={confirmAdmin?.isActive ? 'danger' : 'success'}
        icon={confirmAdmin?.isActive ? 'fa-user-slash' : 'fa-user-check'}
        loading={statusLoading}
        message={
          confirmAdmin?.isActive ? (
            <>
              {tx('Are you sure you want to deactivate', 'هل أنت متأكد أنك تريد تعطيل حساب')} <strong>{confirmAdmin?.fullName}</strong>؟
              <br />
              <br />
              {tx('This account will immediately lose access and be rejected on login with a 403 Forbidden status.', 'سيفقد هذا الحساب الوصول فوراً وسيتم رفضه عند تسجيل الدخول بحالة 403 Forbidden.')}
            </>
          ) : (
            <>
              {tx('Are you sure you want to reactivate', 'هل أنت متأكد أنك تريد إعادة تفعيل حساب')} <strong>{confirmAdmin?.fullName}</strong>؟
              <br />
              <br />
              {tx('This administrator will regain system access to manage their assigned division.', 'سيستعيد هذا المسؤول صلاحية الوصول للنظام لإدارة القطاع المعيّن له.')}
            </>
          )
        }
      />

      {/* ADMINISTRATOR DETAIL & AUDIT MODAL */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={tx('Administrator Details', 'تفاصيل المسؤول')}
        size="lg"
        footer={
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setIsDetailOpen(false)}>
            <i className={`fa-solid ${isAr ? 'fa-arrow-right' : 'fa-arrow-left'} me-1`} aria-hidden="true"></i>{tx('Back to List', 'العودة للقائمة')}
          </button>
        }
      >
        {detailLoading ? (
          <LoadingState message={tx('Loading administrator details & audit log...', 'جارٍ تحميل تفاصيل المسؤول وسجل التدقيق...')} />
        ) : (
          <div>
            {/* ── Profile header ──────────────────────────────────── */}
            <div className={styles.detailHeader}>
              <div className={styles.detailAvatarLg} aria-hidden="true">
                {getInitials(detailAdmin?.fullName)}
              </div>
              <div className={styles.detailHeaderInfo}>
                <div className={styles.detailHeaderName}>
                  {detailAdmin?.fullName}
                  {String(detailAdmin?.id || detailAdmin?._id) === String(currentUser?._id || currentUser?.id) && (
                    <span className={`${styles.selfBadge} ms-2`}>
                      <i className="fa-solid fa-user" aria-hidden="true"></i>{tx('You', 'أنت')}
                    </span>
                  )}
                </div>
                <div className={styles.detailHeaderEmail}>{detailAdmin?.email}</div>
                <div className={styles.detailHeaderMeta}>
                  <span className={styles.roleTag}>
                    <i className="fa-solid fa-shield-halved me-1 text-secondary" aria-hidden="true"></i>
                    {formatRoleLabel(detailAdmin?.role)}
                  </span>
                  <span className={styles.divisionTag}>
                    <i
                      className={`fa-solid ${
                        detailAdmin?.division === 'PRE_UNIVERSITY' ? 'fa-school text-info' : 'fa-graduation-cap text-warning'
                      }`}
                      aria-hidden="true"
                    ></i>
                    {formatDivLabel(detailAdmin?.division)}
                  </span>
                  <StatusBadge status={detailAdmin?.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
              </div>
              {/* Quick actions inside the detail view */}
              {(() => {
                const isSelf = String(detailAdmin?.id || detailAdmin?._id) === String(currentUser?._id || currentUser?.id);
                return (
                  <div className={styles.detailHeaderActions}>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => {
                        setIsDetailOpen(false);
                        handleOpenEdit(detailAdmin);
                      }}
                      disabled={isSelf}
                      title={isSelf ? tx('Self-elevation protected', 'محمي من التعديل الذاتي') : tx('Edit this administrator', 'تعديل هذا المسؤول')}
                      aria-label={tx(`Edit ${detailAdmin?.fullName}`, `تعديل ${detailAdmin?.fullName}`)}
                    >
                      <i className="fa-solid fa-user-pen me-1" aria-hidden="true"></i>{tx('Edit', 'تعديل')}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${detailAdmin?.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
                      onClick={() => {
                        setIsDetailOpen(false);
                        setConfirmAdmin(detailAdmin);
                      }}
                      disabled={isSelf}
                      title={detailAdmin?.isActive ? tx('Deactivate this administrator', 'تعطيل هذا المسؤول') : tx('Activate this administrator', 'تفعيل هذا المسؤول')}
                      aria-label={detailAdmin?.isActive ? tx(`Deactivate ${detailAdmin?.fullName}`, `تعطيل ${detailAdmin?.fullName}`) : tx(`Activate ${detailAdmin?.fullName}`, `تفعيل ${detailAdmin?.fullName}`)}
                    >
                      <i
                        className={`fa-solid ${detailAdmin?.isActive ? 'fa-user-slash' : 'fa-user-check'} me-1`}
                        aria-hidden="true"
                      ></i>
                      {detailAdmin?.isActive ? tx('Deactivate', 'تعطيل') : tx('Activate', 'تفعيل')}
                    </button>
                  </div>
                );
              })()}
            </div>

            {/* ── Account details grid ────────────────────────────── */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-circle-info me-1" aria-hidden="true"></i>
                {tx('Account Profile', 'ملف الحساب')}
              </div>
              <div className={styles.detailGrid}>
                <div className={styles.detailField}>
                  <div className={styles.detailFieldLabel}>{tx('Full Name', 'الاسم الكامل')}</div>
                  <div className={styles.detailFieldValue}>{detailAdmin?.fullName || '—'}</div>
                </div>
                <div className={styles.detailField}>
                  <div className={styles.detailFieldLabel}>{tx('Email Address', 'البريد الإلكتروني')}</div>
                  <div className={styles.detailFieldValue} style={{ wordBreak: 'break-all' }}>{detailAdmin?.email || '—'}</div>
                </div>
                <div className={styles.detailField}>
                  <div className={styles.detailFieldLabel}>{tx('Provisioned On', 'تاريخ الإنشاء')}</div>
                  <div className={styles.detailFieldValue}>
                    {detailAdmin?.createdAt ? fmtDateTime(detailAdmin.createdAt) : '—'}
                  </div>
                </div>
                <div className={styles.detailField}>
                  <div className={styles.detailFieldLabel}>{tx('Provisioned By', 'أنشئ بواسطة')}</div>
                  <div className={styles.detailFieldValue}>
                    {detailAdmin?.createdBy
                      ? detailAdmin.createdBy.fullName || detailAdmin.createdBy.email || tx('Super Admin', 'المسؤول الأعلى')
                      : '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* ── Permissions ─────────────────────────────────────── */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-key me-1" aria-hidden="true"></i>
                {tx('Granted Permissions', 'الصلاحيات الممنوحة')}
                <span className="ms-2 fw-normal text-muted" style={{ textTransform: 'none', letterSpacing: 0 }}>
                  ({tx(`${detailAdmin?.permissions?.length || 0} assigned`, `${detailAdmin?.permissions?.length || 0} معينة`)})
                </span>
              </div>
              {detailAdmin?.permissions && detailAdmin.permissions.length > 0 ? (
                <div className="d-flex flex-wrap gap-1">
                  {detailAdmin.permissions.map((p) => (
                    <span key={p} className={styles.permBadge}>
                      <i className="fa-solid fa-check me-1" style={{ color: 'var(--esa-success)' }} aria-hidden="true"></i>
                      {p}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-muted small mb-0">
                  <i className="fa-solid fa-circle-check me-1 text-success" aria-hidden="true"></i>
                  {tx('Full division permissions — no restrictions applied.', 'صلاحيات القطاع الكاملة — بدون قيود.')}
                </p>
              )}
            </div>

            {/* ── Audit trail ─────────────────────────────────────── */}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>
                <i className="fa-solid fa-clock-rotate-left me-1" aria-hidden="true"></i>
                {tx('Audit Trail', 'سجل التدقيق')}
                <span className="ms-2 fw-normal text-muted" style={{ textTransform: 'none', letterSpacing: 0 }}>
                  ({tx(`${detailAuditLogs.length} records`, `${detailAuditLogs.length} سجلات`)})
                </span>
              </div>
              {detailAuditLogs.length === 0 ? (
                <p className="text-secondary small mb-0">{tx('No audit records found for this account.', 'لم يتم العثور على سجلات تدقيق لهذا الحساب.')}</p>
              ) : (
                <div className="table-responsive">
                  <table className={styles.auditTable}>
                    <thead>
                      <tr>
                        <th>{tx('Action', 'الإجراء')}</th>
                        <th>{tx('Timestamp', 'التوقيت')}</th>
                        <th>{tx('Division', 'القطاع')}</th>
                        <th>{tx('Reason / Notes', 'السبب / ملاحظات')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailAuditLogs.map((log) => (
                        <tr key={log._id}>
                          <td>
                            <span className="badge bg-secondary-subtle text-secondary font-monospace">
                              {log.action}
                            </span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {log.timestamp ? fmtDateTime(log.timestamp) : '—'}
                          </td>
                          <td>{log.division || '—'}</td>
                          <td>{log.reason || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
