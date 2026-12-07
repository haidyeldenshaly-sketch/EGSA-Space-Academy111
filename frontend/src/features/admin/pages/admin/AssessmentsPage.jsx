import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterBar from '../../components/common/FilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import StatCard from '../../components/common/StatCard';
import Modal from '../../components/common/Modal';
import ConfirmModal from '../../components/common/ConfirmModal';
import adminService from '../../services/api/adminService';
import apiClient from '../../services/api/apiClient';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { DIVISIONS, DIVISION_LABELS } from '../../constants/divisions';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './AssessmentsPage.module.css';

export default function AssessmentsPage() {
  const { division } = useParams();
  const { user } = useAuth();
  const { tx, fmtDateTime, fmtNumber } = useI18n();

  const QUESTION_TYPES = [
    { value: 'SINGLE_CHOICE', label: tx('Single Choice', 'اختيار واحد') },
    { value: 'MULTIPLE_CHOICE', label: tx('Multiple Choice', 'اختيار من متعدد') },
    { value: 'TRUE_FALSE', label: tx('True / False', 'صواب / خطأ') },
    { value: 'RATING', label: tx('Rating (1 - 5)', 'تقييم (1 - 5)') },
  ];
  const [assessments, setAssessments] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');

  // Modals state: Builder
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingAssessmentId, setEditingAssessmentId] = useState(null);
  const [builderForm, setBuilderForm] = useState({
    programId: '',
    title: '',
    description: '',
    instructions: 'Please answer all questions honestly to help us understand your background.',
    timeLimitMinutes: 30,
    thresholds: {
      recommended: 80,
      foundation: 60,
      manualReview: 40,
    },
    questions: [
      {
        questionText: 'Do you have prior experience with space engineering or orbital mechanics?',
        questionType: 'SINGLE_CHOICE',
        options: ['Extensive Experience', 'Basic Knowledge', 'Beginner / No Experience'],
        correctAnswer: 'Basic Knowledge',
        weight: 1,
      },
    ],
  });
  const [builderError, setBuilderError] = useState('');
  const [builderLoading, setBuilderLoading] = useState(false);

  // Modals state: Attempts Viewer
  const [isAttemptsOpen, setIsAttemptsOpen] = useState(false);
  const [viewingAssessment, setViewingAssessment] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);

  // Confirmation toggle
  const [confirmToggle, setConfirmToggle] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  // Fetch assessments and programs
  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const scopeDiv = division || (user?.role === ROLES.SUPER_ADMIN ? 'all' : user?.division);
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== '') params.isActive = statusFilter;
      if (programFilter && programFilter !== 'all') params.programId = programFilter;

      const res = await adminService.listAssessments(scopeDiv, params);
      setAssessments(res.data?.assessments || []);
    } catch (err) {
      setError(err.message || tx('Failed to load assessments', 'تعذر تحميل التقييمات'));
    } finally {
      setLoading(false);
    }
  }, [division, user, search, statusFilter, programFilter, tx]);

  const fetchPrograms = useCallback(async () => {
    try {
      const scopeDiv = division || (user?.role === ROLES.SUPER_ADMIN ? '' : user?.division);
      const res = await apiClient.get('/programs', {
        params: { limit: 100, division: scopeDiv },
      });
      setPrograms(res.data?.data?.programs || []);
    } catch (e) {
      // Non-blocking
    }
  }, [division, user]);

  useEffect(() => {
    fetchAssessments();
    fetchPrograms();
  }, [fetchAssessments, fetchPrograms]);

  // Question Builders helpers
  const addQuestion = () => {
    setBuilderForm((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          questionText: '',
          questionType: 'SINGLE_CHOICE',
          options: ['Option 1', 'Option 2'],
          correctAnswer: 'Option 1',
          weight: 1,
        },
      ],
    }));
  };

  const removeQuestion = (idx) => {
    if (builderForm.questions.length <= 1) {
      alert(tx('Assessment must have at least one question', 'يجب أن يحتوي التقييم على سؤال واحد على الأقل'));
      return;
    }
    setBuilderForm((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== idx),
    }));
  };

  const updateQuestion = (idx, field, value) => {
    setBuilderForm((prev) => {
      const updated = [...prev.questions];
      const q = { ...updated[idx], [field]: value };

      // Adjust defaults when type changes
      if (field === 'questionType') {
        if (value === 'TRUE_FALSE') {
          q.options = ['True', 'False'];
          q.correctAnswer = 'True';
        } else if (value === 'RATING') {
          q.options = ['1', '2', '3', '4', '5'];
          q.correctAnswer = '4';
        } else if (!q.options || q.options.length === 0) {
          q.options = ['Option A', 'Option B'];
          q.correctAnswer = 'Option A';
        }
      }

      updated[idx] = q;
      return { ...prev, questions: updated };
    });
  };

  const addOption = (qIdx) => {
    setBuilderForm((prev) => {
      const updated = [...prev.questions];
      const q = updated[qIdx];
      const opts = [...(q.options || []), `Option ${q.options.length + 1}`];
      updated[qIdx] = { ...q, options: opts };
      return { ...prev, questions: updated };
    });
  };

  const updateOption = (qIdx, optIdx, val) => {
    setBuilderForm((prev) => {
      const updated = [...prev.questions];
      const q = updated[qIdx];
      const opts = [...q.options];
      const oldVal = opts[optIdx];
      opts[optIdx] = val;
      const isCurrentAnswer = q.correctAnswer === oldVal;
      updated[qIdx] = {
        ...q,
        options: opts,
        correctAnswer: isCurrentAnswer ? val : q.correctAnswer,
      };
      return { ...prev, questions: updated };
    });
  };

  const removeOption = (qIdx, optIdx) => {
    setBuilderForm((prev) => {
      const updated = [...prev.questions];
      const q = updated[qIdx];
      if (q.options.length <= 2) {
        alert(tx('Choice questions must have at least 2 options', 'يجب أن تحتوي أسئلة الاختيار على خيارين على الأقل'));
        return prev;
      }
      const opts = q.options.filter((_, i) => i !== optIdx);
      updated[qIdx] = {
        ...q,
        options: opts,
        correctAnswer: opts[0] || '',
      };
      return { ...prev, questions: updated };
    });
  };

  // Open Create Builder
  const handleOpenCreate = () => {
    setEditingAssessmentId(null);
    setBuilderError('');
    setBuilderForm({
      programId: programs[0]?._id || '',
      title: '',
      description: '',
      instructions: 'Please answer all questions before submitting your assessment.',
      timeLimitMinutes: 30,
      thresholds: { recommended: 80, foundation: 60, manualReview: 40 },
      questions: [
        {
          questionText: 'Do you have prior experience with space engineering concepts?',
          questionType: 'SINGLE_CHOICE',
          options: ['Extensive Experience', 'Basic Knowledge', 'Beginner / No Experience'],
          correctAnswer: 'Basic Knowledge',
          weight: 1,
        },
      ],
    });
    setIsBuilderOpen(true);
  };

  // Open Edit Builder
  const handleOpenEdit = (assessment) => {
    setEditingAssessmentId(assessment._id);
    setBuilderError('');
    setBuilderForm({
      programId: assessment.program?._id || assessment.program,
      title: assessment.title || '',
      description: assessment.description || '',
      instructions: assessment.instructions || '',
      timeLimitMinutes: assessment.timeLimitMinutes || 30,
      thresholds: assessment.thresholds || { recommended: 80, foundation: 60, manualReview: 40 },
      questions: assessment.questions?.map((q) => ({
        questionText: q.questionText,
        questionType: q.questionType || 'SINGLE_CHOICE',
        options: q.options || [],
        correctAnswer: q.correctAnswer || (q.options ? q.options[0] : ''),
        weight: q.weight || 1,
      })) || [],
    });
    setIsBuilderOpen(true);
  };

  // Submit Builder (Create or Update)
  const handleBuilderSubmit = async (e) => {
    e.preventDefault();
    setBuilderError('');

    if (!builderForm.title.trim()) {
      setBuilderError(tx('Assessment title is required', 'عنوان التقييم مطلوب'));
      return;
    }
    if (!builderForm.programId) {
      setBuilderError(tx('Please select a program for this assessment', 'يرجى اختيار برنامج لهذا التقييم'));
      return;
    }
    for (let i = 0; i < builderForm.questions.length; i++) {
      const q = builderForm.questions[i];
      if (!q.questionText.trim()) {
        setBuilderError(tx(`Question #${i + 1} text cannot be empty`, `نص السؤال #${i + 1} لا يمكن أن يكون فارغاً`));
        return;
      }
      if (q.correctAnswer === undefined || q.correctAnswer === null || q.correctAnswer === '') {
        setBuilderError(tx(`Question #${i + 1} must have a designated correct answer`, `يجب تحديد إجابة صحيحة للسؤال #${i + 1}`));
        return;
      }
    }

    setBuilderLoading(true);
    try {
      if (editingAssessmentId) {
        await adminService.updateAssessment(editingAssessmentId, builderForm);
      } else {
        await adminService.createAssessment(builderForm);
      }
      setIsBuilderOpen(false);
      fetchAssessments();
    } catch (err) {
      setBuilderError(err.message || tx('Failed to save assessment', 'تعذر حفظ التقييم'));
    } finally {
      setBuilderLoading(false);
    }
  };

  // Toggle Status
  const handleToggleStatus = async () => {
    if (!confirmToggle) return;
    setToggleLoading(true);
    try {
      await adminService.toggleAssessmentStatus(confirmToggle._id, !confirmToggle.isActive);
      setConfirmToggle(null);
      fetchAssessments();
    } catch (err) {
      alert(err.message || tx('Failed to update assessment status', 'تعذر تحديث حالة التقييم'));
    } finally {
      setToggleLoading(false);
    }
  };

  // View Attempts
  const handleOpenAttempts = async (assessment) => {
    setViewingAssessment(assessment);
    setIsAttemptsOpen(true);
    setAttemptsLoading(true);
    try {
      const res = await adminService.listAssessmentAttempts(assessment._id);
      setAttempts(res.attempts || []);
    } catch (err) {
      setAttempts([]);
    } finally {
      setAttemptsLoading(false);
    }
  };

  const getResultBadgeClass = (res) => {
    if (res === 'RECOMMENDED') return styles.resultRecommended;
    if (res === 'FOUNDATION_RECOMMENDED') return styles.resultFoundation;
    if (res === 'MANUAL_REVIEW') return styles.resultManual;
    return styles.resultNotRecommended;
  };

  const resultLabel = (res) => {
    if (res === 'RECOMMENDED') return tx('RECOMMENDED', 'موصى به');
    if (res === 'FOUNDATION_RECOMMENDED') return tx('FOUNDATION RECOMMENDED', 'يوصى بالمسار التأسيسي');
    if (res === 'MANUAL_REVIEW') return tx('MANUAL REVIEW', 'مراجعة يدوية');
    if (res === 'NOT_RECOMMENDED') return tx('NOT RECOMMENDED', 'غير موصى به');
    return res?.replace(/_/g, ' ');
  };

  const columns = [
    {
      key: 'title',
      label: tx('Assessment Title', 'عنوان التقييم'),
      render: (row) => (
        <div>
          <div className="fw-semibold text-primary">{row.title}</div>
          <div className="text-secondary small">{row.program?.title || tx('Program Assessment', 'تقييم البرنامج')}</div>
        </div>
      ),
    },
    {
      key: 'division',
      label: tx('Division', 'القطاع'),
      render: (row) => (
        <span className="badge bg-light text-dark border">
          {row.division === 'PRE_UNIVERSITY' ? tx('Pre-University', 'ما قبل الجامعي') : row.division === 'UNIVERSITY' ? tx('University', 'الجامعي') : (DIVISION_LABELS[row.division] || row.division)}
        </span>
      ),
    },
    {
      key: 'questions',
      label: tx('Questions', 'الأسئلة'),
      render: (row) => (
        <span className="badge bg-secondary-subtle text-secondary">
          <i className="fa-solid fa-list-check me-1"></i>{tx(`${row.questions?.length || 0} Questions`, `${row.questions?.length || 0} أسئلة`)}
        </span>
      ),
    },
    {
      key: 'thresholds',
      label: tx('Pass Thresholds', 'حدود النجاح'),
      render: (row) => (
        <span className="small text-secondary">
          {tx('Rec:', 'مباشر:')} <strong>{row.thresholds?.recommended}%</strong> | {tx('Fnd:', 'تأسيسي:')} <strong>{row.thresholds?.foundation}%</strong>
        </span>
      ),
    },
    {
      key: 'status',
      label: tx('Status', 'الحالة'),
      render: (row) => <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      label: '',
      render: (row) => (
        <div className="d-flex gap-1 justify-content-end">
          <button
            type="button"
            className="btn btn-sm btn-outline-info"
            onClick={() => handleOpenAttempts(row)}
            title={tx('View Student Attempts & Results', 'عرض محاولات الطلاب والنتائج')}
          >
            <i className="fa-solid fa-chart-simple me-1"></i>{tx('Attempts', 'المحاولات')}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => handleOpenEdit(row)}
            title={tx('Edit Assessment', 'تعديل التقييم')}
          >
            <i className="fa-solid fa-pen-to-square me-1"></i>{tx('Edit', 'تعديل')}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${row.isActive ? 'btn-outline-warning' : 'btn-outline-success'}`}
            onClick={() => setConfirmToggle(row)}
            title={row.isActive ? tx('Deactivate Assessment', 'تعطيل التقييم') : tx('Activate Assessment', 'تفعيل التقييم')}
          >
            <i className={`fa-solid ${row.isActive ? 'fa-pause' : 'fa-play'} me-1`}></i>
            {row.isActive ? tx('Disable', 'تعطيل') : tx('Enable', 'تفعيل')}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <PageHeader
        title={tx('Program Readiness & Admission Assessments', 'تقييمات الجاهزية والقبول للبرامج')}
        subtitle={tx('Build candidate evaluation assessments to assess student suitability. Results serve as decision support alongside human admission reviews.', 'بناء تقييمات قياس مدى جاهزية المرشحين للبرامج. تدعم النتائج قرارات لجان مراجعة القبول.')}
        actions={
          <button type="button" className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1.5" onClick={handleOpenCreate}>
            <i className="fa-solid fa-plus" aria-hidden="true"></i>
            <span>{tx('Create Assessment', 'إنشاء تقييم')}</span>
          </button>
        }
      />

      {/* 3-Card Summary Grid */}
      <div className={styles.statsGrid}>
        <StatCard label={tx('Total Assessments', 'إجمالي التقييمات')} value={fmtNumber(assessments.length)} icon="fa-clipboard-question" tone="blue" helper={tx('Configured evaluations', 'التقييمات المُعدّة')} />
        <StatCard label={tx('Active & Published', 'النشطة والمنشورة')} value={fmtNumber(assessments.filter((a) => a.isActive).length)} icon="fa-circle-check" tone="teal" helper={tx('Live in admission flows', 'مفعّلة في مسار القبول')} />
        <StatCard label={tx('Drafts / Inactive', 'مسودات / غير نشطة')} value={fmtNumber(assessments.filter((a) => !a.isActive).length)} icon="fa-pause" tone="default" helper={tx('Disabled from active intake', 'معطّلة عن التقديم الحالي')} />
      </div>

      {/* Controls Bar */}
      <div className={styles.controlsBar}>
        <div className={styles.searchWrap}>
          <SearchBar value={search} onChange={setSearch} placeholder={tx('Search assessments...', 'ابحث عن تقييم...')} />
        </div>
        <div className={styles.filterGroup}>
          <FilterBar
            filters={[
              {
                name: 'status',
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { value: '', label: tx('All Statuses', 'جميع الحالات') },
                  { value: 'true', label: tx('Active', 'نشط') },
                  { value: 'false', label: tx('Inactive', 'غير نشط') },
                ],
              },
            ]}
          />
        </div>
      </div>

      {loading && !assessments.length ? (
        <LoadingState message={tx('Loading assessments...', 'جارٍ تحميل التقييمات...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAssessments} />
      ) : (
        <DataTable columns={columns} rows={assessments} emptyTitle={tx('No assessments created yet', 'لم يتم إنشاء تقييمات بعد')} />
      )}

      {/* BUILDER MODAL */}
      <Modal
        isOpen={isBuilderOpen}
        onClose={() => !builderLoading && setIsBuilderOpen(false)}
        title={editingAssessmentId ? tx('Edit Assessment', 'تعديل التقييم') : tx('Create Program Assessment', 'إنشاء تقييم للبرنامج')}
        subtitle={tx('Define evaluation questions, scoring weights, and recommendation thresholds.', 'تحديد أسئلة التقييم وأوزان الدرجات وحدود التوصية.')}
        size="xl"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setIsBuilderOpen(false)}
              disabled={builderLoading}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleBuilderSubmit}
              disabled={builderLoading}
            >
              {builderLoading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                  {tx('Saving...', 'جارٍ الحفظ...')}
                </>
              ) : (
                tx('Save Assessment', 'حفظ التقييم')
              )}
            </button>
          </>
        }
      >
        {builderError && <div className="alert alert-danger py-2 mb-3">{builderError}</div>}
        <form onSubmit={handleBuilderSubmit}>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Associated Program', 'البرنامج المرتبط')} <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={builderForm.programId}
                onChange={(e) => setBuilderForm((prev) => ({ ...prev, programId: e.target.value }))}
                required
                disabled={!!editingAssessmentId}
              >
                <option value="">{tx('Select a Program...', 'اختر برنامجاً...')}</option>
                {programs.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} ({p.division})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Assessment Title', 'عنوان التقييم')} <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. Space Robotics Readiness Exam', 'مثال: اختبار جاهزية روبوتات الفضاء')}
                value={builderForm.title}
                onChange={(e) => setBuilderForm((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-8">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Instructions for Candidate', 'تعليمات للمتقدم')}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={tx('e.g. Read each scenario carefully. You have 30 minutes to complete.', 'مثال: اقرأ كل سؤال بعناية. لديك 30 دقيقة للإكمال.')}
                value={builderForm.instructions}
                onChange={(e) => setBuilderForm((prev) => ({ ...prev, instructions: e.target.value }))}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
                {tx('Time Limit (Minutes)', 'المدة الزمنية (بالدقائق)')}
              </label>
              <input
                type="number"
                min="5"
                max="180"
                className="form-control"
                value={builderForm.timeLimitMinutes}
                onChange={(e) => setBuilderForm((prev) => ({ ...prev, timeLimitMinutes: e.target.value }))}
              />
            </div>
          </div>

          {/* Thresholds */}
          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>
              {tx('Decision Support Score Thresholds (%)', 'حدود نسب القرار الداعم (%)')}
            </label>
            <div className={styles.thresholdGrid}>
              <div>
                <label className="small text-success fw-bold">{tx('Recommended (Direct)', 'موصى به (قبول مباشر)')}</label>
                <div className="input-group input-group-sm mt-1">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className="form-control"
                    value={builderForm.thresholds.recommended}
                    onChange={(e) =>
                      setBuilderForm((prev) => ({
                        ...prev,
                        thresholds: { ...prev.thresholds, recommended: Number(e.target.value) },
                      }))
                    }
                  />
                  <span className="input-group-text">%</span>
                </div>
                <div className="small text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                  {tx('Candidate demonstrates high readiness.', 'يُظهر المتقدم جاهزية عالية.')}
                </div>
              </div>
              <div>
                <label className="small text-primary fw-bold">{tx('Foundation Recommended', 'يوصى بالتأسيس')}</label>
                <div className="input-group input-group-sm mt-1">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className="form-control"
                    value={builderForm.thresholds.foundation}
                    onChange={(e) =>
                      setBuilderForm((prev) => ({
                        ...prev,
                        thresholds: { ...prev.thresholds, foundation: Number(e.target.value) },
                      }))
                    }
                  />
                  <span className="input-group-text">%</span>
                </div>
                <div className="small text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                  {tx('Recommends preparatory foundation module.', 'يوصى بوحدة تأسيسية تمهيدية.')}
                </div>
              </div>
              <div>
                <label className="small text-warning fw-bold">{tx('Manual Review', 'مراجعة يدوية')}</label>
                <div className="input-group input-group-sm mt-1">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className="form-control"
                    value={builderForm.thresholds.manualReview}
                    onChange={(e) =>
                      setBuilderForm((prev) => ({
                        ...prev,
                        thresholds: { ...prev.thresholds, manualReview: Number(e.target.value) },
                      }))
                    }
                  />
                  <span className="input-group-text">%</span>
                </div>
                <div className="small text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                  {tx('Requires human interview or portfolio check.', 'يتطلب مقابلة شخصية أو فحص ملف.')}
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Questions Builder */}
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0 text-navy">
              {tx(`Assessment Questions (${builderForm.questions.length})`, `أسئلة التقييم (${builderForm.questions.length})`)}
            </h6>
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={addQuestion}>
              <i className="fa-solid fa-plus me-1"></i>{tx('Add Question', 'إضافة سؤال')}
            </button>
          </div>

          {builderForm.questions.map((q, qIdx) => (
            <div key={qIdx} className={styles.questionCard}>
              <div className={styles.questionHeader}>
                <span className={styles.questionBadge}>{tx(`Question #${qIdx + 1}`, `سؤال #${qIdx + 1}`)}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-danger p-0"
                  onClick={() => removeQuestion(qIdx)}
                >
                  <i className="fa-solid fa-trash-can"></i>
                </button>
              </div>

              <div className="row g-2 mb-2">
                <div className="col-md-8">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder={tx('Enter question text...', 'أدخل نص السؤال...')}
                    value={q.questionText}
                    onChange={(e) => updateQuestion(qIdx, 'questionText', e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <select
                    className="form-select form-select-sm"
                    value={q.questionType}
                    onChange={(e) => updateQuestion(qIdx, 'questionType', e.target.value)}
                  >
                    {QUESTION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-1">
                  <input
                    type="number"
                    min="1"
                    className="form-control form-control-sm"
                    title={tx('Weight / Points', 'الوزن / النقاط')}
                    value={q.weight}
                    onChange={(e) => updateQuestion(qIdx, 'weight', Number(e.target.value))}
                  />
                </div>
              </div>

              {/* Options */}
              {(q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTIPLE_CHOICE') && (
                <div className={styles.optionsList}>
                  <div className="small fw-semibold text-secondary">
                    {tx('Options (Select the radio to set the correct answer):', 'الخيارات (حدد الدائرة لتعيين الإجابة الصحيحة):')}
                  </div>
                  {q.options?.map((opt, optIdx) => (
                    <div key={optIdx} className={styles.optionRow}>
                      <input
                        type="radio"
                        name={`correct_q_${qIdx}`}
                        checked={q.correctAnswer === opt}
                        onChange={() => updateQuestion(qIdx, 'correctAnswer', opt)}
                        title={tx('Mark as correct answer', 'تحديد كإجابة صحيحة')}
                      />
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={opt}
                        onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-danger p-0"
                        onClick={() => removeOption(qIdx, optIdx)}
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-decoration-none p-0 align-self-start"
                    onClick={() => addOption(qIdx)}
                  >
                    <i className="fa-solid fa-plus me-1"></i>{tx('Add Option', 'إضافة خيار')}
                  </button>
                </div>
              )}

              {q.questionType === 'TRUE_FALSE' && (
                <div className="d-flex gap-3 align-items-center mt-2 small">
                  <span className="fw-semibold">{tx('Correct Answer:', 'الإجابة الصحيحة:')}</span>
                  <label className="form-check-label d-flex align-items-center gap-1">
                    <input
                      type="radio"
                      name={`tf_${qIdx}`}
                      checked={q.correctAnswer === 'True'}
                      onChange={() => updateQuestion(qIdx, 'correctAnswer', 'True')}
                    />
                    {tx('True', 'صواب')}
                  </label>
                  <label className="form-check-label d-flex align-items-center gap-1">
                    <input
                      type="radio"
                      name={`tf_${qIdx}`}
                      checked={q.correctAnswer === 'False'}
                      onChange={() => updateQuestion(qIdx, 'correctAnswer', 'False')}
                    />
                    {tx('False', 'خطأ')}
                  </label>
                </div>
              )}

              {q.questionType === 'RATING' && (
                <div className="d-flex gap-2 align-items-center mt-2 small">
                  <span className="fw-semibold">{tx('Expected Readiness Rating:', 'تقييم الجاهزية المتوقع:')}</span>
                  {[1, 2, 3, 4, 5].map((val) => (
                    <label key={val} className="d-flex align-items-center gap-1">
                      <input
                        type="radio"
                        name={`rating_${qIdx}`}
                        checked={String(q.correctAnswer) === String(val)}
                        onChange={() => updateQuestion(qIdx, 'correctAnswer', String(val))}
                      />
                      {val}★
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}
        </form>
      </Modal>

      {/* CONFIRM STATUS TOGGLE */}
      <ConfirmModal
        isOpen={!!confirmToggle}
        onClose={() => setConfirmToggle(null)}
        onConfirm={handleToggleStatus}
        title={confirmToggle?.isActive ? tx('Deactivate Assessment', 'تعطيل التقييم') : tx('Activate Assessment', 'تفعيل التقييم')}
        confirmText={confirmToggle?.isActive ? tx('Disable Assessment', 'تعطيل التقييم') : tx('Enable Assessment', 'تفعيل التقييم')}
        confirmTone={confirmToggle?.isActive ? 'warning' : 'success'}
        icon={confirmToggle?.isActive ? 'fa-pause' : 'fa-play'}
        loading={toggleLoading}
        message={
          confirmToggle?.isActive ? (
            <>
              {tx('Deactivate assessment', 'هل تريد تعطيل التقييم')} <strong>{confirmToggle?.title}</strong>؟{' '}
              {tx('Candidates will no longer be able to submit attempts until re-enabled.', 'لن يتمكن المرشحون من تقديم محاولات حتى إعادة تفعيله.')}
            </>
          ) : (
            <>
              {tx('Activate assessment', 'هل تريد تفعيل التقييم')} <strong>{confirmToggle?.title}</strong>{' '}
              {tx('for student evaluation?', 'لتقييم الطلاب؟')}
            </>
          )
        }
      />

      {/* ATTEMPTS VIEWER MODAL */}
      <Modal
        isOpen={isAttemptsOpen}
        onClose={() => setIsAttemptsOpen(false)}
        title={tx(`Student Attempts: ${viewingAssessment?.title || ''}`, `محاولات الطلاب: ${viewingAssessment?.title || ''}`)}
        subtitle={tx('Decision-support scoring records submitted by candidates.', 'سجلات الدرجات الداعمة للقرار المقدمة من المرشحين.')}
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsAttemptsOpen(false)}>
            {tx('Close', 'إغلاق')}
          </button>
        }
      >
        {attemptsLoading ? (
          <LoadingState message={tx('Loading student attempts...', 'جارٍ تحميل محاولات الطلاب...')} />
        ) : attempts.length === 0 ? (
          <div className="text-center py-4 text-secondary">
            <i className="fa-solid fa-clipboard-question display-6 mb-2"></i>
            <div>{tx('No student attempts recorded for this assessment yet.', 'لم يتم تسجيل أي محاولات طلابية لهذا التقييم بعد.')}</div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className={styles.attemptsTable}>
              <thead>
                <tr>
                  <th>{tx('Student', 'الطالب')}</th>
                  <th>{tx('Score', 'الدرجة')}</th>
                  <th>{tx('Recommendation Result', 'نتيجة التوصية')}</th>
                  <th>{tx('Time Taken', 'الوقت المستغرق')}</th>
                  <th>{tx('Submitted At', 'تاريخ الإرسال')}</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((att) => (
                  <tr key={att._id}>
                    <td>
                      <div className="fw-semibold">{att.student?.fullName || tx('Student', 'طالب')}</div>
                      <div className="text-secondary small">{att.student?.email}</div>
                    </td>
                    <td>
                      <div className="fw-bold fs-6">{att.score}%</div>
                      <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                        {att.totalPoints} / {att.maxPoints} {tx('pts', 'نقطة')}
                      </div>
                    </td>
                    <td>
                      <span className={`${styles.resultBadge} ${getResultBadgeClass(att.result)}`}>
                        {resultLabel(att.result)}
                      </span>
                    </td>
                    <td>{att.completionTimeMinutes} {tx('min', 'د')}</td>
                    <td className="small text-secondary">
                      {att.submittedAt ? fmtDateTime(att.submittedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
