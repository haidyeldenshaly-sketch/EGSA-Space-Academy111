import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { applicationService } from '../../services/cycleServices';
import { LoadingState, ErrorState, EmptyState, StatusBadge, PageHeader } from '../../components/StateComponents.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function ApplicationsPage() {
  const { tx, fmtDate, fmtNumber } = useI18n();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const load = () => {
    setLoading(true);
    setError('');
    applicationService
      .my()
      .then((res) => setApplications(res.data || []))
      .catch((err) => setError(err.response?.data?.message || tx('Failed to load applications.', 'تعذر تحميل طلبات الالتحاق.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  // Filter applications by tab
  const filteredApplications = applications.filter((app) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'action_required') {
      return (
        app.status === 'Accepted' ||
        app.status === 'Eligible - Payment Pending' ||
        app.status === 'Readiness Required' ||
        app.status === 'Needs Information' ||
        app.status === 'Foundation Recommended'
      );
    }
    if (activeTab === 'under_review') {
      return (
        app.status === 'Submitted' ||
        app.status === 'Under Review' ||
        app.status === 'Manual Review' ||
        app.status === 'Waitlisted'
      );
    }
    if (activeTab === 'confirmed') {
      return (
        app.status === 'Confirmed' ||
        app.status === 'In Progress' ||
        app.status === 'Completed'
      );
    }
    if (activeTab === 'cancelled') {
      return (
        app.status === 'Cancelled' ||
        app.status === 'No Show' ||
        app.status === 'Incomplete'
      );
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        title={tx('My Applications', 'طلبات الالتحاق')}
        subtitle={tx('Track your application status, review requirements, and take next actions across the Academy admissions pipeline.', 'تابع حالة طلباتك واستوفِ المتطلبات لاستكمال إجراءات القبول.')}
        breadcrumbs={[
          { label: tx('Portal', 'البوابة'), to: '/student/dashboard' },
          { label: tx('My Applications', 'طلبات الالتحاق') },
        ]}
        actions={
          <Link to="/student/programs" className="btn btn-primary btn-sm px-3">
            <i className="fa-solid fa-plus me-1"></i> {tx('Apply for a Course', 'التقديم على برنامج')}
          </Link>
        }
      />

      {/* Filter Tabs */}
      <div className="d-flex flex-wrap gap-2 mb-4">
        <button
          className={`btn btn-sm rounded-pill px-3 ${activeTab === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('all')}
        >
          {tx('All Applications', 'جميع الطلبات')} ({applications.length})
        </button>
        <button
          className={`btn btn-sm rounded-pill px-3 ${activeTab === 'action_required' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('action_required')}
        >
          {tx('Action Required', 'إجراء مطلوب')}
        </button>
        <button
          className={`btn btn-sm rounded-pill px-3 ${activeTab === 'under_review' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('under_review')}
        >
          {tx('Under Review', 'قيد المراجعة')}
        </button>
        <button
          className={`btn btn-sm rounded-pill px-3 ${activeTab === 'confirmed' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('confirmed')}
        >
          {tx('Confirmed & Enrolled', 'مؤكد ومسجل')}
        </button>
        <button
          className={`btn btn-sm rounded-pill px-3 ${activeTab === 'cancelled' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setActiveTab('cancelled')}
        >
          {tx('Cancelled / Expired', 'ملغى / منتهي')}
        </button>
      </div>

      {loading && <LoadingState label={tx('Loading your applications…', 'جارٍ تحميل الطلبات…')} />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && applications.length === 0 && (
        <EmptyState
          icon="fa-file-circle-plus"
          title={tx('No applications submitted yet', 'لم تقدم أي طلبات بعد')}
          message={tx('Explore the EGSA course catalog, check your fit, and apply for training programs to get started.', 'تصفح دليل البرامج، افحص ملاءمتك، وتقدم للالتحاق بالبرامج التدريبية.')}
          actionLabel={tx('Explore Programs', 'استكشاف البرامج')}
          actionLink="/student/programs"
        />
      )}

      {!loading && !error && applications.length > 0 && filteredApplications.length === 0 && (
        <EmptyState
          icon="fa-filter"
          title={tx('No applications in this category', 'لا توجد طلبات في هذا التصنيف')}
          message={tx('Select another tab to view your applications.', 'اختر تبويباً آخر لاستعراض طلباتك.')}
          actionLabel={tx('Show All Applications', 'عرض جميع الطلبات')}
          onAction={() => setActiveTab('all')}
        />
      )}

      {!loading && !error && filteredApplications.length > 0 && (
        <div className="egsa-grid-cols-2 mb-4">
          {filteredApplications.map((app) => (
            <div key={app._id} className="egsa-card p-3 p-md-4 d-flex flex-column justify-content-between">
              <div className="d-flex flex-column justify-content-between flex-grow-1">
                <div className="flex-grow-1">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                      <h5 className="mb-0 fw-bold text-dark">{app.course?.title}</h5>
                      <StatusBadge status={app.status} />
                    </div>

                    <div className="text-muted small d-flex flex-wrap gap-3 mt-2">
                      <span>
                        <i className="fa-regular fa-calendar me-1"></i>
                        {tx('Applied:', 'تاريخ التقديم:')} {fmtDate(app.submittedAt || app.createdAt)}
                      </span>
                      {app.cohort && (
                        <span>
                          <i className="fa-solid fa-users me-1"></i>
                          {tx('Cohort:', 'الدفعة:')} {app.cohort.name || tx('Upcoming', 'قادمة')}
                        </span>
                      )}
                      {app.course?.level && (
                        <span>
                          <i className="fa-solid fa-layer-group me-1"></i>
                          {app.course.level}
                        </span>
                      )}
                      {app.course?.price != null && (
                        <span className="fw-semibold text-dark">
                          <i className="fa-solid fa-tag me-1 text-accent-egsa"></i>
                          {fmtNumber(app.course.price)} {tx('EGP', 'ج.م')}
                        </span>
                      )}
                    </div>

                    {/* Contextual Action Reminder based on real status */}
                    <div className="mt-2 text-muted small">
                      {app.status === 'Accepted' && (
                        <span className="text-success fw-medium">
                          <i className="fa-solid fa-circle-check text-success me-1"></i>
                          {tx('Application Accepted! Complete payment to confirm your enrollment and receive schedule.', 'تم قبول الطلب! أكمل السداد لتأكيد التحاقك والحصول على الجدول.')}
                        </span>
                      )}
                      {app.status === 'Eligible - Payment Pending' && (
                        <span className="text-warning-emphasis fw-medium">
                          <i className="fa-solid fa-triangle-exclamation text-warning me-1"></i>
                          {tx('Payment pending to confirm your seat reservation. Seat held until 72h before training start.', 'بانتظار السداد لتأكيد حجز المقعد قبل بدء التدريب بـ 72 ساعة.')}
                        </span>
                      )}
                      {(app.status === 'Under Review' || app.status === 'Submitted') && (
                        <span className="text-primary-egsa fw-medium">
                          <i className="fa-solid fa-clock-rotate-left me-1"></i>
                          {tx('Your application has been received and is currently under review by the EGSA Academic Committee.', 'تم استلام طلبك وهو قيد المراجعة من اللجنة الأكاديمية للوكالة.')}
                        </span>
                      )}
                      {app.status === 'Rejected' && (
                        <span className="text-danger fw-medium">
                          <i className="fa-solid fa-circle-xmark text-danger me-1"></i>
                          {tx('Application not accepted for this intake.', 'لم يتم قبول الطلب لهذه الدورة.')} {app.rejectionReason ? `(${app.rejectionReason})` : ''}
                        </span>
                      )}
                      {app.status === 'Readiness Required' && (
                        <span className="text-primary-egsa fw-medium">
                          <i className="fa-solid fa-pen-to-square me-1"></i>
                          {tx('Initial readiness assessment required to evaluate program alignment.', 'مطلوب اجتياز اختبار الجاهزية المبدئي لتقييم ملاءمة البرنامج.')}
                        </span>
                      )}
                      {app.status === 'Foundation Recommended' && (
                        <span className="text-accent-egsa fw-medium">
                          <i className="fa-solid fa-lightbulb me-1"></i>
                          {tx('Foundation path recommended to bridge prerequisite knowledge gaps.', 'يُوصى بالمسار التأسيسي لاستكمال المعارف المسبقة.')}
                        </span>
                      )}
                      {app.status === 'Manual Review' && (
                        <span className="text-muted">
                          <i className="fa-solid fa-user-clock me-1"></i>
                          {tx('Your application is undergoing evaluation by the EGSA Admissions Committee.', 'طلبك قيد التقييم لدى لجنة القبول.')}
                        </span>
                      )}
                      {app.status === 'Waitlisted' && (
                        <span className="text-muted">
                          <i className="fa-solid fa-clock-rotate-left me-1"></i>
                          {tx('Cohort is currently full. You will be automatically notified if a seat becomes available.', 'الدفعة مكتملة حالياً، وسيتم إشعارك تلقائياً عند توفر مقعد.')}
                        </span>
                      )}
                      {app.status === 'Confirmed' && (
                        <span className="text-secondary-egsa fw-medium">
                          <i className="fa-solid fa-circle-check me-1"></i>
                          {tx('Admission confirmed! You are enrolled in this training program.', 'تم تأكيد القبول وأنت مسجل في هذا البرنامج.')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-3 border-top mt-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                    {(app.status === 'Accepted' || app.status === 'Eligible - Payment Pending') && (
                      <Link
                        to={`/student/payments?invoiceId=${app.invoice?._id || (typeof app.invoice === 'string' ? app.invoice : '')}&applicationId=${app._id}`}
                        className="btn btn-primary btn-sm"
                      >
                        {app.invoice?.status === 'Payment Initiated' ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin me-1"></i> {tx('Continue Payment', 'متابعة السداد')}
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-credit-card me-1"></i> {tx('Pay Now', 'ادفع الآن')}
                          </>
                        )}
                      </Link>
                    )}
                    {app.status === 'Readiness Required' && (
                      <Link to={`/student/readiness/start?courseId=${app.course?._id}`} className="btn btn-primary btn-sm">
                        <i className="fa-solid fa-pen-to-square me-1"></i> {tx('Take Readiness', 'إجراء اختبار الجاهزية')}
                      </Link>
                    )}
                    {app.status === 'Foundation Recommended' && (
                      <Link to={`/student/applications/${app._id}/foundation`} className="btn btn-warning text-dark btn-sm fw-semibold">
                        <i className="fa-solid fa-graduation-cap me-1"></i> {tx('Review Foundation Request', 'مراجعة طلب المسار التأسيسي')}
                      </Link>
                    )}
                    {app.status === 'Confirmed' && (
                      <Link to="/student/training" className="btn btn-secondary btn-sm">
                        <i className="fa-solid fa-graduation-cap me-1"></i> {tx('Go to Training', 'الانتقال للتدريب')}
                      </Link>
                    )}
                    <Link to={`/student/applications/${app._id}`} className="btn btn-outline-primary btn-sm">
                      {tx('View Application Details', 'عرض تفاصيل الطلب')} <i className="fa-solid fa-chevron-right ms-1 small"></i>
                    </Link>
                  </div>
                </div>
              </div>
          ))}
        </div>
      )}
    </div>
  );
}
