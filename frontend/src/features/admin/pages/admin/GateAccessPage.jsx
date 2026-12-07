import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import gateAccessService from '../../services/api/gateAccessService';
import { useAuth } from '../../hooks/useAuth';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './GateAccessPage.module.css';

export default function GateAccessPage() {
  const { division } = useParams();
  const { user } = useAuth();
  const { tx, fmtDateTime, fmtNumber } = useI18n();

  // Active division filter: URL param takes precedence, otherwise user's division, or 'ALL'
  const activeDivision = division || (user?.role === 'SUPER_ADMIN' ? 'ALL' : user?.division || 'ALL');

  // Core State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cadets, setCadets] = useState([]);
  const [stats, setStats] = useState({
    totalConfirmedEnrollments: 0,
    totalUniqueStudents: 0,
    activeCoursesCount: 0,
    upcomingSessionsCount: 0,
    completeRecordsCount: 0,
    incompleteRecordsCount: 0,
  });

  // Filter Options State
  const [coursesList, setCoursesList] = useState([]);
  const [cohortsList, setCohortsList] = useState([]);
  const [trainingDatesList, setTrainingDatesList] = useState([]);

  // Active Filter Inputs
  const [search, setSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedCohort, setSelectedCohort] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [completenessFilter, setCompletenessFilter] = useState('ALL');

  // Selection State
  const [selectedEnrollmentIds, setSelectedEnrollmentIds] = useState([]);

  // Unmasked National IDs Map (studentId -> unmasked string)
  const [unmaskedNids, setUnmaskedNids] = useState({});
  const [revealingNidFor, setRevealingNidFor] = useState(null);

  // Export Loading State
  const [exporting, setExporting] = useState(false);
  const [exportSuccessMessage, setExportSuccessMessage] = useState('');

  // Modals
  const [activeScheduleCadet, setActiveScheduleCadet] = useState(null);
  const [activeIncompleteCadet, setActiveIncompleteCadet] = useState(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Status Update Sub-modal State
  const [statusUpdateBatch, setStatusUpdateBatch] = useState(null);
  const [newStatusValue, setNewStatusValue] = useState('REVIEWED');
  const [securityOfficerName, setSecurityOfficerName] = useState(() => tx('Agency Gate Commander', 'قائد بوابة الوكالة'));
  const [statusNotes, setStatusNotes] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);

  // 1. Fetch Filter Options
  useEffect(() => {
    async function loadOptions() {
      try {
        const data = await gateAccessService.getFilterOptions(activeDivision);
        setCoursesList(data.courses || []);
        setCohortsList(data.cohorts || []);
        setTrainingDatesList(data.trainingDates || []);
      } catch (err) {
        console.warn('[GateAccess] Failed to load filter options:', err.message);
      }
    }
    loadOptions();
  }, [activeDivision]);

  // 2. Fetch Cadets and Stats
  const fetchCadets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await gateAccessService.getCadets({
        division: activeDivision,
        courseId: selectedCourse || undefined,
        cohortId: selectedCohort || undefined,
        trainingDate: selectedDate || undefined,
        completeness: completenessFilter !== 'ALL' ? completenessFilter : undefined,
        search: search.trim() || undefined,
        limit: 500,
      });

      setCadets(data.cadets || []);
      setStats(
        data.stats || {
          totalConfirmedEnrollments: 0,
          totalUniqueStudents: 0,
          activeCoursesCount: 0,
          upcomingSessionsCount: 0,
          completeRecordsCount: 0,
          incompleteRecordsCount: 0,
        }
      );
      // Reset selection when filter changes
      setSelectedEnrollmentIds([]);
    } catch (err) {
      setError(err.message || tx('Failed to load gate access list.', 'تعذر تحميل قائمة تصاريح البوابة.'));
    } finally {
      setLoading(false);
    }
  }, [activeDivision, selectedCourse, selectedCohort, selectedDate, completenessFilter, search, tx]);

  useEffect(() => {
    fetchCadets();
  }, [fetchCadets]);

  // Selection Handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedEnrollmentIds(cadets.map((c) => c.enrollmentId));
    } else {
      setSelectedEnrollmentIds([]);
    }
  };

  const handleToggleSelectOne = (enrollmentId) => {
    setSelectedEnrollmentIds((prev) =>
      prev.includes(enrollmentId) ? prev.filter((id) => id !== enrollmentId) : [...prev, enrollmentId]
    );
  };

  const isAllSelected = cadets.length > 0 && selectedEnrollmentIds.length === cadets.length;

  // Reveal Unmasked National ID
  const handleRevealNid = async (studentId) => {
    if (unmaskedNids[studentId]) {
      // Toggle back to masked
      setUnmaskedNids((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      return;
    }

    setRevealingNidFor(studentId);
    try {
      const res = await gateAccessService.revealNationalId(studentId);
      setUnmaskedNids((prev) => ({
        ...prev,
        [studentId]: res.nationalId,
      }));
    } catch (err) {
      alert(tx(`Security Authorization Error: ${err.message || 'Could not reveal National ID'}`, `خطأ تفويض أمني: ${err.message || 'تعذر كشف الرقم القومي'}`));
    } finally {
      setRevealingNidFor(null);
    }
  };

  // Reset All Filters
  const handleResetFilters = () => {
    setSearch('');
    setSelectedCourse('');
    setSelectedCohort('');
    setSelectedDate('');
    setCompletenessFilter('ALL');
  };

  // Export to Excel Handler
  const handleExport = async (onlySelected = false) => {
    setExporting(true);
    setExportSuccessMessage('');
    try {
      const payload = {
        division: activeDivision,
        courseId: selectedCourse || undefined,
        cohortId: selectedCohort || undefined,
        trainingDate: selectedDate || undefined,
        completeness: completenessFilter !== 'ALL' ? completenessFilter : undefined,
        search: search.trim() || undefined,
      };

      if (onlySelected && selectedEnrollmentIds.length > 0) {
        // Find corresponding student IDs for selected enrollments
        const selectedCadets = cadets.filter((c) => selectedEnrollmentIds.includes(c.enrollmentId));
        payload.studentIds = selectedCadets.map((c) => c.studentId);
      }

      const res = await gateAccessService.exportToExcel(payload);
      setExportSuccessMessage(tx(`Export complete! File: ${res.fileName} (Batch ID: ${res.batchId})`, `اكتمل التصدير! الملف: ${res.fileName} (معرف الدفعة: ${res.batchId})`));
      setTimeout(() => setExportSuccessMessage(''), 8000);
    } catch (err) {
      alert(tx(`Export Failed: ${err.message || 'Error compiling Excel workbook.'}`, `فشل التصدير: ${err.message || 'حدث خطأ أثناء إنشاء ملف Excel.'}`));
    } finally {
      setExporting(false);
    }
  };

  // Open Export History Modal
  const handleOpenHistory = async () => {
    setShowHistoryModal(true);
    setHistoryLoading(true);
    try {
      const data = await gateAccessService.getExportHistory({ division: activeDivision });
      setHistoryList(data.exports || []);
    } catch (err) {
      alert(tx(`Could not load export history: ${err.message}`, `تعذر تحميل سجل التصدير: ${err.message}`));
    } finally {
      setHistoryLoading(false);
    }
  };

  // Open Status Transition Modal
  const handleOpenStatusModal = (batch, nextStatus) => {
    setStatusUpdateBatch(batch);
    setNewStatusValue(nextStatus);
    setSecurityOfficerName(tx('Major Ahmed Hassan - Space City Gate', 'رائد أحمد حسن - بوابة مدينة الفضاء'));
    setStatusNotes('');
  };

  // Submit Status Transition
  const handleSaveStatus = async () => {
    if (!statusUpdateBatch) return;
    setStatusUpdating(true);
    try {
      await gateAccessService.updateExportStatus(statusUpdateBatch._id, {
        status: newStatusValue,
        securityOfficerName: newStatusValue === 'SENT_TO_SECURITY' ? securityOfficerName : undefined,
        notes: statusNotes,
      });

      // Refresh history list
      const data = await gateAccessService.getExportHistory({ division: activeDivision });
      setHistoryList(data.exports || []);
      setStatusUpdateBatch(null);
    } catch (err) {
      alert(tx(`Status Update Failed: ${err.message}`, `فشل تحديث الحالة: ${err.message}`));
    } finally {
      setStatusUpdating(false);
    }
  };

  const badgeTextDiv = activeDivision === 'ALL' ? tx('ALL DIVISIONS', 'جميع القطاعات') : activeDivision === 'PRE_UNIVERSITY' ? tx('PRE-UNIVERSITY', 'ما قبل الجامعي') : activeDivision === 'UNIVERSITY' ? tx('UNIVERSITY', 'الجامعي') : activeDivision;

  return (
    <div className={styles.container}>
      {/* 1. Header with Aerospace Security Title */}
      <PageHeader
        title={tx('Student Gate Access Management', 'إدارة تصاريح دخول الطلاب للبوابة')}
        subtitle={tx('Collect, organize, verify, and export official student attendance lists for Egyptian Space Agency (EGSA) Gate Security personnel.', 'جمع وتنظيم ومراجعة وتصدير قوائم حضور الطلاب الرسمية لأفراد أمن بوابة وكالة الفضاء المصرية.')}
        badgeText={badgeTextDiv}
      />

      {/* 2. Official Agency Security Notice */}
      <div className={styles.noticeBanner}>
        <i className={`fa-solid fa-shield-halved ${styles.noticeIcon}`}></i>
        <div className={styles.noticeContent}>
          <h4>{tx('Official Agency Gate Security Protocol', 'بروتوكول أمن البوابة الرسمي للوكالة')}</h4>
          <p>
            {tx(
              "The EGSA Space Academy platform collects and compiles confirmed course registrations into official multi-sheet Excel rosters for administrative review. The Admin manually reviews and delivers the exported roster to the agency's gate security officers, who verify authorized physical entry on scheduled training dates.",
              'تقوم منصة أكاديمية وكالة الفضاء المصرية بتجميع تسجيلات الدورات المؤكدة في كشوف Excel رسمية متعددة الأوراق للمراجعة الإدارية، ثم يراجع المسؤول الكشف المصدّر ويسلمه لضباط أمن البوابة للتحقق من تصريح الدخول الفعلي في مواعيد التدريب المحددة.'
            )}
          </p>
        </div>
      </div>

      {/* 3. Key Summary Statistics */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIconWrap} style={{ background: '#e0f2fe', color: '#0369a1' }}>
            <i className="fa-solid fa-user-check"></i>
          </div>
          <div className={styles.statContent}>
            <span className={styles.statValue}>{fmtNumber(stats.totalConfirmedEnrollments)}</span>
            <span className={styles.statLabel}>{tx('Confirmed Enrollments', 'التسجيلات المؤكدة')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIconWrap} style={{ background: '#f3e8ff', color: '#7e22ce' }}>
            <i className="fa-solid fa-graduation-cap"></i>
          </div>
          <div className={styles.statContent}>
            <span className={styles.statValue}>{fmtNumber(stats.totalUniqueStudents)}</span>
            <span className={styles.statLabel}>{tx('Unique Cadets', 'الطلاب الفريدون')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIconWrap} style={{ background: '#ecfdf5', color: '#047857' }}>
            <i className="fa-solid fa-satellite"></i>
          </div>
          <div className={styles.statContent}>
            <span className={styles.statValue}>{fmtNumber(stats.activeCoursesCount)}</span>
            <span className={styles.statLabel}>{tx('Active Courses', 'الدورات النشطة')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIconWrap} style={{ background: '#fef3c7', color: '#b45309' }}>
            <i className="fa-solid fa-calendar-check"></i>
          </div>
          <div className={styles.statContent}>
            <span className={styles.statValue}>{fmtNumber(stats.upcomingSessionsCount)}</span>
            <span className={styles.statLabel}>{tx('Upcoming Sessions', 'الجلسات القادمة')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIconWrap} style={{ background: '#dcfce7', color: '#15803d' }}>
            <i className="fa-solid fa-circle-check"></i>
          </div>
          <div className={styles.statContent}>
            <span className={styles.statValue}>{fmtNumber(stats.completeRecordsCount)}</span>
            <span className={styles.statLabel}>{tx('Complete Records', 'السجلات المكتملة')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIconWrap} style={{ background: '#fee2e2', color: '#b91c1c' }}>
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <div className={styles.statContent}>
            <span className={styles.statValue}>{fmtNumber(stats.incompleteRecordsCount)}</span>
            <span className={styles.statLabel}>{tx('Incomplete Records', 'السجلات غير المكتملة')}</span>
          </div>
        </div>
      </div>

      {/* 4. Controls & Filter Panel */}
      <div className={styles.controlsPanel}>
        <div className={styles.filterRow}>
          {/* Search Input */}
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>{tx('Search Cadet / National ID', 'بحث بالطالب / الرقم القومي')}</label>
            <input
              type="text"
              placeholder={tx('Search by name, National ID, email, phone...', 'ابحث بالاسم أو الرقم القومي أو البريد أو الهاتف...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.inputField}
            />
          </div>

          {/* Course Filter */}
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>{tx('Filter Course', 'تصفية الدورة')}</label>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className={styles.selectField}
            >
              <option value="">{tx('All Confirmed Courses', 'جميع الدورات المؤكدة')}</option>
              {coursesList.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {/* Cohort Filter */}
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>{tx('Filter Cohort', 'تصفية المجموعة')}</label>
            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value)}
              className={styles.selectField}
            >
              <option value="">{tx('All Cohorts & Batches', 'جميع المجموعات والدفعات')}</option>
              {cohortsList.map((coh) => (
                <option key={coh._id} value={coh._id}>
                  {coh.name}
                </option>
              ))}
            </select>
          </div>

          {/* Training Date Filter */}
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>{tx('Training Date', 'تاريخ التدريب')}</label>
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className={styles.selectField}
            >
              <option value="">{tx('Any Training Date', 'أي تاريخ تدريب')}</option>
              {trainingDatesList.map((td) => (
                <option key={td.dateString} value={td.dateString}>
                  {td.dateString} ({td.dayOfWeek})
                </option>
              ))}
            </select>
          </div>

          {/* Information Completeness */}
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>{tx('Record Status', 'اكتمال البيانات')}</label>
            <select
              value={completenessFilter}
              onChange={(e) => setCompletenessFilter(e.target.value)}
              className={styles.selectField}
            >
              <option value="ALL">{tx('All Records', 'جميع السجلات')}</option>
              <option value="COMPLETE">{tx('Complete Records Only', 'السجلات المكتملة فقط')}</option>
              <option value="INCOMPLETE">{tx('Incomplete Records Only', 'السجلات الناقصة فقط')}</option>
            </select>
          </div>

          {/* Reset Filters */}
          <button onClick={handleResetFilters} className={styles.resetBtn} title={tx('Reset all filters', 'إعادة ضبط جميع الفلاتر')}>
            <i className="fa-solid fa-arrow-rotate-left"></i>
            {tx('Reset', 'إعادة ضبط')}
          </button>
        </div>

        {/* Action Bar */}
        <div className={styles.actionBar}>
          <div className={styles.selectionIndicator}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} />
              <span>{tx('Select All on Page', 'تحديد الكل في الصفحة')}</span>
            </label>
            {selectedEnrollmentIds.length > 0 && (
              <span className={styles.selectionCountBadge}>
                {tx(`${selectedEnrollmentIds.length} of ${cadets.length} Selected`, `تم تحديد ${selectedEnrollmentIds.length} من ${cadets.length}`)}
              </span>
            )}
          </div>

          <div className={styles.actionButtonsGroup}>
            <button onClick={handleOpenHistory} className={styles.btnHistory}>
              <i className="fa-solid fa-clock-rotate-left"></i>
              {tx('Export History', 'سجل التصدير')}
            </button>

            <button
              onClick={() => handleExport(selectedEnrollmentIds.length > 0)}
              disabled={exporting || cadets.length === 0}
              className={styles.btnExport}
            >
              {exporting ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin"></i>
                  {tx('Generating Excel Workbook...', 'جارٍ إنشاء ملف Excel...')}
                </>
              ) : (
                <>
                  <i className="fa-solid fa-file-excel"></i>
                  {selectedEnrollmentIds.length > 0
                    ? tx(`Export Selected (${selectedEnrollmentIds.length}) to Excel`, `تصدير المحدد (${selectedEnrollmentIds.length}) إلى Excel`)
                    : tx('Export Filtered Roster (.xlsx)', 'تصدير القائمة المصفاة (.xlsx)')}
                </>
              )}
            </button>
          </div>
        </div>

        {exportSuccessMessage && (
          <div style={{ padding: '0.5rem 1rem', background: '#dcfce7', color: '#15803d', borderRadius: '4px', fontSize: '0.85rem' }}>
            <i className="fa-solid fa-circle-check" style={{ marginInlineEnd: '0.5rem' }}></i>
            {exportSuccessMessage}
          </div>
        )}
      </div>

      {/* 5. Main Gate Access Roster Table */}
      <div className={styles.tableCard}>
        {loading ? (
          <LoadingState message={tx('Compiling verified gate access attendance list...', 'جارٍ تجميع قائمة حضور تصاريح البوابة المعتمدة...')} />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchCadets} />
        ) : cadets.length === 0 ? (
          <EmptyState
            title={tx('No Confirmed Cadets Found', 'لم يتم العثور على طلاب مؤكدين')}
            message={tx('No students match the current gate access criteria. Only accepted students with confirmed enrollments and completed payments appear here.', 'لا يوجد طلاب يطابقون معايير البحث الحالية. يظهر هنا فقط الطلاب المقبولون ذوو التسجيل المؤكد والدفع المكتمل.')}
            actionText={tx('Clear Filters', 'مسح الفلاتر')}
            onAction={handleResetFilters}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>
                    <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} />
                  </th>
                  <th>{tx('Student Name', 'اسم الطالب')}</th>
                  <th>{tx('Egyptian National ID', 'الرقم القومي المصري')}</th>
                  <th>{tx('Contact Info', 'بيانات التواصل')}</th>
                  <th>{tx('Course & Cohort', 'الدورة والمجموعة')}</th>
                  <th>{tx('Dates & Facility Site', 'التواريخ ومقر التدريب')}</th>
                  <th>{tx('Enrollment', 'التسجيل')}</th>
                  <th>{tx('Completeness', 'اكتمال البيانات')}</th>
                  <th style={{ textAlign: 'center' }}>{tx('Schedule', 'الجدول')}</th>
                </tr>
              </thead>
              <tbody>
                {cadets.map((cadet) => {
                  const isSelected = selectedEnrollmentIds.includes(cadet.enrollmentId);
                  const isNidRevealed = Boolean(unmaskedNids[cadet.studentId]);
                  const displayedNid = isNidRevealed ? unmaskedNids[cadet.studentId] : cadet.maskedNationalId;

                  return (
                    <tr key={cadet.enrollmentId} style={{ background: isSelected ? 'rgba(2, 132, 199, 0.04)' : undefined }}>
                      <td>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectOne(cadet.enrollmentId)}
                        />
                      </td>

                      <td>
                        <div className={styles.studentMeta}>
                          <span className={styles.studentName}>{cadet.fullName}</span>
                          <span className={styles.studentSub}>
                            <i className="fa-solid fa-building-columns"></i>
                            {cadet.university}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className={styles.nidContainer}>
                          <span>{displayedNid}</span>
                          <button
                            onClick={() => handleRevealNid(cadet.studentId)}
                            disabled={revealingNidFor === cadet.studentId}
                            className={styles.btnRevealNid}
                            title={isNidRevealed ? tx('Hide National ID', 'إخفاء الرقم القومي') : tx('Reveal full National ID (Audited)', 'إظهار الرقم القومي كاملاً (مسجل في التدقيق)')}
                          >
                            {revealingNidFor === cadet.studentId ? (
                              <i className="fa-solid fa-spinner fa-spin"></i>
                            ) : isNidRevealed ? (
                              <i className="fa-solid fa-eye-slash"></i>
                            ) : (
                              <i className="fa-solid fa-eye"></i>
                            )}
                          </button>
                        </div>
                      </td>

                      <td>
                        <div className={styles.studentMeta}>
                          <span style={{ fontSize: '0.82rem', color: '#1e293b' }}>
                            <i className="fa-solid fa-phone" style={{ marginInlineEnd: '0.35rem', color: '#059669' }}></i>
                            {cadet.phone || '—'}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            <i className="fa-solid fa-envelope" style={{ marginInlineEnd: '0.35rem', color: '#0284c7' }}></i>
                            {cadet.email || '—'}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className={styles.studentMeta}>
                          <span className={styles.courseBadge}>{cadet.courseName}</span>
                          <span className={styles.cohortTag}>{cadet.cohortName}</span>
                        </div>
                      </td>

                      <td>
                        <div className={styles.scheduleSummary}>
                          <span>
                            <i className="fa-solid fa-calendar-days" style={{ marginInlineEnd: '0.35rem', color: '#64748b' }}></i>
                            {cadet.courseStartDateString} {tx('to', 'إلى')} {cadet.courseEndDateString}
                          </span>
                          <span style={{ color: '#475569' }}>
                            <i className="fa-solid fa-location-dot" style={{ marginInlineEnd: '0.35rem', color: '#dc2626' }}></i>
                            {cadet.trainingLocation}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span className={styles.badgeConfirmed}>
                          <i className="fa-solid fa-circle-check" style={{ marginInlineEnd: '0.3rem' }}></i>
                          {cadet.enrollmentStatus}
                        </span>
                      </td>

                      <td>
                        {cadet.isComplete ? (
                          <span className={styles.badgeComplete}>
                            <i className="fa-solid fa-check"></i>
                            {tx('Complete', 'مكتمل')}
                          </span>
                        ) : (
                          <span
                            onClick={() => setActiveIncompleteCadet(cadet)}
                            className={styles.badgeIncomplete}
                            title={tx('Click to view missing fields', 'انقر لعرض الحقول الناقصة')}
                          >
                            <i className="fa-solid fa-triangle-exclamation"></i>
                            {tx(`${cadet.missingFields?.length} missing`, `${cadet.missingFields?.length} ناقص`)}
                          </span>
                        )}
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          onClick={() => setActiveScheduleCadet(cadet)}
                          className={styles.btnSchedule}
                          title={tx('View upcoming sessions schedule', 'عرض جدول الجلسات القادمة')}
                        >
                          <i className="fa-solid fa-list-check"></i>
                          {tx(`${cadet.sessionsCount} Sessions`, `${cadet.sessionsCount} جلسات`)}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. Training Session Schedule Modal */}
      {activeScheduleCadet && (
        <Modal
          title={tx(`Training Schedule: ${activeScheduleCadet.fullName}`, `جدول التدريب: ${activeScheduleCadet.fullName}`)}
          onClose={() => setActiveScheduleCadet(null)}
          size="large"
        >
          <div style={{ marginBottom: '1rem', padding: '0.75rem', background: '#f8fafc', borderRadius: '6px' }}>
            <h4 style={{ margin: '0 0 0.25rem 0', color: '#0f172a' }}>{activeScheduleCadet.courseName}</h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
              <strong>{tx('Cohort:', 'المجموعة:')}</strong> {activeScheduleCadet.cohortName} &nbsp;|&nbsp;{' '}
              <strong>{tx('Location:', 'المقر:')}</strong> {activeScheduleCadet.trainingLocation}
            </p>
          </div>

          <div className={styles.modalList}>
            {activeScheduleCadet.sessions && activeScheduleCadet.sessions.length > 0 ? (
              activeScheduleCadet.sessions.map((s, idx) => (
                <div key={s.sessionId || idx} className={styles.sessionItem}>
                  <div className={styles.sessionNum}>{s.sessionNumber || idx + 1}</div>
                  <div className={styles.sessionInfo}>
                    <h5>{s.title}</h5>
                    <div className={styles.sessionMeta}>
                      <span className={styles.metaItem}>
                        <i className="fa-regular fa-calendar" style={{ color: '#0284c7' }}></i>
                        {s.dateString} ({s.dayOfWeek})
                      </span>
                      <span className={styles.metaItem}>
                        <i className="fa-regular fa-clock" style={{ color: '#059669' }}></i>
                        {s.startTime} - {s.endTime}
                      </span>
                      <span className={styles.metaItem}>
                        <i className="fa-solid fa-location-dot" style={{ color: '#dc2626' }}></i>
                        {s.location}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p style={{ color: '#64748b', fontStyle: 'italic' }}>{tx('No specific training sessions mapped yet for this cohort.', 'لم يتم ربط جلسات تدريبية محددة لهذه المجموعة بعد.')}</p>
            )}
          </div>
        </Modal>
      )}

      {/* 7. Incomplete Record Missing Fields Modal */}
      {activeIncompleteCadet && (
        <Modal
          title={tx(`Information Required: ${activeIncompleteCadet.fullName}`, `بيانات مطلوبة: ${activeIncompleteCadet.fullName}`)}
          onClose={() => setActiveIncompleteCadet(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569' }}>
              {tx('The following mandatory fields are missing or invalid for official agency gate access clearance:', 'الحقول الإلزامية التالية ناقصة أو غير صالحة لإصدار تصريح دخول بوابة الوكالة الرسمي:')}
            </p>

            <ul style={{ margin: 0, paddingInlineStart: '1.25rem', color: '#b91c1c', fontSize: '0.9rem', lineHeight: '1.6' }}>
              {activeIncompleteCadet.missingFields?.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>

            <div style={{ padding: '0.75rem', background: '#fef3c7', borderRadius: '6px', fontSize: '0.85rem', color: '#92400e' }}>
              <i className="fa-solid fa-circle-info" style={{ marginInlineEnd: '0.4rem' }}></i>
              {tx(
                <>To resolve these issues, navigate to <strong>Students Directory</strong> and update this student's profile before sending the final roster to gate security.</>,
                <>لمعالجة هذه النواقص، انتقل إلى <strong>دليل الطلاب</strong> وقم بتحديث ملف هذا الطالب قبل إرسال الكشف النهائي لأمن البوابة.</>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* 8. Export History & Administrative Handling Modal */}
      {showHistoryModal && (
        <Modal
          title={tx('Gate Access Roster Export History & Document Tracking', 'سجل تصدير كشوف تصاريح البوابة وتتبع المستندات')}
          onClose={() => setShowHistoryModal(false)}
          size="large"
        >
          {historyLoading ? (
            <LoadingState message={tx('Loading export history audit log...', 'جارٍ تحميل سجل تدقيق التصدير...')} />
          ) : historyList.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem 0' }}>
              {tx('No export records found. Generated rosters will be logged here for administrative tracking.', 'لا توجد سجلات تصدير. سيتم تسجيل الكشوف المنشأة هنا للمتابعة الإدارية.')}
            </p>
          ) : (
            <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
              <table className={styles.historyTable}>
                <thead>
                  <tr>
                    <th>{tx('Batch ID', 'معرف الدفعة')}</th>
                    <th>{tx('File Name', 'اسم الملف')}</th>
                    <th>{tx('Date Exported', 'تاريخ التصدير')}</th>
                    <th>{tx('Exported By', 'صدّر بواسطة')}</th>
                    <th>{tx('Students', 'الطلاب')}</th>
                    <th>{tx('Status', 'الحالة')}</th>
                    <th>{tx('Action', 'إجراء')}</th>
                  </tr>
                </thead>
                <tbody>
                  {historyList.map((batch) => {
                    const statusClass =
                      batch.status === 'SENT_TO_SECURITY'
                        ? styles.statusSent
                        : batch.status === 'REVIEWED'
                        ? styles.statusReviewed
                        : styles.statusPrepared;

                    return (
                      <tr key={batch._id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{batch.batchId}</td>
                        <td style={{ fontSize: '0.8rem' }}>{batch.fileName}</td>
                        <td>{fmtDateTime(batch.createdAt)}</td>
                        <td>{batch.exportedByName}</td>
                        <td style={{ fontWeight: 600 }}>{batch.studentCount}</td>
                        <td>
                          <span className={statusClass}>
                            {batch.status === 'SENT_TO_SECURITY' ? tx('SENT TO GATE SECURITY', 'أُرسل لأمن البوابة') : batch.status === 'REVIEWED' ? tx('REVIEWED', 'تمت المراجعة') : batch.status === 'PREPARED' ? tx('PREPARED', 'جاهز') : batch.status}
                          </span>
                        </td>
                        <td>
                          {batch.status === 'PREPARED' && (
                            <button
                              onClick={() => handleOpenStatusModal(batch, 'REVIEWED')}
                              className={styles.btnActionSmall}
                            >
                              <i className="fa-solid fa-check-double"></i> {tx('Mark Reviewed', 'تحديد كمراجَع')}
                            </button>
                          )}
                          {batch.status === 'REVIEWED' && (
                            <button
                              onClick={() => handleOpenStatusModal(batch, 'SENT_TO_SECURITY')}
                              className={styles.btnActionSmall}
                              style={{ background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' }}
                            >
                              <i className="fa-solid fa-paper-plane"></i> {tx('Mark Sent to Gate', 'تحديد كمرسل للبوابة')}
                            </button>
                          )}
                          {batch.status === 'SENT_TO_SECURITY' && (
                            <span style={{ fontSize: '0.75rem', color: '#059669' }}>
                              ✓ {tx(`Received by ${batch.securityOfficerName || 'Security'}`, `استلمه ${batch.securityOfficerName || 'الأمن'}`)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {/* 9. Status Transition Sub-Modal */}
      {statusUpdateBatch && (
        <Modal
          title={tx(`Update Document Status: [${statusUpdateBatch.batchId}]`, `تحديث حالة المستند: [${statusUpdateBatch.batchId}]`)}
          onClose={() => setStatusUpdateBatch(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155' }}>
              {tx(
                <>Transitioning export batch from <strong>{statusUpdateBatch.status}</strong> to <strong>{newStatusValue}</strong>.</>,
                <>تحويل حالة دفعة التصدير من <strong>{statusUpdateBatch.status}</strong> إلى <strong>{newStatusValue}</strong>.</>
              )}
            </p>

            {newStatusValue === 'SENT_TO_SECURITY' && (
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>{tx('Gate Security Personnel / Officer Name', 'اسم ضابط / فرد أمن البوابة')}</label>
                <input
                  type="text"
                  value={securityOfficerName}
                  onChange={(e) => setSecurityOfficerName(e.target.value)}
                  placeholder={tx('e.g. Major Ahmed Hassan (North Gate Security)', 'مثال: رائد أحمد حسن (أمن البوابة الشمالية)')}
                  className={styles.inputField}
                  required
                />
              </div>
            )}

            <div className={styles.inputGroup}>
              <label className={styles.inputLabel}>{tx('Administrative Notes', 'ملاحظات إدارية')}</label>
              <textarea
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                placeholder={tx('Optional delivery details, courier dispatch notes, or handover records...', 'تفاصيل تسليم اختيارية أو ملاحظات الإرسال أو سجلات التسليم...')}
                className={styles.inputField}
                style={{ height: '70px', padding: '0.5rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
              <button
                onClick={() => setStatusUpdateBatch(null)}
                className={styles.resetBtn}
                disabled={statusUpdating}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                onClick={handleSaveStatus}
                className={styles.btnExport}
                disabled={statusUpdating}
              >
                {statusUpdating ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i> {tx('Saving...', 'جارٍ الحفظ...')}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check"></i> {tx('Confirm Transition', 'تأكيد التحويل')}
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
