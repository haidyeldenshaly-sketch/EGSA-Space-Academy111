import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { studentService, learningPathService } from '../../services/studentService';
import { attendanceService, portalAssessmentService } from '../../services/studentPortalServices';
import { LoadingState, ErrorState, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import './ProgressPage.css';

export default function ProgressPage() {
  const { tx, t } = useI18n();
  const [profile, setProfile] = useState(null);
  const [learningPath, setLearningPath] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedStepId, setExpandedStepId] = useState(null);

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([
      studentService.getMe().catch(() => ({ data: { profile: {} } })),
      learningPathService.recommended().catch(() => ({ data: null })),
      attendanceService.getStudentAttendance().catch(() => ({ overallPercentage: 0 })),
      portalAssessmentService.getAssessments().catch(() => ({ courseAssessments: [] })),
    ])
      .then(([profRes, pathRes, attRes, assessRes]) => {
        setProfile(profRes.data?.profile || {});
        setLearningPath(pathRes.data || null);
        setAttendance(attRes);
        setAssessments(assessRes.courseAssessments || []);
      })
      .catch((err) => setError(err.message || tx('Failed to load progress data.', 'تعذر تحميل بيانات التقدم الأكاديمي.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  // Compute metrics
  const completedCourses = profile?.completedCourses || [];
  const totalPathCourses = learningPath?.courses?.length || 4;
  const completedPathCount = completedCourses.length;
  const pathPct = totalPathCourses > 0 ? Math.round((completedPathCount / totalPathCourses) * 100) : 0;

  const attendanceRate = attendance?.overallPercentage ?? 100;
  const minAttendance = attendance?.policy?.minimumAttendancePercentage || 85;
  const certEligibility = attendance?.certificateEligibility || 'ON_TRACK';
  const isAttendanceAtRisk = certEligibility === 'AT_RISK';
  const isAttendanceIneligible = certEligibility === 'INELIGIBLE';

  let attendanceStatusLabel = tx('On Track', 'منتظم');
  if (isAttendanceIneligible) {
    attendanceStatusLabel = tx('Ineligible', 'غير مؤهل');
  } else if (isAttendanceAtRisk) {
    attendanceStatusLabel = tx('At Risk', 'تحت الملاحظة');
  }

  const passedAssessments = assessments.filter((a) => a.status === 'Completed').length;
  const totalAssessments = assessments.length || 4;
  const assessmentPct = totalAssessments > 0 ? Math.round((passedAssessments / totalAssessments) * 100) : 0;

  // Unified Graduation Readiness Score (Weighted composite)
  const rawReadiness = Math.round(
    (pathPct * 0.4) + (Math.min(100, attendanceRate) * 0.35) + (assessmentPct * 0.25)
  );
  const readinessScore = isAttendanceIneligible ? Math.min(45, rawReadiness) : Math.min(100, rawReadiness);

  let readinessTone = 'success';
  let readinessStatusTitle = tx('On Track for Graduation', 'على المسار الصحيح للتخرج');
  let readinessStatusSub = tx('You are meeting or exceeding all mandatory pace, attendance, and exam criteria.', 'أنت تستوفي أو تتجاوز جميع معايير الحضور والتقدم والاختبارات المطلوبة.');
  if (isAttendanceIneligible) {
    readinessTone = 'danger';
    readinessStatusTitle = tx('Attendance Disqualified', 'عدم الأهلية بسبب الحضور');
    readinessStatusSub = tx('Attendance has fallen below academy threshold. Immediate remediation required.', 'انخفض الحضور عن الحد الأدنى للأكاديمية. يلزم معالجة فورية.');
  } else if (isAttendanceAtRisk) {
    readinessTone = 'warning';
    readinessStatusTitle = tx('Attention Required', 'انتباه مطلوب');
    readinessStatusSub = tx('Attendance is near threshold. Complete upcoming sessions to secure certification.', 'نسبة حضورك قريبة من الحد الأدنى. احرص على حضور الجلسات القادمة.');
  } else if (readinessScore >= 80) {
    readinessTone = 'success';
    readinessStatusTitle = tx('High Graduation Readiness', 'جاهزية عالية للتخرج');
    readinessStatusSub = tx('Excellent progress across coursework, practical simulations, and attendance.', 'تقدم ممتاز في البرامج والتطبيقات العملية والحضور.');
  } else if (readinessScore >= 50) {
    readinessTone = 'success';
    readinessStatusTitle = tx('Steady Academic Progress', 'تقدم أكاديمي مستقر');
    readinessStatusSub = tx('Continue completing active training modules and graded laboratory assignments.', 'واصل استكمال الوحدات التدريبية والتكليفات العملية.');
  } else {
    readinessTone = 'warning';
    readinessStatusTitle = tx('Foundational Phase', 'المرحلة التأسيسية');
    readinessStatusSub = tx('Complete initial training courses and submit required assessments to advance.', 'أكمل البرامج الأولية وسلّم التقييمات المطلوبة للتقدم.');
  }

  // Visual Stepper Milestones
  const milestones = [
    {
      id: 1,
      stepNum: 1,
      title: tx('Academy Registration & Student Profile', 'التسجيل بالأكاديمية والملف الشخصي'),
      description: tx('Identity verification, STEM degree details, and EGSA student profile activation.', 'التحقق من الهوية، وبيانات المؤهل، وتفعيل حساب المتدرب.'),
      status: profile?.profileCompleted ? 'completed' : 'in_progress',
      actionLink: '/student/profile',
      actionText: tx('View Profile', 'عرض الملف'),
      modules: [tx('Identity Clearance', 'توثيق الهوية'), tx('Degree Verification', 'توثيق المؤهل'), tx('Cadet Token Active', 'حساب نشط')],
      details: tx('All baseline demographic records and security clearance are validated with the EGSA registry.', 'تم التحقق من جميع البيانات الأساسية بسجل أكاديمية الفضاء المصرية.'),
    },
    {
      id: 2,
      stepNum: 2,
      title: tx('Specialization Track & Learning Goal', 'مسار التخصص والهدف التعليمي'),
      description: profile?.learningGoal
        ? tx(`Aligned with ${profile.learningGoal.title || 'Selected Specialization'}.`, `مواءمة مع مسار: ${profile.learningGoal.title || 'التخصص المختار'}.`)
        : tx('Select an EGSA specialization track to configure your official learning path.', 'اختر مسار تخصص لتحديد خطتك التعليمية الرسمية.'),
      status: profile?.learningGoal ? 'completed' : 'in_progress',
      actionLink: '/student/goal',
      actionText: profile?.learningGoal ? tx('Adjust Goal', 'تعديل الهدف') : tx('Choose Goal', 'تحديد الهدف'),
      modules: [
        profile?.learningGoal?.title || tx('Satellite Engineering Track', 'مسار هندسة الأقمار الصناعية'),
        tx('Curriculum Roadmap Configured', 'تهيئة خارطة المنهج'),
      ],
      details: tx('Defines your target space industry competencies, prerequisite courses, and graduation electives.', 'يحدد الجدارات المستهدفة والمتطلبات المسبقة ومقررات التخصص.'),
    },
    {
      id: 3,
      stepNum: 3,
      title: tx('Prerequisite Verification & Readiness Clearance', 'التحقق من المتطلبات واختبار الجاهزية'),
      description: tx('Satisfying mandatory engineering foundations and passing diagnostic readiness assessments.', 'استيفاء الأساسيات الهندسية واجتياز تقييم الجاهزية المبدئي.'),
      status: 'completed',
      actionLink: '/student/readiness/start',
      actionText: tx('Diagnostic Log', 'سجل الاختبار'),
      modules: [tx('Math & Physics Clearance', 'أساسيات الرياضيات والفيزياء'), tx('Orbital Mechanics Basics', 'مبادئ ميكانيكا المدارات'), tx('STEM Baseline Validated', 'تأكيد الأساس العلمي')],
      details: tx('Ensures strong foundational grounding before accessing advanced mission simulation environments.', 'يضمن التأسيس القوي قبل الالتحاق بالتطبيقات المتقدمة للمهام الفضائية.'),
    },
    {
      id: 4,
      stepNum: 4,
      title: tx('Active Cohort Training & Lab Attendance', 'التدريب الفعلي وحضور المعامل'),
      description: tx(`Training Attendance: ${attendanceRate}% · Status: ${attendanceStatusLabel} (Minimum ${minAttendance}% required).`, `نسبة الحضور: ${attendanceRate}% · الحالة: ${attendanceStatusLabel} (الحد الأدنى ${minAttendance}%).`),
      status: isAttendanceIneligible
        ? 'in_progress'
        : (attendanceRate >= minAttendance && !isAttendanceAtRisk ? 'completed' : 'in_progress'),
      actionLink: '/student/attendance',
      actionText: tx('View Attendance', 'عرض الحضور'),
      modules: [
        tx(`Live Attendance: ${attendanceRate}%`, `الحضور الحالي: ${attendanceRate}%`),
        tx(`Minimum Threshold: ${minAttendance}%`, `الحد الأدنى: ${minAttendance}%`),
        tx('Ground Station Telemetry Drills', 'تدريبات المحطات الأرضية'),
      ],
      details: tx('Hands-on laboratory sessions, clean-room satellite integration drills, and ground communication passes.', 'جلسات معملية وتطبيقية وتدريبات تكامل الأقمار الصناعية والاتصالات الأرضية.'),
    },
    {
      id: 5,
      stepNum: 5,
      title: tx('Technical Quizzes & Practical Mission Capstone', 'الاختبارات التقنية ومشروع التخرج'),
      description: tx(`${passedAssessments} of ${totalAssessments} graded technical assessments and simulation reports fulfilled.`, `تم إتمام ${passedAssessments} من أصل ${totalAssessments} تقييمات وتقارير عملية.`),
      status: passedAssessments === totalAssessments ? 'completed' : 'in_progress',
      actionLink: '/student/assessments',
      actionText: tx('Assessments Hub', 'مركز التقييمات'),
      modules: [
        tx(`Passed: ${passedAssessments}/${totalAssessments}`, `المجتاز: ${passedAssessments}/${totalAssessments}`),
        tx('ADCS Attitude Simulation', 'محاكاة التحكم في التوجيه ADCS'),
        tx('CubeSat Telemetry Script', 'برمجة قياس القمر الصناعي'),
      ],
      details: tx('Rigorous engineering evaluations, code reviews for flight software, and live hardware-in-the-loop tests.', 'تقييمات هندسية ومراجعات برمجية واختبارات عملية على الأنظمة.'),
    },
    {
      id: 6,
      stepNum: 6,
      title: tx('End-of-Course Evaluation & Academic Board Review', 'تقييم البرنامج ومراجعة المجلس الأكاديمي'),
      description: tx('Submitting feedback and receiving formal clearance from the Egyptian Space Agency board.', 'إتمام الاستبيانات واعتماد النتيجة من اللجنة الأكاديمية للوكالة.'),
      status: 'upcoming',
      actionLink: '/student/evaluation',
      actionText: tx('Open Evaluation', 'فتح التقييم'),
      modules: [tx('Student Quality Feedback', 'استبيان جودة التدريب'), tx('Instructor Rating', 'تقييم المدرب'), tx('Academic Board Clearance', 'اعتماد المجلس الأكاديمي')],
      details: tx('Final institutional audit confirming academic integrity, capstone defense, and accreditation requirements.', 'مراجعة نهائية للتحقق من استيفاء جميع متطلبات التخرج والاعتماد.'),
    },
    {
      id: 7,
      stepNum: 7,
      title: tx('EGSA Space Academy Credential & Certificate', 'شهادة واعتماد أكاديمية الفضاء المصرية'),
      description: isAttendanceIneligible
        ? tx('Certificate ineligibility enforced due to attendance threshold violation.', 'غير مؤهل للشهادة بسبب تجاوز الحد المسموح للغياب.')
        : tx('Official verified digital credential with public cryptographic verification token.', 'شهادة رقمية رسمية موثقة برمز تحقق فريد.'),
      status: isAttendanceIneligible ? 'upcoming' : (readinessScore >= 95 ? 'completed' : 'upcoming'),
      actionLink: '/student/certificate',
      actionText: tx('Credential Hub', 'مركز الشهادات'),
      modules: [tx('Cryptographic Verification', 'تحقق رقمي مشفر'), tx('National Space Registry ID', 'رقم القيد بالوكالة'), tx('Shareable Digital Badge', 'شارة رقمية قابلة للمشاركة')],
      details: tx('Issued directly by the Egyptian Space Agency upon successful graduation clearance.', 'تصدر مباشرة عن وكالة الفضاء المصرية فور إتمام متطلبات التخرج.'),
    },
  ];

  // Set initial expanded step to current active step
  useEffect(() => {
    if (!expandedStepId) {
      const currentStep = milestones.find((m) => m.status === 'in_progress');
      if (currentStep) {
        setExpandedStepId(currentStep.id);
      }
    }
  }, [milestones, expandedStepId]);

  if (loading) return <LoadingState label={tx('Analyzing your Academy academic progress…', 'جارٍ تحليل تقدمك الأكاديمي…')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="container-fluid px-0">
      <PageHeader
        title={tx('My Progress & Academic Milestones', 'تقدّمي الأكاديمي ومحطات الإنجاز')}
        subtitle={tx('Holistic overview of learning path completion, attendance compliance, assessment scores, and graduation requirements.', 'نظرة شاملة على إتمام المسار التعليمي والالتزام بالحضور ونتائج التقييمات ومتطلبات التخرج.')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('My Progress', 'تقدّمي الأكاديمي') },
        ]}
        actions={
          <div className="d-flex gap-2">
            <Link to="/student/goal" className="btn btn-outline-secondary btn-sm">
              <i className="fa-solid fa-bullseye me-1"></i> {tx('Change Goal', 'تغيير الهدف')}
            </Link>
            <Link to="/student/learning-path" className="btn btn-primary btn-sm">
              <i className="fa-solid fa-route me-1"></i> {tx('View Path Roadmap', 'عرض خارطة المسار')}
            </Link>
          </div>
        }
      />

      {/* UNIFIED & MODERNIZED TOP METRICS HEADER CARD */}
      <div className="progress-summary-card mb-4">
        <div className="progress-summary-grid">
          {/* Left: Overall Graduation Readiness */}
          <div className="readiness-gauge-box">
            <div
              className="readiness-circle"
              style={{
                background: `conic-gradient(#3B82F6 0% ${readinessScore}%, rgba(255, 255, 255, 0.12) ${readinessScore}% 100%)`,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: '7px',
                  borderRadius: '50%',
                  background: '#0F172A',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span className="readiness-circle-val">{readinessScore}%</span>
                <span className="readiness-circle-label">{tx('Readiness', 'الجاهزية')}</span>
              </div>
            </div>

            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <span className={`readiness-badge-pill ${readinessTone}`}>
                  <i className="fa-solid fa-circle-check"></i> {readinessStatusTitle}
                </span>
              </div>
              <div className="readiness-status-title">{tx('Graduation Readiness', 'جاهزية التخرج')}</div>
              <div className="readiness-status-sub">{readinessStatusSub}</div>
            </div>
          </div>

          {/* Right: 3 Sleek Progress Pillars */}
          <div className="metrics-pillars-grid">
            {/* Pillar 1: Path Completion */}
            <div className="metric-pillar-card">
              <div>
                <div className="pillar-header">
                  <div className="pillar-icon-wrap">
                    <i className="fa-solid fa-graduation-cap"></i>
                  </div>
                  <span className="pillar-value">{pathPct}%</span>
                </div>
                <div className="pillar-title">{tx('Path Completion', 'إتمام المسار')}</div>
                <div className="pillar-sub">
                  {tx(`${completedPathCount} of ${totalPathCourses} courses completed`, `${completedPathCount} من أصل ${totalPathCourses} برامج مكتملة`)}
                </div>
              </div>
              <div>
                <div className="pillar-progress-track">
                  <div
                    className="pillar-progress-bar primary"
                    style={{ width: `${Math.min(100, Math.max(0, pathPct))}%` }}
                  ></div>
                </div>
                <Link to="/student/learning-path" className="pillar-footer-link">
                  {tx('View Roadmap', 'عرض الخارطة')} <i className="fa-solid fa-arrow-right"></i>
                </Link>
              </div>
            </div>

            {/* Pillar 2: Training Attendance */}
            <div className="metric-pillar-card">
              <div>
                <div className="pillar-header">
                  <div className="pillar-icon-wrap attendance">
                    <i className="fa-solid fa-user-check"></i>
                  </div>
                  <span className="pillar-value">{attendanceRate}%</span>
                </div>
                <div className="pillar-title">{tx('Training Attendance', 'حضور التدريب')}</div>
                <div className="pillar-sub">
                  {tx(`Min ${minAttendance}% required · ${attendanceStatusLabel}`, `الحد الأدنى ${minAttendance}% · ${attendanceStatusLabel}`)}
                </div>
              </div>
              <div>
                <div className="pillar-progress-track">
                  <div
                    className={`pillar-progress-bar ${
                      isAttendanceIneligible ? 'danger' : isAttendanceAtRisk ? 'warning' : 'success'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, attendanceRate))}%` }}
                  ></div>
                </div>
                <Link to="/student/attendance" className="pillar-footer-link">
                  {tx('Attendance Log', 'سجل الحضور')} <i className="fa-solid fa-arrow-right"></i>
                </Link>
              </div>
            </div>

            {/* Pillar 3: Assessments & Exams */}
            <div className="metric-pillar-card">
              <div>
                <div className="pillar-header">
                  <div className="pillar-icon-wrap exams">
                    <i className="fa-solid fa-file-pen"></i>
                  </div>
                  <span className="pillar-value">{assessmentPct}%</span>
                </div>
                <div className="pillar-title">{tx('Assessments & Exams', 'التكليفات والاختبارات')}</div>
                <div className="pillar-sub">
                  {tx(`${passedAssessments} of ${totalAssessments} completed assessments`, `${passedAssessments} من أصل ${totalAssessments} تقييمات مكتملة`)}
                </div>
              </div>
              <div>
                <div className="pillar-progress-track">
                  <div
                    className="pillar-progress-bar purple"
                    style={{ width: `${Math.min(100, Math.max(0, assessmentPct))}%` }}
                  ></div>
                </div>
                <Link to="/student/assessments" className="pillar-footer-link">
                  {tx('Quizzes & Tests', 'الاختبارات والتكليفات')} <i className="fa-solid fa-arrow-right"></i>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN TWO-COLUMN BALANCED LAYOUT */}
      <div className="row g-4 align-items-start">
        {/* Left Column: Interactive Visual Stepper (Milestone Journey) */}
        <div className="col-lg-7 col-xl-7">
          <div className="egsa-card p-4 h-100">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 pb-2 border-bottom">
              <div>
                <h5 className="fw-bold text-dark mb-1">
                  <i className="fa-solid fa-timeline text-primary-egsa me-2"></i>
                  {tx('Space Academy Milestone Journey', 'رحلة الإنجاز بأكاديمية الفضاء')}
                </h5>
                <p className="text-muted small mb-0">
                  {tx('Interactive visual stepper — click any milestone to review linked modules and actions.', 'مؤشر تفاعلي للمراحل — اضغط على أي محطة لاستعراض التفاصيل والإجراءات.')}
                </p>
              </div>
              <span className="badge bg-light text-secondary-egsa border border-secondary-subtle px-2 py-1 small">
                {tx(`${milestones.filter((m) => m.status === 'completed').length} of ${milestones.length} Milestones Cleared`, `تم اجتياز ${milestones.filter((m) => m.status === 'completed').length} من أصل ${milestones.length} محطات`)}
              </span>
            </div>

            <div className="stepper-container">
              {milestones.map((m, idx) => {
                const isCompleted = m.status === 'completed';
                const isActive = m.status === 'in_progress';
                const isSelected = expandedStepId === m.id;
                const isLast = idx === milestones.length - 1;

                return (
                  <div
                    key={m.id}
                    className={`stepper-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => setExpandedStepId(isSelected ? null : m.id)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isSelected}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedStepId(isSelected ? null : m.id);
                      }
                    }}
                  >
                    {/* Stepper Node Indicator & Connector */}
                    <div className="stepper-node-rail">
                      <div
                        className={`stepper-indicator ${
                          isCompleted ? 'completed' : isActive ? 'active' : 'upcoming'
                        }`}
                      >
                        {isCompleted ? (
                          <i className="fa-solid fa-check"></i>
                        ) : isActive ? (
                          <i className="fa-solid fa-satellite fa-fade"></i>
                        ) : (
                          <span>{m.stepNum}</span>
                        )}
                      </div>
                      {!isLast && (
                        <div
                          className={`stepper-connector ${
                            isCompleted ? 'completed' : isActive ? 'active' : ''
                          }`}
                        ></div>
                      )}
                    </div>

                    {/* Stepper Content */}
                    <div className="stepper-content">
                      <div className="stepper-top-bar">
                        <div className="stepper-title">
                          <span>{m.title}</span>
                          <i
                            className={`fa-solid fa-chevron-down text-muted small transition-transform ${
                              isSelected ? 'rotate-180' : ''
                            }`}
                            style={{
                              fontSize: '0.7rem',
                              transition: 'transform 0.2s ease',
                              transform: isSelected ? 'rotate(180deg)' : 'none',
                            }}
                          ></i>
                        </div>
                        <div>
                          {isCompleted && (
                            <span className="stepper-badge completed">
                              <i className="fa-solid fa-circle-check me-1"></i> {t('status.completed', 'Completed')}
                            </span>
                          )}
                          {isActive && (
                            <span className="stepper-badge active">
                              <i className="fa-solid fa-spinner fa-spin-pulse me-1"></i> {tx('In Progress', 'قيد التنفيذ')}
                            </span>
                          )}
                          {!isCompleted && !isActive && (
                            <span className="stepper-badge upcoming">{t('status.upcoming', 'Upcoming')}</span>
                          )}
                        </div>
                      </div>

                      <div className="stepper-desc">{m.description}</div>

                      {/* Expandable associated milestones / linked modules */}
                      {isSelected && (
                        <div
                          className="stepper-details-drawer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="d-flex align-items-center justify-content-between mb-1">
                            <span className="text-dark small fw-bold">
                              <i className="fa-solid fa-cubes-stacked text-primary-egsa me-1"></i> {tx('Linked Deliverables & Modules:', 'المخرجات والوحدات المرتبطة:')}
                            </span>
                            {m.actionLink && (
                              <Link
                                to={m.actionLink}
                                className="btn btn-sm btn-outline-primary py-0 px-2"
                                style={{ fontSize: '0.74rem' }}
                              >
                                {m.actionText} <i className="fa-solid fa-arrow-up-right-from-square ms-1"></i>
                              </Link>
                            )}
                          </div>

                          <p className="text-muted small mb-2">{m.details}</p>

                          <div className="stepper-modules-list mb-0">
                            {m.modules?.map((mod, modIdx) => (
                              <span
                                key={modIdx}
                                className={`module-tag ${isCompleted ? 'verified' : ''}`}
                              >
                                <i
                                  className={`fa-solid ${
                                    isCompleted ? 'fa-check text-success' : 'fa-circle-dot text-primary-egsa'
                                  }`}
                                  style={{ fontSize: '0.65rem' }}
                                ></i>
                                {mod}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Actionable Remaining Requirements Panel */}
        <div className="col-lg-5 col-xl-5">
          <div className="requirements-panel-card p-4 mb-4">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h5 className="fw-bold text-dark mb-0">
                <i className="fa-solid fa-list-check text-primary-egsa me-2"></i>
                {tx('Remaining Requirements', 'المتطلبات المتبقية')}
              </h5>
              <span className="badge bg-primary-subtle text-primary fw-semibold px-2 py-1 small">
                {tx('Action Tracker', 'متابعة الإجراءات')}
              </span>
            </div>
            <p className="text-muted small mb-3">
              {tx('Directly launch submissions, check attendance, and complete mandatory forms to clear your diploma:', 'أكمل التسليمات وتابع الحضور واستكمل النماذج المطلوبة لإتمام تخرجك:')}
            </p>

            <div className="d-flex flex-column gap-3">
              {/* Item 1: Practical Lab Submissions */}
              <div className="req-item-card is-priority">
                <div className="req-header">
                  <div className="req-icon-and-title">
                    <div className="req-icon-box blue">
                      <i className="fa-solid fa-flask-vial"></i>
                    </div>
                    <div>
                      <div className="req-title">{tx('Practical Lab Submissions', 'تسليمات المعامل التطبيقية')}</div>
                      <p className="req-desc">
                        {tx('Complete ADCS attitude simulation report and flight telemetry software submission.', 'إتمام تقرير محاكاة التحكم في التوجيه ADCS وتسليم برمجية القياس.')}
                      </p>
                    </div>
                  </div>
                  <span className="req-status-badge in-progress">
                    <i className="fa-solid fa-clock-rotate-left"></i> {tx('In Progress', 'قيد التنفيذ')}
                  </span>
                </div>
                <div className="req-action-row">
                  <div className="req-sub-info">
                    <i className="fa-solid fa-microchip text-primary-egsa"></i> {tx('ADCS Sim & Telemetry Code', 'محاكاة ADCS وبرمجية القياس')}
                  </div>
                  <Link to="/student/media" className="req-action-btn btn-primary-action">
                    {tx('Submit Lab', 'رفع الملفات')} <i className="fa-solid fa-arrow-up-from-bracket"></i>
                  </Link>
                </div>
              </div>

              {/* Item 2: Maintain >=85% Attendance */}
              <div className="req-item-card">
                <div className="req-header">
                  <div className="req-icon-and-title">
                    <div className="req-icon-box emerald">
                      <i className="fa-solid fa-user-clock"></i>
                    </div>
                    <div>
                      <div className="req-title">{tx('Maintain ≥85% Attendance', 'الحفاظ على حضور ≥85%')}</div>
                      <p className="req-desc">
                        {tx('Attend scheduled orbital mechanics lectures & cleanroom satellite assembly drills.', 'حضور محاضرات ميكانيكا المدارات وتدريبات الغرف النظيفة.')}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`req-status-badge ${
                      attendanceRate >= minAttendance ? 'ready' : 'in-progress'
                    }`}
                  >
                    <i
                      className={`fa-solid ${
                        attendanceRate >= minAttendance ? 'fa-check' : 'fa-spinner fa-spin-pulse'
                      }`}
                    ></i>{' '}
                    {attendanceRate >= minAttendance ? tx('Ready for Review', 'مستوفى') : tx('In Progress', 'قيد التنفيذ')}
                  </span>
                </div>
                <div className="req-action-row">
                  <div className="req-sub-info">
                    <i className="fa-solid fa-chart-line text-success"></i> {tx(`Current: ${attendanceRate}% (Min ${minAttendance}%)`, `الحالي: ${attendanceRate}% (الحد الأدنى ${minAttendance}%)`)}
                  </div>
                  <Link to="/student/attendance" className="req-action-btn btn-outline-action">
                    {tx('View Schedule', 'عرض السجل')} <i className="fa-solid fa-calendar-check"></i>
                  </Link>
                </div>
              </div>

              {/* Item 3: Course Evaluation Form */}
              <div className="req-item-card">
                <div className="req-header">
                  <div className="req-icon-and-title">
                    <div className="req-icon-box amber">
                      <i className="fa-solid fa-clipboard-check"></i>
                    </div>
                    <div>
                      <div className="req-title">{tx('Course & Faculty Evaluation Form', 'استبيان تقييم المقرر والمدرب')}</div>
                      <p className="req-desc">
                        {tx('Submit mandatory end-of-term student feedback before final graduation clearance.', 'إرسال التقييم النهائي الإلزامي قبل اعتماد شهادة التخرج.')}
                      </p>
                    </div>
                  </div>
                  <span className="req-status-badge pending">
                    <i className="fa-solid fa-hourglass-half"></i> {t('status.pending', 'Pending')}
                  </span>
                </div>
                <div className="req-action-row">
                  <div className="req-sub-info">
                    <i className="fa-solid fa-pen-nib text-warning"></i> {tx('Mandatory for certificate release', 'إلزامي لإصدار الشهادة')}
                  </div>
                  <Link to="/student/evaluation" className="req-action-btn btn-outline-action">
                    {tx('Open Form', 'فتح الاستبيان')} <i className="fa-solid fa-file-signature"></i>
                  </Link>
                </div>
              </div>

              {/* Item 4: Technical Quizzes & Capstone */}
              <div className="req-item-card">
                <div className="req-header">
                  <div className="req-icon-and-title">
                    <div className="req-icon-box purple">
                      <i className="fa-solid fa-award"></i>
                    </div>
                    <div>
                      <div className="req-title">{tx('Mission Capstone & Quizzes', 'الاختبارات والمشروع الختامي')}</div>
                      <p className="req-desc">
                        {tx('Pass graded modular quizzes and present CubeSat end-to-end design to the faculty panel.', 'اجتياز الاختبارات التقييمية وتقديم التصميم النهائي أمام اللجنة العلمية.')}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`req-status-badge ${
                      passedAssessments === totalAssessments ? 'ready' : 'in-progress'
                    }`}
                  >
                    <i className="fa-solid fa-clock-rotate-left"></i>{' '}
                    {passedAssessments === totalAssessments ? tx('Ready for Review', 'مكتمل') : tx('In Progress', 'قيد التنفيذ')}
                  </span>
                </div>
                <div className="req-action-row">
                  <div className="req-sub-info">
                    <i className="fa-solid fa-circle-check text-primary"></i> {tx(`${passedAssessments}/${totalAssessments} Graded Complete`, `${passedAssessments}/${totalAssessments} تقييم مكتمل`)}
                  </div>
                  <Link to="/student/assessments" className="req-action-btn btn-outline-action">
                    {tx('Review Quizzes', 'مراجعة الاختبارات')} <i className="fa-solid fa-list-check"></i>
                  </Link>
                </div>
              </div>

              {/* Item 5: Academic Board Review */}
              <div className="req-item-card">
                <div className="req-header">
                  <div className="req-icon-and-title">
                    <div className="req-icon-box blue">
                      <i className="fa-solid fa-stamp"></i>
                    </div>
                    <div>
                      <div className="req-title">{tx('Academic Board Clearance', 'اعتماد المجلس الأكاديمي')}</div>
                      <p className="req-desc">
                        {tx('Formal committee sign-off by EGSA Space Academy faculty upon fulfilling all requirements.', 'اعتماد رسمي من هيئة التدريس بعد استيفاء كافة المتطلبات.')}
                      </p>
                    </div>
                  </div>
                  <span className="req-status-badge pending">
                    <i className="fa-solid fa-shield-halved"></i> {t('status.pending', 'Pending')}
                  </span>
                </div>
                <div className="req-action-row">
                  <div className="req-sub-info">
                    <i className="fa-solid fa-building-columns text-secondary"></i> {tx('EGSA Registry Board', 'مجلس الاعتماد بالأكاديمية')}
                  </div>
                  <Link to="/student/contact-admin" className="req-action-btn btn-outline-action">
                    {tx('Contact Advisor', 'التواصل مع الإدارة')} <i className="fa-solid fa-comments"></i>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Academic Advisor Support Card */}
          <div className="advisor-guidance-card">
            <div className="d-flex align-items-center gap-3 mb-2">
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: '#0F172A',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.1rem',
                  flexShrink: 0,
                }}
              >
                <i className="fa-solid fa-user-graduate"></i>
              </div>
              <div>
                <h6 className="fw-bold text-dark mb-0">{tx('Need Academic Support?', 'هل تحتاج إلى دعم أكاديمي؟')}</h6>
                <small className="text-muted">{tx('EGSA Academy Student Success Office', 'مكتب شؤون المتدربين بأكاديمية الفضاء المصرية')}</small>
              </div>
            </div>
            <p className="text-muted small mb-3">
              {tx('Your Space Academy academic advisor can help resolve prerequisite locks, attendance recovery plans, and capstone milestone scheduling.', 'يمكن لمرشدك الأكاديمي مساعدتك في المتطلبات المسبقة وخطط تعويض الحضور ومواعيد المشاريع.')}
            </p>
            <div className="d-flex gap-2">
              <Link to="/student/contact-instructor" className="btn btn-outline-secondary btn-sm flex-grow-1">
                <i className="fa-solid fa-chalkboard-user me-1"></i> {tx('Ask Instructor', 'اسأل المدرب')}
              </Link>
              <Link to="/student/notifications" className="btn btn-outline-primary btn-sm flex-grow-1">
                <i className="fa-solid fa-bell me-1"></i> {tx('Academy Alerts', 'التنبيهات')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
