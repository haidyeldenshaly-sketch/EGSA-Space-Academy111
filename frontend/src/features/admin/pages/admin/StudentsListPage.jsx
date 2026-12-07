import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import Modal from '../../components/common/Modal';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import adminService from '../../services/api/adminService';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISION_LABELS } from '../../constants/divisions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './StudentsListPage.module.css';

function getInitials(name) {
  if (!name) return 'S';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function StudentsListPage() {
  const { division } = useParams();
  const { user } = useAuth();
  const { tx, fmtDate, fmtNumber } = useI18n();
  const formatDate = (dateStr) => (dateStr ? fmtDate(dateStr) : '—');
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Status toggle confirmation modal
  const [confirmStudent, setConfirmStudent] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Add Student Modal State
  const defaultAddDivision =
    division && division.toUpperCase() === 'UNIVERSITY' ? 'UNIVERSITY' : 'PRE_UNIVERSITY';
  const [showAddModal, setShowAddModal] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');
  const [addForm, setAddForm] = useState({
    fullName: '',
    email: '',
    password: '',
    division: defaultAddDivision,
    phone: '',
    institution: '',
    academicYear: '',
  });

  const load = useCallback(
    async (isBackground = false) => {
      if (isBackground) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const params = { page, limit: 10 };
        if (search.trim()) params.search = search.trim();
        if (statusFilter !== '') params.isActive = statusFilter;

        const divisionParam = user.role === ROLES.SUPER_ADMIN ? division : undefined;
        const res = await adminService.listStudents(divisionParam, params);
        setResult(res);
      } catch (err) {
        setError(err.message || tx('Failed to load students', 'تعذر تحميل قائمة الطلاب'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [division, page, search, statusFilter, user.role, tx]
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearch('');
    setPage(1);
  };

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPage(1);
  };

  const handleConfirmToggle = async () => {
    if (!confirmStudent) return;
    setStatusLoading(true);
    try {
      const newStatus = !confirmStudent.user?.isActive;
      await adminService.updateStudentStatus(confirmStudent._id, newStatus);
      setConfirmStudent(null);
      load(true);
    } catch (err) {
      alert(err.message || tx('Failed to update student status', 'تعذر تحديث حالة الطالب'));
    } finally {
      setStatusLoading(false);
    }
  };

  const handleCreateStudent = async (e) => {
    e.preventDefault();
    setAddLoading(true);
    setAddError('');
    try {
      await adminService.createStudent(addForm);
      setAddSuccess(tx(`Cadet account for ${addForm.fullName} created successfully.`, `تم إنشاء حساب الطالب ${addForm.fullName} بنجاح.`));
      setTimeout(() => {
        setShowAddModal(false);
        setAddSuccess('');
        setAddForm({
          fullName: '',
          email: '',
          password: '',
          division: defaultAddDivision,
          phone: '',
          institution: '',
          academicYear: '',
        });
        load(true);
      }, 800);
    } catch (err) {
      setAddError(err.response?.data?.message || err.message || tx('Failed to create student account', 'تعذر إنشاء حساب الطالب'));
    } finally {
      setAddLoading(false);
    }
  };

  const rows = result?.data?.students || [];
  const totalCount = result?.meta?.total ?? rows.length;
  const activeCount = rows.filter((r) => r.user?.isActive).length;
  const inactiveCount = rows.filter((r) => !r.user?.isActive).length;
  const activeDivisionSlug = division || 'all';

  const divisionLabel =
    division?.toUpperCase() === 'PRE_UNIVERSITY' || division?.toLowerCase() === 'pre-university'
      ? tx('Pre-University', 'ما قبل الجامعي')
      : division?.toUpperCase() === 'UNIVERSITY' || division?.toLowerCase() === 'university'
      ? tx('University', 'الجامعي')
      : division && DIVISION_LABELS[division.toUpperCase()]
      ? DIVISION_LABELS[division.toUpperCase()]
      : division
      ? division.replace(/_/g, ' ')
      : tx('All Divisions', 'جميع القطاعات');

  const hasActiveFilters = Boolean(search.trim() || statusFilter !== '');
  const isFullSet = !result?.meta?.totalPages || result.meta.totalPages <= 1;
  const activeSubtitle = isFullSet
    ? tx('Active student portal accounts', 'حسابات بوابة الطلاب النشطة')
    : tx(`${activeCount} of ${rows.length} active on current page`, `${activeCount} من ${rows.length} نشط في الصفحة الحالية`);
  const inactiveSubtitle = isFullSet
    ? inactiveCount > 0
      ? tx('Logins suspended', 'تسجيلات دخول موقوفة')
      : tx('Zero deactivated accounts', 'لا توجد حسابات معطلة')
    : tx(`${inactiveCount} suspended on current page`, `${inactiveCount} موقوف في الصفحة الحالية`);

  const columns = [
    {
      key: 'fullName',
      label: tx('Cadet Identity', 'بيانات الطالب'),
      render: (row) => {
        const targetDiv = division || row.division?.toLowerCase() || 'all';
        return (
          <div className={styles.studentCell}>
            <div className={styles.avatar}>{getInitials(row.user?.fullName)}</div>
            <div className={styles.studentMeta}>
              <Link
                to={`/admin/${targetDiv}/students/${row._id}`}
                className={styles.studentNameLink}
                title={tx('Open cadet dossier', 'فتح ملف الطالب')}
              >
                {row.user?.fullName || tx('Academy Student', 'طالب الأكاديمية')}
              </Link>
              <div className={styles.studentEmail}>
                <i className="fa-regular fa-envelope me-1 opacity-75" />
                {row.user?.email || '—'}
              </div>
              {row.user?.phone && (
                <div className={styles.studentSubtext}>
                  <i className="fa-solid fa-phone" />
                  <span>{row.user.phone}</span>
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'institution',
      label: tx('Affiliation & Major', 'المؤسسة والتخصص'),
      render: (row) => (
        <div className={styles.affiliationCell}>
          <div className={styles.institutionName}>
            {row.institution || row.university || tx('Egyptian Space Agency Candidate', 'مرشح وكالة الفضاء المصرية')}
          </div>
          <div className={styles.majorYear}>
            {row.major && row.major !== '—' ? row.major : tx('Aerospace Engineering', 'هندسة الفضاء')}
            {row.academicYear && row.academicYear !== '—' ? ` · ${row.academicYear}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'division',
      label: tx('Division', 'القطاع'),
      render: (row) => {
        const isUni = row.division === 'UNIVERSITY';
        return (
          <span className={`${styles.divisionTag} ${isUni ? styles.tagUni : styles.tagPreUni}`}>
            <i className={`fa-solid ${isUni ? 'fa-graduation-cap' : 'fa-school'}`} />
            {row.division === 'PRE_UNIVERSITY' ? tx('Pre-University', 'ما قبل الجامعي') : row.division === 'UNIVERSITY' ? tx('University', 'الجامعي') : (DIVISION_LABELS[row.division] || row.division?.replace(/_/g, ' ') || '—')}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: tx('Status', 'الحالة'),
      render: (row) => <StatusBadge status={row.user?.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'createdAt',
      label: tx('Enrolled On', 'تاريخ التسجيل'),
      render: (row) => (
        <div className={styles.dateCell}>
          <i className="fa-regular fa-calendar" />
          <span>{formatDate(row.user?.createdAt || row.createdAt)}</span>
        </div>
      ),
    },
    {
      key: 'actions',
      label: tx('Actions', 'الإجراءات'),
      render: (row) => {
        const isActive = row.user?.isActive;
        const targetDiv = division || row.division?.toLowerCase() || 'all';
        return (
          <div className={styles.actionsRow}>
            <Link
              to={`/admin/${targetDiv}/students/${row._id}`}
              className={styles.viewBtn}
              title={tx('Inspect complete cadet dossier, applications, and enrollments', 'عرض ملف الطالب الكامل والطلبات والتسجيلات')}
            >
              <i className="fa-solid fa-address-card" />
              <span>{tx('Dossier', 'الملف')}</span>
            </Link>
            <button
              type="button"
              className={isActive ? styles.deactivateBtn : styles.activateBtn}
              onClick={() => setConfirmStudent(row)}
              title={isActive ? tx('Deactivate student account', 'تعطيل حساب الطالب') : tx('Reactivate student account', 'إعادة تفعيل حساب الطالب')}
            >
              <i className={`fa-solid ${isActive ? 'fa-user-slash' : 'fa-user-check'}`} />
              <span>{isActive ? tx('Deactivate', 'تعطيل') : tx('Activate', 'تفعيل')}</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className={styles.container}>
      <PageHeader
        title={tx('Students Directory', 'دليل الطلاب')}
        subtitle={tx(`Authoritative registry of enrolled cadets and trainees in ${divisionLabel}.`, `السجل المعتمد للطلاب والمتدربين المسجلين في ${divisionLabel}.`)}
        actions={
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.refreshBtn}
              onClick={() => load(true)}
              disabled={refreshing || loading}
              title={tx('Refresh directory records from database', 'تحديث السجلات من قاعدة البيانات')}
            >
              <i className={`fa-solid fa-arrows-rotate ${refreshing ? 'fa-spin' : ''}`} />
              <span>{tx('Refresh', 'تحديث')}</span>
            </button>
            <button
              type="button"
              className={styles.addBtn}
              onClick={() => setShowAddModal(true)}
              id="btn-add-student"
            >
              <i className="fa-solid fa-user-plus" />
              <span>{tx('Add Student', 'إضافة طالب')}</span>
            </button>
          </div>
        }
      />

      {/* 4-Pillar Summary Metric Grid */}
      <div className={styles.statsGrid} role="region" aria-label={tx('Student directory metrics overview', 'ملخص إحصاءات دليل الطلاب')}>
        {/* Card 1: Enrolled Cadets */}
        <div
          className={`${styles.metricCard} ${styles.cardNavy}`}
          aria-label={tx(`Enrolled Cadets: ${totalCount}`, `الطلاب المسجلون: ${totalCount}`)}
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>{tx('Enrolled Cadets', 'الطلاب المسجلون')}</span>
            <div className={`${styles.cardIconWrap} ${styles.iconNavy}`}>
              <i className="fa-solid fa-user-graduate" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.cardNumber}>{fmtNumber(totalCount)}</div>
          </div>
          <p className={styles.cardSubtitle}>
            <span className={`${styles.subDot} ${styles.dotNavy}`} />
            {hasActiveFilters ? tx('Matching filtered search query', 'مطابق لمعايير البحث') : tx('Total registered student profiles', 'إجمالي ملفات الطلاب المسجلة')}
          </p>
        </div>

        {/* Card 2: Active Accounts */}
        <div
          className={`${styles.metricCard} ${styles.cardEmerald}`}
          aria-label={tx(`Active Accounts: ${activeCount}`, `الحسابات النشطة: ${activeCount}`)}
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>
              {isFullSet ? tx('Active Accounts', 'الحسابات النشطة') : tx('Active (Page)', 'النشطون (الصفحة)')}
            </span>
            <div className={`${styles.cardIconWrap} ${styles.iconEmerald}`}>
              <i className="fa-solid fa-circle-check" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.cardNumber}>{fmtNumber(activeCount)}</div>
          </div>
          <p className={styles.cardSubtitle}>
            <span className={`${styles.subDot} ${styles.dotEmerald}`} />
            {activeSubtitle}
          </p>
        </div>

        {/* Card 3: Inactive / On Hold */}
        <div
          className={`${styles.metricCard} ${
            inactiveCount > 0 ? styles.cardCoral : styles.cardSlate
          }`}
          aria-label={tx(`Inactive or on hold accounts: ${inactiveCount}`, `الحسابات غير النشطة أو الموقوفة: ${inactiveCount}`)}
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>
              {isFullSet ? tx('Inactive / On Hold', 'غير نشط / موقوف') : tx('Inactive (Page)', 'غير نشط (الصفحة)')}
            </span>
            <div
              className={`${styles.cardIconWrap} ${
                inactiveCount > 0 ? styles.iconCoral : styles.iconSlate
              }`}
            >
              <i className="fa-solid fa-user-slash" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.cardNumber}>{fmtNumber(inactiveCount)}</div>
          </div>
          <p className={styles.cardSubtitle}>
            <span
              className={`${styles.subDot} ${
                inactiveCount > 0 ? styles.dotCoral : styles.subDot
              }`}
            />
            {inactiveSubtitle}
          </p>
        </div>

        {/* Card 4: Administrative Scope */}
        <div
          className={`${styles.metricCard} ${styles.cardGold}`}
          aria-label={tx(`Division Scope: ${divisionLabel}`, `نطاق القطاع: ${divisionLabel}`)}
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>{tx('Division Scope', 'نطاق القطاع')}</span>
            <div className={`${styles.cardIconWrap} ${styles.iconGold}`}>
              <i className="fa-solid fa-landmark" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.cardTextValue} title={divisionLabel}>
              {divisionLabel}
            </div>
          </div>
          <p className={styles.cardSubtitle}>
            <span className={`${styles.subDot} ${styles.dotGold}`} />
            {tx('Active division boundaries', 'حدود القطاع النشط')}
          </p>
        </div>
      </div>

      {/* Institutional Filter Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <i className={`fa-solid fa-magnifying-glass ${styles.searchIcon}`} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder={tx('Search by cadet name, email, phone, or ID...', 'ابحث باسم الطالب أو البريد أو الهاتف أو الرقم القومي...')}
            value={search}
            onChange={handleSearchChange}
          />
          {search && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={handleClearSearch}
              title={tx('Clear search query', 'مسح البحث')}
            >
              <i className="fa-solid fa-xmark" />
            </button>
          )}
        </div>

        <div className={styles.filterControls}>
          <select
            className={styles.selectInput}
            value={statusFilter}
            onChange={handleStatusFilterChange}
            aria-label={tx('Filter by account status', 'تصفية حسب حالة الحساب')}
          >
            <option value="">{tx('All Account Statuses', 'جميع حالات الحسابات')}</option>
            <option value="true">{tx('Active Cadets Only', 'الطلاب النشطون فقط')}</option>
            <option value="false">{tx('Inactive / Suspended', 'غير نشط / موقوف')}</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className={styles.resetFilterBtn}
              onClick={handleResetFilters}
              title={tx('Reset search and filters', 'إعادة ضبط البحث والفلاتر')}
            >
              <i className="fa-solid fa-rotate-left" />
              <span>{tx('Reset', 'إعادة ضبط')}</span>
            </button>
          )}

          <div className={styles.resultsCountBadge}>
            {tx(`Showing ${rows.length} of ${totalCount} cadet${totalCount === 1 ? '' : 's'}`, `عرض ${rows.length} من أصل ${totalCount} طالب`)}
          </div>
        </div>
      </div>

      {/* Content State: Loading, Error, or Table */}
      {loading && !result ? (
        <LoadingState message={tx('Loading academy student directory...', 'جارٍ تحميل دليل طلاب الأكاديمية...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(false)} />
      ) : rows.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            title={tx('No Matching Cadets Found', 'لم يتم العثور على طلاب مطابقين')}
            message={tx(`No student records match your query "${search}" with status "${statusFilter || 'any'}".`, `لا توجد سجلات طلاب تطابق البحث "${search}".`)}
            action={
              <button
                type="button"
                className="btn btn-outline-primary btn-sm mt-2"
                onClick={handleResetFilters}
              >
                <i className="fa-solid fa-rotate-left me-1" />
                {tx('Clear Filters', 'مسح الفلاتر')}
              </button>
            }
          />
        ) : (
          <EmptyState
            title={tx('No Registered Students', 'لا يوجد طلاب مسجلون')}
            message={tx(`No cadets have been enrolled in the ${divisionLabel} yet. Click 'Add Student' to register candidates.`, `لم يتم تسجيل أي طلاب في ${divisionLabel} بعد. انقر على "إضافة طالب" للتسجيل.`)}
            action={
              <button
                type="button"
                className="btn btn-primary btn-sm mt-2"
                onClick={() => setShowAddModal(true)}
              >
                <i className="fa-solid fa-user-plus me-1" />
                {tx('Add Student', 'إضافة طالب')}
              </button>
            }
          />
        )
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          onRowClick={(row) => {
            const selection = window.getSelection();
            if (selection && selection.toString().length > 0) return;
            const targetDiv = division || row.division?.toLowerCase() || 'all';
            navigate(`/admin/${targetDiv}/students/${row._id}`);
          }}
          pagination={
            result?.meta && result.meta.totalPages > 1
              ? {
                  page: result.meta.page,
                  limit: result.meta.limit,
                  total: result.meta.total,
                  totalPages: result.meta.totalPages,
                  onPageChange: (newPage) => setPage(newPage),
                }
              : undefined
          }
        />
      )}

      {/* Confirmation Modal for Quick Status Toggle */}
      {confirmStudent && (
        <ConfirmModal
          isOpen={!!confirmStudent}
          onClose={() => !statusLoading && setConfirmStudent(null)}
          onConfirm={handleConfirmToggle}
          title={confirmStudent.user?.isActive ? tx('Deactivate Student Account', 'تعطيل حساب الطالب') : tx('Reactivate Student Account', 'إعادة تفعيل حساب الطالب')}
          message={
            confirmStudent.user?.isActive ? (
              <>
                {tx('Are you sure you want to deactivate', 'هل أنت متأكد أنك تريد تعطيل حساب')}{' '}
                <strong>{confirmStudent.user?.fullName}</strong>؟
                <br />
                <span className="text-danger mt-1 d-block" style={{ fontSize: '0.85rem' }}>
                  {tx('This student will immediately lose platform access and be rejected on login with a 403 Forbidden status.', 'سيفقد هذا الطالب الوصول إلى المنصة فوراً وسيتم رفض دخوله بحالة 403.')}
                </span>
              </>
            ) : (
              <>
                {tx('Are you sure you want to reactivate', 'هل أنت متأكد أنك تريد إعادة تفعيل حساب')}{' '}
                <strong>{confirmStudent.user?.fullName}</strong>؟
                <br />
                <span className="text-success mt-1 d-block" style={{ fontSize: '0.85rem' }}>
                  {tx('This student will regain system access to browse programs and view application status.', 'سيستعيد هذا الطالب إمكانية الوصول للنظام لتصفح البرامج ومتابعة حالة طلباته.')}
                </span>
              </>
            )
          }
          confirmText={confirmStudent.user?.isActive ? tx('Deactivate Account', 'تعطيل الحساب') : tx('Reactivate Account', 'إعادة التفعيل')}
          confirmTone={confirmStudent.user?.isActive ? 'danger' : 'success'}
          loading={statusLoading}
          icon={confirmStudent.user?.isActive ? 'fa-user-slash' : 'fa-user-check'}
        />
      )}

      {/* Add Student Modal */}
      {showAddModal && (
        <Modal
          title={tx('Register Academy Cadet', 'تسجيل طالب جديد بالأكاديمية')}
          isOpen={showAddModal}
          onClose={() => !addLoading && setShowAddModal(false)}
          size="lg"
        >
          <form onSubmit={handleCreateStudent} className="d-flex flex-column gap-3">
            {addError && <div className="alert alert-danger py-2 small mb-0">{addError}</div>}
            {addSuccess && <div className="alert alert-success py-2 small mb-0">{addSuccess}</div>}

            <div className={styles.formSection}>
              <div className={styles.formSectionTitle}>
                <i className="fa-solid fa-id-card text-primary" />
                <span>{tx('Cadet Identity & Account Credentials', 'هوية الطالب وبيانات الحساب')}</span>
              </div>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className={styles.formLabel}>{tx('Full Legal Name *', 'الاسم الكامل *')}</label>
                  <input
                    type="text"
                    required
                    className={styles.formInput}
                    placeholder={tx('e.g. Mariam Soliman', 'مثال: مريم سليمان')}
                    value={addForm.fullName}
                    onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className={styles.formLabel}>{tx('Email Address *', 'البريد الإلكتروني *')}</label>
                  <input
                    type="email"
                    required
                    className={styles.formInput}
                    placeholder="student@egsa.academy"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className={styles.formLabel}>{tx('Initial Password *', 'كلمة المرور الأولية *')}</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    className={styles.formInput}
                    placeholder={tx('Minimum 8 characters', '8 أحرف على الأقل')}
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className={styles.formLabel}>{tx('Assigned Division *', 'القطاع المعيّن *')}</label>
                  <select
                    className={styles.formInput}
                    disabled={
                      user.role !== ROLES.SUPER_ADMIN &&
                      (division?.toLowerCase() === 'university' || division?.toLowerCase() === 'pre-university')
                    }
                    value={addForm.division}
                    onChange={(e) => setAddForm({ ...addForm, division: e.target.value })}
                  >
                    <option value="PRE_UNIVERSITY">{tx('Pre-University Division', 'قطاع ما قبل الجامعي')}</option>
                    <option value="UNIVERSITY">{tx('University Division', 'القطاع الجامعي')}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className={styles.formSection}>
              <div className={styles.formSectionTitle}>
                <i className="fa-solid fa-graduation-cap text-warning" />
                <span>{tx('Academic Affiliation & Background', 'الانتماء الأكاديمي والخلفية التعليمية')}</span>
              </div>
              <div className="row g-3">
                <div className="col-md-4">
                  <label className={styles.formLabel}>{tx('Phone Number', 'رقم الهاتف')}</label>
                  <input
                    type="tel"
                    className={styles.formInput}
                    placeholder="+20 100 123 4567"
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  />
                </div>
                <div className="col-md-4">
                  <label className={styles.formLabel}>{tx('University / School', 'الجامعة / المدرسة')}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={tx('e.g. Cairo University', 'مثال: جامعة القاهرة')}
                    value={addForm.institution}
                    onChange={(e) => setAddForm({ ...addForm, institution: e.target.value })}
                  />
                </div>
                <div className="col-md-4">
                  <label className={styles.formLabel}>{tx('Academic Year / Grade', 'السنة الدراسية / الصف')}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={tx('e.g. Year 3 / Senior', 'مثال: الفرقة الثالثة / الثانوي')}
                    value={addForm.academicYear}
                    onChange={(e) => setAddForm({ ...addForm, academicYear: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-2 pt-2 border-top">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={addLoading}
                onClick={() => setShowAddModal(false)}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1.5"
                disabled={addLoading}
              >
                {addLoading && <i className="fa-solid fa-spinner fa-spin" />}
                <span>{addLoading ? tx('Registering Cadet...', 'جارٍ تسجيل الطالب...') : tx('Register Student', 'تسجيل الطالب')}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
