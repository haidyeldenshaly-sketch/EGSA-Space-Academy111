import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { ROLE_TO_DIVISION, DIVISION_LABELS, DIVISIONS } from '../../constants/divisions';
import reportService from '../../services/api/reportService';
import programService from '../../services/api/programService';
import cohortService from '../../services/api/cohortService';

import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

import DonutChart from '../../components/charts/DonutChart';
import BarChart from '../../components/charts/BarChart';
import TrendChart from '../../components/charts/TrendChart';

import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './ReportsPage.module.css';

const TABS = [
  { id: 'overview', labelEn: 'Overview', labelAr: 'نظرة عامة', icon: 'fa-gauge' },
  { id: 'applications', labelEn: 'Applications & Admissions', labelAr: 'الطلبات والقبول', icon: 'fa-file-lines' },
  { id: 'enrollments', labelEn: 'Enrollment & Capacity', labelAr: 'التسجيل والسعة الاستيعابية', icon: 'fa-people-group' },
  { id: 'finance', labelEn: 'Finance & Invoices', labelAr: 'المالية والفواتير', icon: 'fa-file-invoice-dollar' },
  { id: 'evaluations', labelEn: 'Training & Evaluation', labelAr: 'التدريب والتقييم', icon: 'fa-graduation-cap' },
  { id: 'certificates', labelEn: 'Certificates', labelAr: 'الشهادات', icon: 'fa-certificate' },
  { id: 'notifications', labelEn: 'Notifications', labelAr: 'الإشعارات', icon: 'fa-bell' },
];

export default function ReportsPage() {
  const { tx, fmtNumber } = useI18n();
  const { user } = useAuth();
  const params = useParams();

  const divLabel = (d) => {
    if (d === 'PRE_UNIVERSITY') return tx('Pre-University', 'ما قبل الجامعي');
    if (d === 'UNIVERSITY') return tx('University', 'الجامعي');
    return DIVISION_LABELS[d] || d;
  };
  const unitCurrency = tx('EGP', 'ج.م');
  const formatOutcome = (o) => {
    if (o === 'PASS') return tx('PASS', 'ناجح');
    if (o === 'FAIL') return tx('FAIL', 'راسب');
    if (o === 'INCOMPLETE') return tx('INCOMPLETE', 'غير مكتمل');
    return o;
  };
  const formatDecision = (d) => {
    if (d === 'ACCEPT') return tx('ACCEPT', 'قبول');
    if (d === 'REJECT') return tx('REJECT', 'رفض');
    if (d === 'WAITLIST') return tx('WAITLIST', 'قائمة انتظار');
    return d;
  };
  const formatStatusLabel = (s) => {
    const map = {
      SUBMITTED: tx('SUBMITTED', 'تم التقديم'),
      ELIGIBLE_PAYMENT_PENDING: tx('ELIGIBLE PAYMENT PENDING', 'مؤهل - بانتظار الدفع'),
      CONFIRMED: tx('CONFIRMED', 'مؤكد'),
      WAITLISTED: tx('WAITLISTED', 'قائمة الانتظار'),
      MANUAL_REVIEW: tx('MANUAL REVIEW', 'مراجعة يدوية'),
      CANCELLED: tx('CANCELLED', 'ملغي'),
      REJECTED: tx('REJECTED', 'مرفوض'),
      PENDING_PAYMENT: tx('PENDING PAYMENT', 'بانتظار الدفع'),
    };
    return map[s] || String(s || '').replace(/_/g, ' ');
  };

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const initialDivision = isSuperAdmin
    ? params.division || 'all'
    : ROLE_TO_DIVISION[user?.role] || user?.division;

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedDivision, setSelectedDivision] = useState(initialDivision);
  const [selectedProgram, setSelectedProgram] = useState('all');
  const [selectedCohort, setSelectedCohort] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedDecision, setSelectedDecision] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Dropdown options
  const [programsList, setProgramsList] = useState([]);
  const [cohortsList, setCohortsList] = useState([]);

  // Data states
  const [reportData, setReportData] = useState(null);
  const [loadedTab, setLoadedTab] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState(null);

  // Sync division when url params change
  useEffect(() => {
    if (params.division) {
      setSelectedDivision(params.division);
    } else if (!isSuperAdmin) {
      setSelectedDivision(ROLE_TO_DIVISION[user?.role] || user?.division);
    }
  }, [params.division, user, isSuperAdmin]);

  // Load programs & cohorts for filters
  useEffect(() => {
    let mounted = true;
    async function loadFilterOptions() {
      try {
        const [progRes, cohortRes] = await Promise.all([
          programService.list({ limit: 100 }),
          cohortService.listCohorts().catch(() => ({ cohorts: [] })),
        ]);
        if (!mounted) return;
        const progs = progRes?.data?.programs || progRes?.programs || [];
        setProgramsList(progs);
        const cohs = cohortRes?.cohorts || cohortRes?.data?.cohorts || [];
        setCohortsList(cohs);
      } catch (err) {
        console.warn('Failed to load filter dropdowns', err);
      }
    }
    loadFilterOptions();
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch report data
  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    setReportData(null);
    setLoadedTab(null);

    const baseParams = {};
    if (dateFrom) baseParams.dateFrom = dateFrom;
    if (dateTo) baseParams.dateTo = dateTo;

    try {
      let data = null;
      switch (activeTab) {
        case 'overview':
          data = await reportService.getOverview(selectedDivision, baseParams);
          break;
        case 'applications':
          data = await reportService.getApplications(selectedDivision, {
            ...baseParams,
            program: selectedProgram,
            status: selectedStatus,
            decision: selectedDecision,
          });
          break;
        case 'enrollments':
          data = await reportService.getEnrollments(selectedDivision, {
            ...baseParams,
            program: selectedProgram,
            cohort: selectedCohort,
            status: selectedStatus,
          });
          break;
        case 'finance':
          data = await reportService.getFinance(selectedDivision, {
            ...baseParams,
            program: selectedProgram,
          });
          break;
        case 'evaluations':
          data = await reportService.getEvaluations(selectedDivision, {
            ...baseParams,
            program: selectedProgram,
            cohort: selectedCohort,
          });
          break;
        case 'certificates':
          data = await reportService.getCertificates(selectedDivision, {
            ...baseParams,
            program: selectedProgram,
          });
          break;
        case 'notifications':
          data = await reportService.getNotifications(selectedDivision, baseParams);
          break;
        default:
          data = await reportService.getOverview(selectedDivision, baseParams);
      }
      setReportData(data);
      setLoadedTab(activeTab);
    } catch (err) {
      console.error('Failed to load report', err);
      setError(err.message || tx('Failed to load report data', 'تعذر تحميل بيانات التقرير'));
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    selectedDivision,
    selectedProgram,
    selectedCohort,
    selectedStatus,
    selectedDecision,
    dateFrom,
    dateTo,
  ]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Handle PDF Export (Primary institutional export)
  const handleExportPdf = async () => {
    try {
      setExporting(true);
      setExportNotice(null);
      const params = {};
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      if (selectedProgram !== 'all') params.program = selectedProgram;
      if (selectedCohort !== 'all') params.cohort = selectedCohort;
      if (selectedStatus !== 'all') params.status = selectedStatus;

      const filename = await reportService.downloadExportPdf(selectedDivision, activeTab, params);
      setExportNotice(tx(`Report successfully exported as official PDF "${filename}".`, `تم تصدير التقرير بنجاح كملف PDF رسمي "${filename}".`));
      setTimeout(() => setExportNotice(null), 6000);
    } catch (err) {
      console.error('Export PDF failed', err);
      alert(err.message || tx('Failed to export PDF report', 'تعذر تصدير تقرير PDF'));
    } finally {
      setExporting(false);
    }
  };

  // Handle CSV Export (Secondary fallback)
  const handleExportCsv = async () => {
    try {
      setExporting(true);
      setExportNotice(null);
      const params = {};
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      if (selectedProgram !== 'all') params.program = selectedProgram;
      if (selectedCohort !== 'all') params.cohort = selectedCohort;
      if (selectedStatus !== 'all') params.status = selectedStatus;

      const filename = await reportService.downloadExportCsv(selectedDivision, activeTab, params);
      setExportNotice(tx(`Report successfully exported as CSV "${filename}".`, `تم تصدير التقرير بنجاح كملف CSV "${filename}".`));
      setTimeout(() => setExportNotice(null), 6000);
    } catch (err) {
      console.error('Export failed', err);
      alert(err.message || tx('Failed to export CSV report', 'تعذر تصدير تقرير CSV'));
    } finally {
      setExporting(false);
    }
  };

  const handleClearFilters = () => {
    setSelectedProgram('all');
    setSelectedCohort('all');
    setSelectedStatus('all');
    setSelectedDecision('all');
    setDateFrom('');
    setDateTo('');
  };

  // Filter programs by selected division if not 'all'
  const visiblePrograms = programsList.filter(
    (p) => selectedDivision === 'all' || p.division === selectedDivision
  );
  const visibleCohorts = cohortsList.filter(
    (c) => selectedDivision === 'all' || c.division === selectedDivision
  );

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.headerRow}>
        <div className={styles.titleArea}>
          <h1 className={styles.pageTitle}>
            <i className="fa-solid fa-chart-pie text-primary" aria-hidden="true"></i>
            {tx('Reports & Analytics', 'التقارير والتحليلات')}
          </h1>
          <p className={styles.pageSubtitle}>
            {tx('Operational performance metrics, capacity utilization, financial records, and learning outcomes.', 'مؤشرات الأداء التشغيلي، استغلال السعة، السجلات المالية، ونتائج التعلم.')}
          </p>
        </div>

        <div className={styles.headerActions}>
          {isSuperAdmin && !params.division ? (
            <div className={styles.filterGroup}>
              <span className={styles.filterLabel}>{tx('Division:', 'القسم:')}</span>
              <select
                className="form-select form-select-sm"
                value={selectedDivision}
                onChange={(e) => {
                  setSelectedDivision(e.target.value);
                  setSelectedProgram('all');
                  setSelectedCohort('all');
                }}
                style={{ width: 'auto' }}
              >
                <option value="all">{tx('All Divisions (Academy Gateway)', 'جميع الأقسام (بوابة الأكاديمية)')}</option>
                <option value={DIVISIONS.PRE_UNIVERSITY}>{tx('Pre-University Administration', 'إدارة التعليم ما قبل الجامعي')}</option>
                <option value={DIVISIONS.UNIVERSITY}>{tx('University Administration', 'إدارة التعليم الجامعي')}</option>
              </select>
            </div>
          ) : (
            <div className={styles.scopeBadge}>
              <i className="fa-solid fa-building-columns" aria-hidden="true"></i>
              {DIVISION_LABELS[selectedDivision]
                ? `${divLabel(selectedDivision)} ${tx('Administration', 'الإدارة')}`
                : selectedDivision}
            </div>
          )}

          <button
            type="button"
            id="export-report-pdf-btn"
            className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1"
            onClick={handleExportPdf}
            disabled={exporting || loading}
          >
            {exporting ? (
              <>
                <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                <span>{tx('Generating PDF...', 'جاري إنشاء PDF...')}</span>
              </>
            ) : (
              <>
                <i className="fa-solid fa-file-pdf me-1" aria-hidden="true"></i>
                <span>{tx('Export PDF', 'تصدير PDF')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="export-report-csv-btn"
            className="btn btn-sm btn-outline-secondary"
            onClick={handleExportCsv}
            disabled={exporting || loading}
            title={tx('Export CSV backup', 'تصدير نسخة CSV')}
          >
            <i className="fa-solid fa-file-csv" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className={styles.exportSuccessAlert}>
          <span>
            <i className="fa-solid fa-circle-check me-2" aria-hidden="true"></i>
            {exportNotice}
          </span>
          <button
            type="button"
            className="btn-close btn-close-sm"
            onClick={() => setExportNotice(null)}
            aria-label={tx('Close', 'إغلاق')}
          ></button>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className={styles.tabsNav} role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`${styles.tabBtn} ${activeTab === tab.id ? styles.active : ''}`}
            onClick={() => {
              setReportData(null);
              setLoadedTab(null);
              setActiveTab(tab.id);
              handleClearFilters();
            }}
          >
            <i className={`fa-solid ${tab.icon}`} aria-hidden="true"></i>
            {tx(tab.labelEn, tab.labelAr)}
          </button>
        ))}
      </div>

      {/* Dynamic Filters Bar */}
      <div className={styles.filterCard}>
        <div className={styles.filterControls}>
          <span className="fw-semibold text-muted small me-1">
            <i className="fa-solid fa-filter me-1"></i>{tx('Filters:', 'الفلاتر:')}
          </span>

          {/* Program filter (applicable to applications, enrollments, finance, evaluations, certificates) */}
          {['applications', 'enrollments', 'finance', 'evaluations', 'certificates'].includes(activeTab) && (
            <div className={styles.filterGroup}>
              <select
                className="form-select form-select-sm"
                value={selectedProgram}
                onChange={(e) => {
                  setSelectedProgram(e.target.value);
                  setSelectedCohort('all');
                }}
                style={{ maxWidth: '200px' }}
              >
                <option value="all">{tx('All Programs', 'جميع البرامج')}</option>
                {visiblePrograms.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Cohort filter (applicable to enrollments, evaluations) */}
          {['enrollments', 'evaluations'].includes(activeTab) && (
            <div className={styles.filterGroup}>
              <select
                className="form-select form-select-sm"
                value={selectedCohort}
                onChange={(e) => setSelectedCohort(e.target.value)}
                style={{ maxWidth: '180px' }}
              >
                <option value="all">{tx('All Cohorts', 'جميع الدفعات')}</option>
                {visibleCohorts.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.cohortNumber} - {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status filter for applications */}
          {activeTab === 'applications' && (
            <>
              <div className={styles.filterGroup}>
                <select
                  className="form-select form-select-sm"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="all">{tx('All Statuses', 'جميع الحالات')}</option>
                  <option value="SUBMITTED">{tx('Submitted', 'تم التقديم')}</option>
                  <option value="ELIGIBLE_PAYMENT_PENDING">{tx('Payment Pending', 'بانتظار الدفع')}</option>
                  <option value="CONFIRMED">{tx('Confirmed', 'مؤكد')}</option>
                  <option value="WAITLISTED">{tx('Waitlisted', 'قائمة الانتظار')}</option>
                  <option value="MANUAL_REVIEW">{tx('Manual Review', 'مراجعة يدوية')}</option>
                  <option value="CANCELLED">{tx('Cancelled', 'ملغي')}</option>
                </select>
              </div>

              <div className={styles.filterGroup}>
                <select
                  className="form-select form-select-sm"
                  value={selectedDecision}
                  onChange={(e) => setSelectedDecision(e.target.value)}
                >
                  <option value="all">{tx('All Decisions', 'جميع القرارات')}</option>
                  <option value="ACCEPT">{tx('Accepted', 'مقبول')}</option>
                  <option value="REJECT">{tx('Rejected', 'مرفوض')}</option>
                  <option value="WAITLIST">{tx('Waitlisted', 'قائمة الانتظار')}</option>
                </select>
              </div>
            </>
          )}

          {/* Status filter for enrollments */}
          {activeTab === 'enrollments' && (
            <div className={styles.filterGroup}>
              <select
                className="form-select form-select-sm"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="all">{tx('All Statuses', 'جميع الحالات')}</option>
                <option value="CONFIRMED">{tx('Confirmed', 'مؤكد')}</option>
                <option value="PENDING_PAYMENT">{tx('Pending Payment', 'بانتظار الدفع')}</option>
                <option value="WAITLISTED">{tx('Waitlisted', 'قائمة الانتظار')}</option>
                <option value="CANCELLED">{tx('Cancelled', 'ملغي')}</option>
              </select>
            </div>
          )}

          {/* Date range inputs */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>{tx('From:', 'من:')}</span>
            <input
              type="date"
              className="form-control form-control-sm"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ width: '135px' }}
            />
          </div>

          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>{tx('To:', 'إلى:')}</span>
            <input
              type="date"
              className="form-control form-control-sm"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ width: '135px' }}
            />
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          {(selectedProgram !== 'all' ||
            selectedCohort !== 'all' ||
            selectedStatus !== 'all' ||
            selectedDecision !== 'all' ||
            dateFrom ||
            dateTo) && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={handleClearFilters}
            >
              <i className="fa-solid fa-xmark me-1"></i>{tx('Clear Filters', 'مسح الفلاتر')}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={fetchReport}
            title={tx('Refresh Report Data', 'تحديث بيانات التقرير')}
          >
            <i className="fa-solid fa-arrows-rotate"></i>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <LoadingState message={tx('Generating operational analytics from real database data...', 'جاري إنشاء التحليلات التشغيلية من بيانات قاعدة البيانات الفعلية...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchReport} />
      ) : !reportData ? (
        <EmptyState title={tx('No data available', 'لا توجد بيانات متاحة')} />
      ) : (
        <>
          {/* TAB A: OVERVIEW */}
          {activeTab === 'overview' && loadedTab === 'overview' && reportData && (
            <div className="d-flex flex-column gap-4">
              {/* StatCards KPI Grid */}
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-user-graduate"
                  title={tx('Total Students', 'إجمالي الطلاب')}
                  value={fmtNumber(reportData.summary.totalStudents ?? 0)}
                  subtitle={`${fmtNumber(reportData.summary.activeStudents ?? 0)} ${tx('active', 'نشط')}`}
                  tone="default"
                />
                <StatCard
                  icon="fa-book-open"
                  title={tx('Total Programs', 'إجمالي البرامج')}
                  value={fmtNumber(reportData.summary.totalPrograms ?? 0)}
                  subtitle={`${fmtNumber(reportData.summary.activePrograms ?? 0)} ${tx('active', 'نشط')}`}
                  tone="info"
                />
                <StatCard
                  icon="fa-file-lines"
                  title={tx('Total Applications', 'إجمالي الطلبات')}
                  value={fmtNumber(reportData.summary.totalApplications ?? 0)}
                  subtitle={`${fmtNumber(reportData.summary.acceptedApplications ?? 0)} ${tx('accepted', 'مقبول')} · ${fmtNumber(reportData.summary.waitlistedApplications ?? 0)} ${tx('waitlisted', 'قائمة انتظار')}`}
                  tone="warning"
                />
                <StatCard
                  icon="fa-people-group"
                  title={tx('Total Enrollments', 'إجمالي التسجيلات')}
                  value={fmtNumber(reportData.summary.totalEnrollments ?? 0)}
                  subtitle={`${fmtNumber(reportData.summary.confirmedEnrollments ?? 0)} ${tx('confirmed', 'مؤكد')} · ${fmtNumber(reportData.summary.pendingPayments ?? 0)} ${tx('pending', 'معلق')}`}
                  tone="info"
                />
                <StatCard
                  icon="fa-sack-dollar"
                  title={tx('Total Revenue', 'إجمالي الإيرادات')}
                  value={`${fmtNumber(reportData.summary.totalRevenue ?? 0)} ${unitCurrency}`}
                  subtitle={tx('Verified paid invoices', 'فواتير مدفوعة موثقة')}
                  tone="success"
                />
                <StatCard
                  icon="fa-certificate"
                  title={tx('Certificates Issued', 'الشهادات الصادرة')}
                  value={fmtNumber(reportData.summary.certificatesIssued ?? 0)}
                  subtitle={tx('Issued credentials', 'اعتمادات صادرة')}
                  tone="success"
                />
              </div>

              {/* Trends & Division Breakdowns */}
              <div className={styles.chartsGrid}>
                <div className={styles.sectionCard}>
                  <div className={styles.cardHeader}>
                    <h5 className={styles.cardTitle}>
                      <i className="fa-solid fa-chart-line text-primary"></i>
                      {tx('Applications & Enrollments Activity', 'نشاط الطلبات والتسجيلات')}
                    </h5>
                  </div>
                  <TrendChart
                    data={(reportData.trends || []).map((t) => ({
                      period: t.period,
                      value: t.applications,
                    }))}
                    unit={tx('apps', 'طلب')}
                    color="#3A6985"
                    height={150}
                  />
                </div>

                <div className={styles.sectionCard}>
                  <div className={styles.cardHeader}>
                    <h5 className={styles.cardTitle}>
                      <i className="fa-solid fa-money-bill-trend-up text-success"></i>
                      {tx('Revenue Trend (EGP)', 'اتجاه الإيرادات (ج.م)')}
                    </h5>
                  </div>
                  <TrendChart
                    data={(reportData.trends || []).map((t) => ({
                      period: t.period,
                      value: t.revenue,
                    }))}
                    unit={unitCurrency}
                    color="#10b981"
                    height={150}
                  />
                </div>
              </div>

              {/* Division Breakdown (if All Divisions) */}
              {reportData.divisionBreakdown?.length > 0 && (
                <div className={styles.sectionCard}>
                  <div className={styles.cardHeader}>
                    <h5 className={styles.cardTitle}>
                      <i className="fa-solid fa-network-wired text-secondary"></i>
                      {tx('Divisional Operational Comparison', 'المقارنة التشغيلية للأقسام')}
                    </h5>
                  </div>
                  <DataTable
                    columns={[
                      {
                        key: 'division',
                        label: tx('Division', 'القسم'),
                        render: (row) => (
                          <span className="fw-semibold">
                            {divLabel(row.division)}
                          </span>
                        ),
                      },
                      {
                        key: 'programs',
                        label: tx('Programs', 'البرامج'),
                        render: (row) => `${fmtNumber(row.activePrograms)} / ${fmtNumber(row.programs)}`,
                      },
                      { key: 'applications', label: tx('Applications', 'الطلبات'), render: (row) => fmtNumber(row.applications) },
                      {
                        key: 'enrollments',
                        label: tx('Enrollments', 'التسجيلات'),
                        render: (row) => `${fmtNumber(row.confirmedEnrollments)} ${tx('confirmed', 'مؤكد')} (${fmtNumber(row.enrollments)} ${tx('total', 'إجمالي')})`,
                      },
                      {
                        key: 'revenue',
                        label: tx('Paid Revenue', 'الإيرادات المدفوعة'),
                        render: (row) => (
                          <span className="fw-bold text-success">
                            {fmtNumber(row.revenue)} {unitCurrency}
                          </span>
                        ),
                      },
                      { key: 'certificates', label: tx('Certificates', 'الشهادات'), render: (row) => fmtNumber(row.certificates) },
                    ]}
                    rows={reportData.divisionBreakdown}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB B: APPLICATIONS & ADMISSIONS */}
          {activeTab === 'applications' && loadedTab === 'applications' && reportData && (
            <div className="d-flex flex-column gap-4">
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-file-lines"
                  title={tx('Total Applications', 'إجمالي الطلبات')}
                  value={fmtNumber(reportData.summary.total ?? 0)}
                  subtitle={tx('In selected scope', 'ضمن النطاق المحدد')}
                  tone="default"
                />
                <StatCard
                  icon="fa-circle-check"
                  title={tx('Acceptance Rate', 'نسبة القبول')}
                  value={`${reportData.summary.acceptanceRate ?? 0}%`}
                  subtitle={`${fmtNumber(reportData.summary.accepted ?? 0)} ${tx('accepted', 'مقبول')}`}
                  tone="success"
                />
                <StatCard
                  icon="fa-circle-xmark"
                  title={tx('Rejection Rate', 'نسبة الرفض')}
                  value={`${reportData.summary.rejectionRate ?? 0}%`}
                  subtitle={`${fmtNumber(reportData.summary.rejected ?? 0)} ${tx('rejected', 'مرفوض')}`}
                  tone="danger"
                />
                <StatCard
                  icon="fa-clock-rotate-left"
                  title={tx('Waitlist Volume', 'حجم قائمة الانتظار')}
                  value={fmtNumber(reportData.summary.waitlisted ?? 0)}
                  subtitle={tx('Candidates queued', 'مرشحون في الانتظار')}
                  tone="warning"
                />
                <StatCard
                  icon="fa-stopwatch"
                  title={tx('Avg Decision Turnaround', 'متوسط زمن اتخاذ القرار')}
                  value={
                    reportData.summary.avgDecisionTurnaroundHours !== null && reportData.summary.avgDecisionTurnaroundHours !== undefined
                      ? `${reportData.summary.avgDecisionTurnaroundHours} ${tx('hrs', 'ساعة')}`
                      : tx('N/A', 'غير متاح')
                  }
                  subtitle={`${fmtNumber(reportData.summary.decisionsWithTimestampsCount ?? 0)} ${tx('evaluated records', 'سجل مقيم')}`}
                  tone="info"
                />
              </div>

              <div className={styles.chartsGrid}>
                <DonutChart
                  title={tx('Applications by Status', 'الطلبات حسب الحالة')}
                  items={(reportData.byStatus || []).map((s) => ({
                    label: formatStatusLabel(s.status),
                    value: s.count,
                  }))}
                  centerLabel={tx('Total Apps', 'إجمالي الطلبات')}
                  centerValue={reportData.summary.total ?? 0}
                />
                <BarChart
                  title={tx('Decision Outcomes', 'نتائج القرارات')}
                  items={(reportData.byDecision || []).map((d) => ({
                    label: formatDecision(d.decision),
                    value: d.count,
                    secondaryLabel: `${d.percentage}%`,
                    color:
                      d.decision === 'ACCEPT'
                        ? '#10b981'
                        : d.decision === 'REJECT'
                        ? '#ef4444'
                        : '#f59e0b',
                  }))}
                  unit={tx('apps', 'طلب')}
                />
              </div>

              {/* Programs Breakdown Table */}
              <div className={styles.sectionCard}>
                <div className={styles.cardHeader}>
                  <h5 className={styles.cardTitle}>
                    <i className="fa-solid fa-list-check text-primary"></i>
                    {tx('Applications Breakdown by Program', 'تفصيل الطلبات حسب البرنامج')}
                  </h5>
                </div>
                <DataTable
                  columns={[
                    {
                      key: 'title',
                      label: tx('Program', 'البرنامج'),
                      render: (row) => (
                        <div>
                          <div className="fw-semibold">{row.title}</div>
                          <div className="text-muted small">{row.level} · {divLabel(row.division)}</div>
                        </div>
                      ),
                    },
                    { key: 'total', label: tx('Total Apps', 'إجمالي الطلبات'), render: (row) => fmtNumber(row.total) },
                    {
                      key: 'accepted',
                      label: tx('Accepted', 'مقبول'),
                      render: (row) => <span className="text-success fw-bold">{fmtNumber(row.accepted)}</span>,
                    },
                    {
                      key: 'rejected',
                      label: tx('Rejected', 'مرفوض'),
                      render: (row) => (
                        <span className={row.rejected > 0 ? 'text-danger' : 'text-muted'}>
                          {fmtNumber(row.rejected)}
                        </span>
                      ),
                    },
                    {
                      key: 'waitlisted',
                      label: tx('Waitlist', 'قائمة الانتظار'),
                      render: (row) => (
                        <span className={row.waitlisted > 0 ? 'text-warning' : 'text-muted'}>
                          {fmtNumber(row.waitlisted)}
                        </span>
                      ),
                    },
                    {
                      key: 'acceptanceRate',
                      label: tx('Acceptance Rate', 'نسبة القبول'),
                      render: (row) => (
                        <div className={styles.cellProgress}>
                          <span className={styles.progressText}>{row.acceptanceRate}%</span>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressBar}
                              style={{
                                width: `${Math.min(row.acceptanceRate, 100)}%`,
                                backgroundColor: '#10b981',
                              }}
                            />
                          </div>
                        </div>
                      ),
                    },
                  ]}
                  rows={reportData.byProgram || []}
                  emptyTitle={tx('No applications found for selected criteria', 'لم يتم العثور على طلبات للمعايير المحددة')}
                />
              </div>
            </div>
          )}

          {/* TAB C: ENROLLMENT & CAPACITY */}
          {activeTab === 'enrollments' && loadedTab === 'enrollments' && reportData && (
            <div className="d-flex flex-column gap-4">
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-people-group"
                  title={tx('Total Enrollments', 'إجمالي التسجيلات')}
                  value={fmtNumber(reportData.summary.totalEnrollments ?? 0)}
                  subtitle={tx('All records in scope', 'جميع السجلات ضمن النطاق')}
                  tone="default"
                />
                <StatCard
                  icon="fa-chair"
                  title={tx('Occupied Capacity', 'السعة المشغولة')}
                  value={fmtNumber(reportData.summary.occupiedCapacity ?? 0)}
                  subtitle={tx('Confirmed + Pending Payment', 'مؤكد + بانتظار الدفع')}
                  tone="warning"
                />
                <StatCard
                  icon="fa-circle-check"
                  title={tx('Confirmed Seats', 'المقاعد المؤكدة')}
                  value={fmtNumber(reportData.summary.confirmed ?? 0)}
                  subtitle={tx('Settled enrollments', 'تسجيلات مسددة')}
                  tone="success"
                />
                <StatCard
                  icon="fa-hourglass-half"
                  title={tx('Pending Payment', 'بانتظار الدفع')}
                  value={fmtNumber(reportData.summary.pendingPayment ?? 0)}
                  subtitle={tx('Awaiting payment window', 'في فترة انتظار السداد')}
                  tone="info"
                />
                <StatCard
                  icon="fa-gauge-high"
                  title={tx('Capacity Utilization', 'معدل استغلال السعة')}
                  value={`${reportData.summary.overallUtilizationRate ?? 0}%`}
                  subtitle={`${fmtNumber(reportData.summary.availableSeats ?? 0)} ${tx('seats available', 'مقعد متاح')}`}
                  tone="primary"
                />
                <StatCard
                  icon="fa-arrow-up-right-dots"
                  title={tx('Waitlist Promotions', 'ترقيات قائمة الانتظار')}
                  value={fmtNumber(reportData.summary.waitlistPromotions ?? 0)}
                  subtitle={`${fmtNumber(reportData.summary.cancelled ?? 0)} ${tx('cancellations', 'إلغاءات')}`}
                  tone="success"
                />
              </div>

              {/* Program Capacity Table */}
              <div className={styles.sectionCard}>
                <div className={styles.cardHeader}>
                  <h5 className={styles.cardTitle}>
                    <i className="fa-solid fa-cubes-stacked text-primary"></i>
                    {tx('Program Capacity & Seat Utilization', 'سعة البرامج واستغلال المقاعد')}
                  </h5>
                </div>
                <DataTable
                  columns={[
                    {
                      key: 'title',
                      label: tx('Program', 'البرنامج'),
                      render: (row) => (
                        <div>
                          <div className="fw-semibold">{row.title}</div>
                          <div className="text-muted small">{divLabel(row.division)} · {row.level}</div>
                        </div>
                      ),
                    },
                    { key: 'capacity', label: tx('Max Capacity', 'الحد الأقصى للسعة'), render: (row) => fmtNumber(row.capacity) },
                    {
                      key: 'occupied',
                      label: tx('Occupied', 'المشغول'),
                      render: (row) => (
                        <div>
                          <span className="fw-bold">{fmtNumber(row.occupied)}</span>
                          <span className="text-muted small">
                            {' '}
                            ({fmtNumber(row.confirmed)} {tx('conf', 'مؤكد')}, {fmtNumber(row.pendingPayment)} {tx('pend', 'معلق')})
                          </span>
                        </div>
                      ),
                    },
                    {
                      key: 'available',
                      label: tx('Available', 'المتاح'),
                      render: (row) => (
                        <span className={row.available === 0 ? 'text-danger fw-bold' : 'text-success fw-bold'}>
                          {fmtNumber(row.available)}
                        </span>
                      ),
                    },
                    {
                      key: 'waitlisted',
                      label: tx('Waitlist', 'قائمة الانتظار'),
                      render: (row) => (
                        <span className={row.waitlisted > 0 ? 'badge bg-warning text-dark' : 'text-muted'}>
                          {fmtNumber(row.waitlisted)}
                        </span>
                      ),
                    },
                    {
                      key: 'utilizationRate',
                      label: tx('Utilization', 'الاستغلال'),
                      render: (row) => (
                        <div className={styles.cellProgress}>
                          <span className={styles.progressText}>{row.utilizationRate}%</span>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressBar}
                              style={{
                                width: `${Math.min(row.utilizationRate, 100)}%`,
                                backgroundColor:
                                  row.utilizationRate >= 100
                                    ? '#DF4F4C'
                                    : row.utilizationRate >= 75
                                    ? '#996814'
                                    : '#3A6985',
                              }}
                            />
                          </div>
                        </div>
                      ),
                    },
                  ]}
                  rows={reportData.byProgram || []}
                  emptyTitle={tx('No program capacity records found', 'لم يتم العثور على سجلات سعة للبرامج')}
                />
              </div>

              {/* Cohorts Delivery Breakdown */}
              {reportData.byCohort?.length > 0 && (
                <div className={styles.sectionCard}>
                  <div className={styles.cardHeader}>
                    <h5 className={styles.cardTitle}>
                      <i className="fa-solid fa-users-rectangle text-secondary"></i>
                      {tx('Cohort Delivery & Attendance Status', 'حالة تنفيذ الدفعات والحضور')}
                    </h5>
                  </div>
                  <DataTable
                    columns={[
                      { key: 'cohortNumber', label: tx('Cohort #', 'رقم الدفعة') },
                      { key: 'name', label: tx('Cohort Name', 'اسم الدفعة') },
                      { key: 'programTitle', label: tx('Program', 'البرنامج') },
                      { key: 'capacity', label: tx('Capacity', 'السعة'), render: (row) => fmtNumber(row.capacity) },
                      { key: 'confirmedCount', label: tx('Confirmed Students', 'الطلاب المؤكدون'), render: (row) => fmtNumber(row.confirmedCount) },
                      {
                        key: 'utilizationRate',
                        label: tx('Capacity Fill', 'نسبة الامتلاء'),
                        render: (row) => `${row.utilizationRate}%`,
                      },
                      {
                        key: 'status',
                        label: tx('Status', 'الحالة'),
                        render: (row) => <StatusBadge status={row.status} />,
                      },
                    ]}
                    rows={reportData.byCohort}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB D: FINANCE */}
          {activeTab === 'finance' && loadedTab === 'finance' && reportData && (
            <div className="d-flex flex-column gap-4">
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-file-invoice"
                  title={tx('Total Invoiced', 'إجمالي الفواتير')}
                  value={`${fmtNumber(reportData.summary.totalInvoiced ?? 0)} ${unitCurrency}`}
                  subtitle={`${fmtNumber(reportData.summary.totalInvoicesCount ?? 0)} ${tx('invoices issued', 'فاتورة صادرة')}`}
                  tone="default"
                />
                <StatCard
                  icon="fa-money-bill-wave"
                  title={tx('Paid Revenue', 'الإيرادات المدفوعة')}
                  value={`${fmtNumber(reportData.summary.totalPaid ?? 0)} ${unitCurrency}`}
                  subtitle={`${fmtNumber(reportData.summary.paidInvoicesCount ?? 0)} ${tx('settled invoices', 'فاتورة مسددة')}`}
                  tone="success"
                />
                <StatCard
                  icon="fa-receipt"
                  title={tx('Collection Rate', 'معدل التحصيل')}
                  value={`${reportData.summary.collectionRate ?? 0}%`}
                  subtitle={tx('Paid vs invoiced ratio', 'نسبة المدفوع إلى المفوتر')}
                  tone="primary"
                />
                <StatCard
                  icon="fa-hourglass-start"
                  title={tx('Pending Amount', 'المبلغ المعلق')}
                  value={`${fmtNumber(reportData.summary.pendingAmount ?? 0)} ${unitCurrency}`}
                  subtitle={`${fmtNumber(reportData.summary.pendingCount ?? 0)} ${tx('unpaid invoices', 'فاتورة غير مدفوعة')}`}
                  tone="warning"
                />
                <StatCard
                  icon="fa-clock-rotate-left"
                  title={tx('Expired Amount', 'المبلغ المنتهي')}
                  value={`${fmtNumber(reportData.summary.expiredAmount ?? 0)} ${unitCurrency}`}
                  subtitle={`${fmtNumber(reportData.summary.expiredCount ?? 0)} ${tx('past deadline', 'تجاوزت الموعد')}`}
                  tone="danger"
                />
                <StatCard
                  icon="fa-credit-card"
                  title={tx('Payment Transactions', 'معاملات الدفع')}
                  value={fmtNumber(reportData.summary.paymentTransactionCount ?? 0)}
                  subtitle={tx('Financial audit records', 'سجلات التدقيق المالي')}
                  tone="info"
                />
              </div>

              <div className={styles.chartsGrid}>
                <DonutChart
                  title={tx('Payment Methods Distribution', 'توزيع طرق الدفع')}
                  items={(reportData.byPaymentMethod || []).map((m) => ({
                    label: m.method.replace(/_/g, ' '),
                    value: m.successfulAmount,
                  }))}
                  centerLabel={tx('Total Settled', 'إجمالي المسدد')}
                  centerValue={`${((reportData.summary.totalPaid ?? 0) / 1000).toFixed(0)}k`}
                />
                <BarChart
                  title={tx('Successful Revenue by Method (EGP)', 'الإيرادات الناجحة حسب الطريقة (ج.م)')}
                  items={(reportData.byPaymentMethod || []).map((m) => ({
                    label: m.method.replace(/_/g, ' '),
                    value: m.successfulAmount,
                    secondaryLabel: `${fmtNumber(m.successfulCount)} ${tx('txns', 'معاملة')}`,
                    color: '#10b981',
                  }))}
                  unit={unitCurrency}
                />
              </div>

              {/* Revenue by Program Table */}
              <div className={styles.sectionCard}>
                <div className={styles.cardHeader}>
                  <h5 className={styles.cardTitle}>
                    <i className="fa-solid fa-file-invoice-dollar text-success"></i>
                    {tx('Revenue Breakdown by Program', 'تفصيل الإيرادات حسب البرنامج')}
                  </h5>
                </div>
                <DataTable
                  columns={[
                    {
                      key: 'title',
                      label: tx('Program', 'البرنامج'),
                      render: (row) => (
                        <div>
                          <div className="fw-semibold">{row.title}</div>
                          <div className="text-muted small">
                            {divLabel(row.division)} · {tx('Fee:', 'الرسوم:')} {fmtNumber(row.price ?? 0)} {unitCurrency}
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: 'invoicedAmount',
                      label: tx('Invoiced Amount', 'المبلغ المفوتر'),
                      render: (row) => `${fmtNumber(row.invoicedAmount ?? 0)} ${unitCurrency}`,
                    },
                    {
                      key: 'paidAmount',
                      label: tx('Paid Revenue', 'الإيرادات المدفوعة'),
                      render: (row) => (
                        <span className="fw-bold text-success">
                          {fmtNumber(row.paidAmount ?? 0)} {unitCurrency}
                        </span>
                      ),
                    },
                    {
                      key: 'paidCount',
                      label: tx('Paid Invoices', 'الفواتير المدفوعة'),
                      render: (row) => `${fmtNumber(row.paidCount)} / ${fmtNumber(row.invoiceCount)}`,
                    },
                    {
                      key: 'pendingAmount',
                      label: tx('Pending', 'معلق'),
                      render: (row) => (
                        <span className={row.pendingAmount > 0 ? 'text-warning' : 'text-muted'}>
                          {fmtNumber(row.pendingAmount ?? 0)} {unitCurrency}
                        </span>
                      ),
                    },
                    {
                      key: 'expiredAmount',
                      label: tx('Expired', 'منتهي'),
                      render: (row) => (
                        <span className={row.expiredAmount > 0 ? 'text-danger' : 'text-muted'}>
                          {fmtNumber(row.expiredAmount ?? 0)} {unitCurrency}
                        </span>
                      ),
                    },
                  ]}
                  rows={reportData.byProgram || []}
                  emptyTitle={tx('No financial records found', 'لم يتم العثور على سجلات مالية')}
                />
              </div>
            </div>
          )}

          {/* TAB E: TRAINING & EVALUATION */}
          {activeTab === 'evaluations' && loadedTab === 'evaluations' && reportData && (
            <div className="d-flex flex-column gap-4">
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-graduation-cap"
                  title={tx('Evaluations Recorded', 'التقييمات المسجلة')}
                  value={fmtNumber(reportData.summary.totalEvaluations ?? 0)}
                  subtitle={`${fmtNumber(reportData.summary.evaluatedCohortsCount ?? 0)} ${tx('cohorts evaluated', 'دفعة مقيمة')}`}
                  tone="default"
                />
                <StatCard
                  icon="fa-circle-check"
                  title={tx('Passing Students', 'الطلاب الناجحون')}
                  value={`${reportData.summary.passRate ?? 0}%`}
                  subtitle={`${fmtNumber(reportData.summary.passCount ?? 0)} ${tx('pass outcomes', 'نتيجة نجاح')}`}
                  tone="success"
                />
                <StatCard
                  icon="fa-circle-xmark"
                  title={tx('Failing Outcome', 'نتائج الرسوب')}
                  value={`${reportData.summary.failRate ?? 0}%`}
                  subtitle={`${fmtNumber(reportData.summary.failCount ?? 0)} ${tx('fail outcomes', 'نتيجة رسوب')}`}
                  tone="danger"
                />
                <StatCard
                  icon="fa-chart-simple"
                  title={tx('Average Score', 'متوسط الدرجات')}
                  value={`${reportData.summary.avgScore ?? 0}%`}
                  subtitle={tx('Across graded assignments', 'عبر المهام المقيمة')}
                  tone="primary"
                />
                <StatCard
                  icon="fa-calendar-check"
                  title={tx('Avg Attendance Rate', 'متوسط نسبة الحضور')}
                  value={`${reportData.summary.avgAttendanceRate ?? 0}%`}
                  subtitle={tx('Session presence', 'الحضور في الجلسات')}
                  tone="info"
                />
              </div>

              <div className={styles.chartsGrid}>
                <DonutChart
                  title={tx('Outcome Distribution', 'توزيع النتائج')}
                  items={(reportData.outcomeDistribution || []).map((o) => ({
                    label: formatOutcome(o.outcome),
                    value: o.count,
                    color: o.outcome === 'PASS' ? '#10b981' : o.outcome === 'FAIL' ? '#ef4444' : '#f59e0b',
                  }))}
                  centerLabel={tx('Total Evaluated', 'إجمالي المقيمين')}
                  centerValue={reportData.summary.totalEvaluations ?? 0}
                />
                <BarChart
                  title={tx('Grade Score Distribution', 'توزيع الدرجات')}
                  items={(reportData.scoreDistribution || []).map((s) => ({
                    label: s.range,
                    value: s.count,
                    secondaryLabel: `${s.percentage}%`,
                    color: s.range.includes('Below') ? '#DF4F4C' : '#3A6985',
                  }))}
                  unit={tx('students', 'طالب')}
                />
              </div>

              {/* Cohorts Evaluation Breakdown */}
              <div className={styles.sectionCard}>
                <div className={styles.cardHeader}>
                  <h5 className={styles.cardTitle}>
                    <i className="fa-solid fa-chalkboard-user text-primary"></i>
                    {tx('Evaluation Outcomes by Cohort', 'نتائج التقييم حسب الدفعة')}
                  </h5>
                </div>
                <DataTable
                  columns={[
                    { key: 'cohortNumber', label: tx('Cohort #', 'رقم الدفعة') },
                    { key: 'name', label: tx('Cohort Name', 'اسم الدفعة') },
                    { key: 'programTitle', label: tx('Program', 'البرنامج') },
                    { key: 'total', label: tx('Evaluated', 'المقيمون'), render: (row) => fmtNumber(row.total) },
                    {
                      key: 'passCount',
                      label: tx('Passed', 'ناجح'),
                      render: (row) => <span className="text-success fw-bold">{fmtNumber(row.passCount)}</span>,
                    },
                    {
                      key: 'failCount',
                      label: tx('Failed', 'راسب'),
                      render: (row) => (
                        <span className={row.failCount > 0 ? 'text-danger' : 'text-muted'}>
                          {fmtNumber(row.failCount)}
                        </span>
                      ),
                    },
                    {
                      key: 'passRate',
                      label: tx('Pass Rate', 'نسبة النجاح'),
                      render: (row) => `${row.passRate}%`,
                    },
                    {
                      key: 'avgScore',
                      label: tx('Avg Score', 'متوسط الدرجة'),
                      render: (row) => <span className="fw-semibold">{row.avgScore}%</span>,
                    },
                    {
                      key: 'avgAttendance',
                      label: tx('Avg Attendance', 'متوسط الحضور'),
                      render: (row) => `${row.avgAttendance}%`,
                    },
                  ]}
                  rows={reportData.byCohort || []}
                  emptyTitle={tx('No cohort evaluations found', 'لم يتم العثور على تقييمات للدفعات')}
                />
              </div>
            </div>
          )}

          {/* TAB F: CERTIFICATES */}
          {activeTab === 'certificates' && loadedTab === 'certificates' && reportData && (
            <div className="d-flex flex-column gap-4">
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-certificate"
                  title={tx('Total Certificates', 'إجمالي الشهادات')}
                  value={fmtNumber(reportData.summary.totalCertificates ?? 0)}
                  subtitle={tx('Issued credentials', 'اعتمادات صادرة')}
                  tone="default"
                />
                <StatCard
                  icon="fa-award"
                  title={tx('Active (Valid)', 'نشطة (سارية)')}
                  value={fmtNumber(reportData.summary.issuedCount ?? 0)}
                  subtitle={`${reportData.summary.activeRate ?? 0}% ${tx('active rate', 'نسبة النشطة')}`}
                  tone="success"
                />
                <StatCard
                  icon="fa-ban"
                  title={tx('Revoked Credentials', 'شهادات ملغاة')}
                  value={fmtNumber(reportData.summary.revokedCount ?? 0)}
                  subtitle={tx('Academic audit actions', 'إجراءات التدقيق الأكاديمي')}
                  tone="danger"
                />
              </div>

              {/* Certificates by Program Table */}
              <div className={styles.sectionCard}>
                <div className={styles.cardHeader}>
                  <h5 className={styles.cardTitle}>
                    <i className="fa-solid fa-ribbon text-primary"></i>
                    {tx('Certificates Awarded by Program', 'الشهادات الممنوحة حسب البرنامج')}
                  </h5>
                </div>
                <DataTable
                  columns={[
                    {
                      key: 'title',
                      label: tx('Program', 'البرنامج'),
                      render: (row) => (
                        <div>
                          <div className="fw-semibold">{row.title}</div>
                          <div className="text-muted small">{divLabel(row.division)}</div>
                        </div>
                      ),
                    },
                    {
                      key: 'issued',
                      label: tx('Valid Certificates', 'شهادات سارية'),
                      render: (row) => <span className="text-success fw-bold">{fmtNumber(row.issued)}</span>,
                    },
                    {
                      key: 'revoked',
                      label: tx('Revoked', 'ملغاة'),
                      render: (row) => (
                        <span className={row.revoked > 0 ? 'text-danger' : 'text-muted'}>
                          {fmtNumber(row.revoked)}
                        </span>
                      ),
                    },
                    { key: 'total', label: tx('Total Awarded', 'إجمالي الممنوح'), render: (row) => fmtNumber(row.total) },
                  ]}
                  rows={reportData.byProgram || []}
                  emptyTitle={tx('No certificate records found', 'لم يتم العثور على سجلات شهادات')}
                />
              </div>
            </div>
          )}

          {/* TAB G: NOTIFICATIONS */}
          {activeTab === 'notifications' && loadedTab === 'notifications' && reportData && (
            <div className="d-flex flex-column gap-4">
              <div className={styles.kpiGrid}>
                <StatCard
                  icon="fa-bell"
                  title={tx('Total Generated', 'إجمالي المُنشأ')}
                  value={fmtNumber(reportData.summary.totalNotifications ?? 0)}
                  subtitle={tx('System events triggered', 'أحداث النظام المُطلقة')}
                  tone="default"
                />
                <StatCard
                  icon="fa-envelope-open"
                  title={tx('Read Count', 'عدد المقروءة')}
                  value={fmtNumber(reportData.summary.readCount ?? 0)}
                  subtitle={`${reportData.summary.readRate ?? 0}% ${tx('read rate', 'نسبة القراءة')}`}
                  tone="info"
                />
                <StatCard
                  icon="fa-envelope"
                  title={tx('Unread Count', 'غير المقروءة')}
                  value={fmtNumber(reportData.summary.unreadCount ?? 0)}
                  subtitle={tx('Pending student notice', 'بانتظار اطلاع الطالب')}
                  tone="warning"
                />
                <StatCard
                  icon="fa-paper-plane"
                  title={tx('Official Emails Sent', 'رسائل البريد الرسمية المرسلة')}
                  value={fmtNumber(reportData.summary.emailSentCount ?? 0)}
                  subtitle={tx('SMTP dispatches', 'إرسالات SMTP')}
                  tone="success"
                />
                <StatCard
                  icon="fa-triangle-exclamation"
                  title={tx('Email Failures', 'إخفاقات البريد')}
                  value={fmtNumber(reportData.summary.emailFailureCount ?? 0)}
                  subtitle={tx('Delivery failures', 'إخفاقات التسليم')}
                  tone={reportData.summary.emailFailureCount > 0 ? 'danger' : 'default'}
                />
              </div>

              {/* Notification Types Breakdown */}
              <div className={styles.sectionCard}>
                <div className={styles.cardHeader}>
                  <h5 className={styles.cardTitle}>
                    <i className="fa-solid fa-tags text-primary"></i>
                    {tx('Notification Dispatches by Event Type', 'إرساليات الإشعارات حسب نوع الحدث')}
                  </h5>
                </div>
                <DataTable
                  columns={[
                    {
                      key: 'type',
                      label: tx('Event Type', 'نوع الحدث'),
                      render: (row) => (
                        <span className="fw-semibold">{row.type.replace(/_/g, ' ')}</span>
                      ),
                    },
                    { key: 'count', label: tx('Total Sent', 'إجمالي المرسل'), render: (row) => fmtNumber(row.count) },
                    { key: 'readCount', label: tx('Read', 'مقروء'), render: (row) => fmtNumber(row.readCount) },
                    { key: 'unreadCount', label: tx('Unread', 'غير مقروء'), render: (row) => fmtNumber(row.unreadCount) },
                    {
                      key: 'readRate',
                      label: tx('Read Rate', 'نسبة القراءة'),
                      render: (row) => `${row.readRate}%`,
                    },
                  ]}
                  rows={reportData.byType || []}
                  emptyTitle={tx('No notification events found', 'لم يتم العثور على أحداث إشعارات')}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
