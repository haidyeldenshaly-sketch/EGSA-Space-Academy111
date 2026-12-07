import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  listAdminNotifications,
  getEmailConfig,
  updateEmailConfig,
  previewBroadcastRecipients,
  broadcastAnnouncement,
  retryNotificationEmail,
  sendStudentMessage,
  sendFeedbackReminder,
} from '../../services/api/notificationService';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { ROLE_TO_DIVISION, DIVISION_LABELS } from '../../constants/divisions';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import LoadingState from '../../components/common/LoadingState';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './AdminNotificationsPage.module.css';

const TYPE_META_CONFIG = {
  APPLICATION_DECISION: {
    labelEn: 'Application Decision',
    labelAr: 'قرار طلب الالتحاق',
    icon: 'fa-file-signature',
    badgeClass: 'bg-primary-subtle text-primary border border-primary-subtle',
  },
  PAYMENT_CONFIRMED: {
    labelEn: 'Payment Confirmed',
    labelAr: 'تأكيد الدفع',
    icon: 'fa-receipt',
    badgeClass: 'bg-success-subtle text-success border border-success-subtle',
  },
  PAYMENT_EXPIRED: {
    labelEn: 'Payment Expired',
    labelAr: 'انتهاء مهلة الدفع',
    icon: 'fa-clock-rotate-left',
    badgeClass: 'bg-warning-subtle text-warning border border-warning-subtle',
  },
  ENROLLMENT_WAITLISTED: {
    labelEn: 'Waitlisted',
    labelAr: 'قائمة الانتظار',
    icon: 'fa-hourglass-half',
    badgeClass: 'bg-info-subtle text-info border border-info-subtle',
  },
  ENROLLMENT_PROMOTED: {
    labelEn: 'Waitlist Promoted',
    labelAr: 'ترقية من قائمة الانتظار',
    icon: 'fa-arrow-up-right-dots',
    badgeClass: 'bg-primary-subtle text-primary border border-primary-subtle',
  },
  EVALUATION_PUBLISHED: {
    labelEn: 'Evaluation Result',
    labelAr: 'نتيجة التقييم',
    icon: 'fa-chart-pie',
    badgeClass: 'bg-indigo-subtle text-indigo border border-indigo-subtle',
  },
  CERTIFICATE_ISSUED: {
    labelEn: 'Certificate Issued',
    labelAr: 'إصدار شهادة',
    icon: 'fa-award',
    badgeClass: 'bg-success-subtle text-success border border-success-subtle',
  },
  CERTIFICATE_REVOKED: {
    labelEn: 'Certificate Revoked',
    labelAr: 'سحب شهادة',
    icon: 'fa-ban',
    badgeClass: 'bg-danger-subtle text-danger border border-danger-subtle',
  },
  GENERAL_ANNOUNCEMENT: {
    labelEn: 'Broadcast Announcement',
    labelAr: 'إعلان عام',
    icon: 'fa-bullhorn',
    badgeClass: 'bg-primary-subtle text-primary border border-primary-subtle',
  },
  STUDENT_MESSAGE: {
    labelEn: 'Student Message',
    labelAr: 'رسالة طالب',
    icon: 'fa-envelope',
    badgeClass: 'bg-info-subtle text-info border border-info-subtle',
  },
  FEEDBACK_REMINDER: {
    labelEn: 'Feedback Reminder',
    labelAr: 'تذكير بالتقييم',
    icon: 'fa-clipboard-question',
    badgeClass: 'bg-warning-subtle text-warning border border-warning-subtle',
  },
};

function sanitizeRecipientName(fullName, fallback = 'Enrolled Student') {
  if (!fullName || typeof fullName !== 'string') return fallback;
  // Strip repeated/duplicate '(Verified)' suffixes that were appended during test script runs
  const cleaned = fullName.replace(/(\s*\((?:Verified|Test)\))+/gi, '').trim();
  return cleaned || fullName;
}

export default function AdminNotificationsPage() {
  const { user } = useAuth();
  const { tx, fmtDate, fmtDateTime, fmtNumber } = useI18n();
  const params = useParams();

  const TYPE_META = useMemo(() => {
    const out = {};
    for (const [k, v] of Object.entries(TYPE_META_CONFIG)) {
      out[k] = { ...v, label: tx(v.labelEn, v.labelAr) };
    }
    return out;
  }, [tx]);

  const divLabel = (d) =>
    d === 'PRE_UNIVERSITY' ? tx('Pre-University', 'ما قبل الجامعي') : d === 'UNIVERSITY' ? tx('University', 'الجامعي') : (DIVISION_LABELS[d] || d);

  // Division scoping
  const division = params.division || ROLE_TO_DIVISION[user?.role];
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [emailStatusFilter, setEmailStatusFilter] = useState('');
  const [selectedDivision, setSelectedDivision] = useState(division || '');

  // Detail Modal
  const [selectedNotif, setSelectedNotif] = useState(null);

  // Email Retry & Action Toast state
  const [retryingEmailId, setRetryingEmailId] = useState(null);
  const [actionToast, setActionToast] = useState(null);

  // Individual Student Messaging Modal state
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageTarget, setMessageTarget] = useState(null);
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [messageChannels, setMessageChannels] = useState({ inApp: true, email: true });
  const [messageSending, setMessageSending] = useState(false);
  const [messageError, setMessageError] = useState('');
  const [messageSuccess, setMessageSuccess] = useState('');

  // Email Config (Super Admin only)
  const [emailConfig, setEmailConfig] = useState(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [configForm, setConfigForm] = useState({
    senderName: '',
    senderEmail: '',
    globalEmailEnabled: true,
    enabledTypes: {},
  });

  // Broadcast Announcement Modal State
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastLoading, setBroadcastLoading] = useState(false);
  const [broadcastPreviewLoading, setBroadcastPreviewLoading] = useState(false);
  const [broadcastError, setBroadcastError] = useState('');
  const [broadcastSuccess, setBroadcastSuccess] = useState('');
  const [broadcastPreview, setBroadcastPreview] = useState(null);
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    targetType: 'ALL_ENROLLED',
    programId: '',
    cohortId: '',
  });

  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('template') === 'certificate' || searchParams.get('action') === 'broadcast') {
      setShowBroadcastModal(true);
      if (searchParams.get('template') === 'certificate') {
        setBroadcastForm((prev) => ({
          ...prev,
          title: tx('Your Training Certificate Is Ready', 'شهادتك التدريبية جاهزة'),
          message: tx(
            'Congratulations! Your official Egyptian Space Agency training certificate has been generated and is ready for collection and digital verification.',
            'تهانينا! تم إصدار شهادتك التدريبية الرسمية من أكاديمية وكالة الفضاء المصرية وهي جاهزة للتحميل والتحقق الرقمي.'
          ),
          targetType: 'ELIGIBLE_CERTIFICATES',
        }));
      }
    }
  }, [searchParams]);

  const loadNotifications = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);
        setError(null);
        const queryParams = {
          page,
          limit: 15,
          search: search.trim() || undefined,
          type: typeFilter || undefined,
          read: readFilter !== '' ? readFilter : undefined,
          emailStatus: emailStatusFilter || undefined,
        };

        if (isSuperAdmin) {
          if (selectedDivision && selectedDivision !== 'all') {
            queryParams.division = selectedDivision;
          }
        } else if (division) {
          queryParams.division = division;
        }

        const data = await listAdminNotifications(queryParams);
        setNotifications(data.notifications || []);
        setPagination(data.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
      } catch (err) {
        setError(err.message || tx('Failed to load notifications oversight log', 'تعذر تحميل سجل متابعة الإشعارات'));
      } finally {
        setLoading(false);
      }
    },
    [search, typeFilter, readFilter, emailStatusFilter, selectedDivision, division, isSuperAdmin, tx]
  );

  const loadConfig = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const cfg = await getEmailConfig();
      setEmailConfig(cfg);
      setConfigForm({
        senderName: cfg.senderName || '',
        senderEmail: cfg.senderEmail || '',
        globalEmailEnabled: cfg.globalEmailEnabled ?? true,
        enabledTypes: { ...(cfg.enabledTypes || {}) },
      });
    } catch (err) {
      console.error('Failed to load email config:', err);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadNotifications(1);
    loadConfig();
  }, [loadNotifications, loadConfig]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      setConfigSaving(true);
      const updated = await updateEmailConfig(configForm);
      setEmailConfig(updated);
      setShowConfigModal(false);
    } catch (err) {
      alert(tx(`Failed to save config: ${err.message}`, `تعذر حفظ الإعدادات: ${err.message}`));
    } finally {
      setConfigSaving(false);
    }
  };

  const handlePreviewRecipients = async () => {
    try {
      setBroadcastPreviewLoading(true);
      setBroadcastError('');
      const params = {
        targetType: broadcastForm.targetType,
        cohortId: broadcastForm.cohortId || undefined,
        programId: broadcastForm.programId || undefined,
        division: selectedDivision || division,
      };
      const res = await previewBroadcastRecipients(params);
      setBroadcastPreview(res);
    } catch (err) {
      setBroadcastError(err.response?.data?.message || err.message || tx('Failed to preview recipients.', 'تعذر معاينة المستلمين.'));
    } finally {
      setBroadcastPreviewLoading(false);
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    try {
      setBroadcastLoading(true);
      setBroadcastError('');
      const payload = {
        title: broadcastForm.title,
        message: broadcastForm.message,
        targetType: broadcastForm.targetType,
        cohortId: broadcastForm.cohortId || undefined,
        programId: broadcastForm.programId || undefined,
        division: selectedDivision || division,
      };
      const res = await broadcastAnnouncement(payload);
      setBroadcastSuccess(res.message || tx(`Announcement sent to ${res.sentCount} students.`, `تم إرسال الإعلان إلى ${res.sentCount} طالب.`));
      setTimeout(() => {
        setShowBroadcastModal(false);
        setBroadcastSuccess('');
        setBroadcastPreview(null);
        setBroadcastForm({
          title: '',
          message: '',
          targetType: 'ALL_ENROLLED',
          programId: '',
          cohortId: '',
        });
        loadNotifications(1);
      }, 1200);
    } catch (err) {
      setBroadcastError(err.response?.data?.message || err.message || tx('Failed to deliver broadcast announcement.', 'تعذر إرسال الإعلان العام.'));
    } finally {
      setBroadcastLoading(false);
    }
  };

  const handleRetryEmail = async (notifItem) => {
    try {
      setRetryingEmailId(notifItem._id);
      setActionToast(null);
      const res = await retryNotificationEmail(notifItem._id);
      setActionToast({
        type: res.success ? 'success' : 'warning',
        message: res.message || tx('Email re-dispatch executed.', 'تمت إعادة محاولة إرسال البريد الإلكتروني.'),
      });
      if (res.notification) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === notifItem._id ? { ...n, ...res.notification } : n))
        );
        if (selectedNotif && selectedNotif._id === notifItem._id) {
          setSelectedNotif({ ...selectedNotif, ...res.notification });
        }
      }
    } catch (err) {
      setActionToast({
        type: 'danger',
        message: err.response?.data?.message || err.message || tx('Failed to retry email dispatch.', 'تعذر إعادة إرسال البريد الإلكتروني.'),
      });
    } finally {
      setRetryingEmailId(null);
    }
  };

  const handleOpenStudentMessage = (recipient) => {
    setMessageTarget(recipient);
    setMessageSubject('');
    setMessageBody('');
    setMessageChannels({ inApp: true, email: Boolean(recipient?.email) });
    setMessageError('');
    setMessageSuccess('');
    setShowMessageModal(true);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageTarget || !messageTarget._id) return;
    try {
      setMessageSending(true);
      setMessageError('');
      setMessageSuccess('');

      const res = await sendStudentMessage({
        studentId: messageTarget._id,
        title: messageSubject.trim(),
        message: messageBody.trim(),
        channels: messageChannels,
      });

      setMessageSuccess(res.message || tx('Message delivered successfully.', 'تم تسليم الرسالة بنجاح.'));
      setTimeout(() => {
        setShowMessageModal(false);
        setMessageSuccess('');
        loadNotifications(1);
      }, 1200);
    } catch (err) {
      setMessageError(err.response?.data?.message || err.message || tx('Failed to send message.', 'تعذر إرسال الرسالة.'));
    } finally {
      setMessageSending(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setTypeFilter('');
    setReadFilter('');
    setEmailStatusFilter('');
    if (isSuperAdmin) setSelectedDivision('');
  };

  const hasActiveFilters = Boolean(
    search.trim() || typeFilter || readFilter !== '' || emailStatusFilter || (isSuperAdmin && selectedDivision)
  );

  // Directly display server-side filtered and paginated records
  const displayedNotifications = notifications;

  // KPI calculations based on current dataset & pagination total
  const stats = useMemo(() => {
    const unreadCount = notifications.filter((n) => !n.read).length;
    const sentCount = notifications.filter((n) => n.emailSent).length;
    const failCount = notifications.filter((n) => n.emailError || (!n.emailSent && n.emailError !== null)).length;
    return {
      total: pagination.total,
      unread: unreadCount,
      sent: sentCount,
      failed: failCount,
    };
  }, [notifications, pagination.total]);

  // Columns definition for DataTable with key and label
  const columns = [
    {
      key: 'recipient',
      label: tx('Recipient', 'المستلم'),
      render: (item) => {
        const cleanName = sanitizeRecipientName(item.recipient?.fullName, tx('Enrolled Student', 'طالب مسجل'));
        const isVerified =
          item.recipient?.fullName?.includes('(Verified)') ||
          item.recipient?.studentProfile?.isVerified;
        return (
          <div>
            <div className={styles.recipientName}>{cleanName}</div>
            <div className={styles.recipientMetaRow}>
              <span className={styles.recipientEmail}>
                {item.recipient?.email || tx('Confidential Student', 'حساب طالب سري')}
              </span>
              {isVerified && <span className={styles.verifiedBadge}>{tx('Verified', 'موثّق')}</span>}
              {item.recipient?.role && (
                <span className={styles.roleTag}>
                  {item.recipient.role.replace(/_/g, ' ')}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'type',
      label: tx('Event Type', 'نوع الحدث'),
      render: (item) => {
        const meta = TYPE_META[item.type] || {
          label: item.type?.replace(/_/g, ' ') || tx('Alert', 'تنبيه'),
          icon: 'fa-bell',
          badgeClass: 'bg-secondary-subtle text-secondary border border-secondary-subtle',
        };
        return (
          <span className={`badge px-2 py-1 text-xs d-inline-flex align-items-center gap-1 ${meta.badgeClass}`}>
            <i className={`fa-solid ${meta.icon}`} aria-hidden="true" />
            {meta.label}
          </span>
        );
      },
    },
    {
      key: 'title',
      label: tx('Notification Message', 'نص الإشعار'),
      render: (item) => (
        <div style={{ maxWidth: '300px' }}>
          <div className={styles.notifTitle} title={item.title}>
            {item.title}
          </div>
          <div className={styles.notifMessage} title={item.message}>
            {item.message}
          </div>
        </div>
      ),
    },
    {
      key: 'division',
      label: tx('Division', 'القطاع'),
      render: (item) => (
        <span className={styles.badgeDivision}>
          {item.division
            ? item.division === 'PRE_UNIVERSITY'
              ? tx('Pre-University', 'ما قبل الجامعي')
              : tx('University', 'الجامعي')
            : tx('Cross-Division', 'عبر القطاعات')}
        </span>
      ),
    },
    {
      key: 'inApp',
      label: tx('In-App Status', 'حالة القراءة'),
      render: (item) =>
        item.read ? (
          <span
            className={styles.badgeInAppRead}
            title={item.readAt ? tx(`Read on ${fmtDateTime(item.readAt)}`, `تمت القراءة في ${fmtDateTime(item.readAt)}`) : tx('Marked as read', 'تم التحديد كمقروء')}
          >
            <i className="fa-solid fa-check" aria-hidden="true" />
            {tx('Read', 'مقروء')}
          </span>
        ) : (
          <span className={styles.badgeInAppUnread}>
            <i className="fa-regular fa-envelope" aria-hidden="true" />
            {tx('Unread', 'غير مقروء')}
          </span>
        ),
    },
    {
      key: 'email',
      label: tx('Email Dispatch', 'إرسال البريد'),
      render: (item) => {
        if (item.emailSent) {
          return (
            <span
              className={styles.badgeEmailSent}
              title={tx('Official email successfully dispatched via Nodemailer SMTP', 'تم إرسال البريد الرسمي بنجاح عبر SMTP')}
            >
              <i className="fa-solid fa-paper-plane" aria-hidden="true" />
              {tx('Sent', 'تم الإرسال')}
            </span>
          );
        }
        if (item.emailError) {
          return (
            <span
              className={styles.badgeEmailFailed}
              title={tx(`Delivery Failure: ${item.emailError}`, `فشل الإرسال: ${item.emailError}`)}
            >
              <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
              {tx('Failed', 'فشل')}
            </span>
          );
        }
        return <span className={styles.badgeEmailNone}>{tx('In-App Only', 'داخل المنصة فقط')}</span>;
      },
    },
    {
      key: 'date',
      label: tx('Timestamp', 'التاريخ'),
      render: (item) => (
        <span className={styles.dateCell}>
          {fmtDate(item.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: tx('Actions', 'الإجراءات'),
      render: (item) => (
        <div className="d-flex align-items-center gap-1 flex-wrap">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm py-0 px-2"
            onClick={() => setSelectedNotif(item)}
            id={`btn-view-notification-${item._id}`}
            title={tx('Inspect full notification record', 'فحص سجل الإشعار كاملاً')}
          >
            <i className="fa-solid fa-eye me-1" aria-hidden="true" /> {tx('Details', 'التفاصيل')}
          </button>
          {!item.emailSent && item.recipient?.email && (
            <button
              type="button"
              className="btn btn-outline-warning btn-sm py-0 px-2"
              disabled={retryingEmailId === item._id}
              onClick={() => handleRetryEmail(item)}
              id={`btn-resend-email-${item._id}`}
              title={tx('Retry sending notification email', 'إعادة إرسال إشعار البريد')}
            >
              {retryingEmailId === item._id ? (
                <i className="fa-solid fa-spinner fa-spin me-1" aria-hidden="true" />
              ) : (
                <i className="fa-solid fa-rotate-right me-1" aria-hidden="true" />
              )}
              {tx('Resend', 'إعادة إرسال')}
            </button>
          )}
          {item.recipient && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm py-0 px-2"
              onClick={() => handleOpenStudentMessage(item.recipient)}
              id={`btn-message-student-${item._id}`}
              title={tx('Send direct message to this student', 'إرسال رسالة مباشرة لهذا الطالب')}
            >
              <i className="fa-solid fa-paper-plane me-1" aria-hidden="true" /> {tx('Message', 'مراسلة')}
            </button>
          )}
          {item.data?.certificateId && (
            <Link
              to={
                item.division === 'UNIVERSITY'
                  ? `/admin/university/certificates?search=${item.data.certificateId}`
                  : item.division === 'PRE_UNIVERSITY'
                  ? `/admin/pre-university/certificates?search=${item.data.certificateId}`
                  : `/admin/certificates?search=${item.data.certificateId}`
              }
              className="btn btn-outline-info btn-sm py-0 px-2"
              title={tx('View Certificate in Registry', 'عرض الشهادة في السجل')}
            >
              <i className="fa-solid fa-certificate me-1" aria-hidden="true" /> {tx('Certificate', 'الشهادة')}
            </Link>
          )}
        </div>
      ),
    },
  ];

  const pageDivisionTitle = division ? divLabel(division) : tx('Platform', 'المنصة');

  return (
    <div className={styles.container}>
      {/* 1. Header */}
      <PageHeader
        title={tx(`${pageDivisionTitle} Notification Oversight Log`, `سجل متابعة الإشعارات — ${pageDivisionTitle}`)}
        subtitle={tx('Auditable record of student alerts, official email deliveries, and administrative announcements across training cohorts.', 'سجل تدقيق لتنبيهات الطلاب ورسائل البريد الرسمي والإعلانات الإدارية عبر المجموعات التدريبية.')}
        division={division}
        actions={
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
              onClick={() => setShowBroadcastModal(true)}
              id="btn-broadcast-announcement"
            >
              <i className="fa-solid fa-bullhorn" aria-hidden="true" />
              <span>{tx('Broadcast Announcement', 'إرسال إعلان عام')}</span>
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                id="admin-email-config-btn"
                className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                onClick={() => setShowConfigModal(true)}
              >
                <i className="fa-solid fa-gear" aria-hidden="true" />
                <span>{tx('Email Configuration', 'إعدادات البريد الإلكتروني')}</span>
              </button>
            )}
          </div>
        }
      />

      {/* 2. KPI Summary Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Total Notifications', 'إجمالي الإشعارات')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconNavy}`}>
              <i className="fa-solid fa-bell" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.kpiValueRow}>
            <span className={styles.kpiValue}>{fmtNumber(stats.total)}</span>
          </div>
          <div className={styles.kpiSubtext}>{tx('Auditable records in current scope', 'سجلات قابلة للتدقيق في النطاق الحالي')}</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('In-App Unread', 'غير مقروءة بالتطبيق')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconBlue}`}>
              <i className="fa-solid fa-envelope-open-text" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.kpiValueRow}>
            <span className={styles.kpiValue}>{fmtNumber(stats.unread)}</span>
          </div>
          <div className={styles.kpiSubtext}>{tx('Pending student review on active page', 'بانتظار مراجعة الطالب في الصفحة الحالية')}</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Emails Dispatched', 'رسائل البريد المرسلة')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconGreen}`}>
              <i className="fa-solid fa-paper-plane" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.kpiValueRow}>
            <span className={styles.kpiValue}>{fmtNumber(stats.sent)}</span>
          </div>
          <div className={styles.kpiSubtext}>{tx('Confirmed SMTP transactional dispatches', 'عمليات إرسال بريد SMTP مؤكدة')}</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>{tx('Delivery Failures', 'إخفاقات التسليم')}</span>
            <div className={`${styles.kpiIconWrap} ${styles.iconRose}`}>
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.kpiValueRow}>
            <span className={styles.kpiValue}>{fmtNumber(stats.failed)}</span>
          </div>
          <div className={styles.kpiSubtext}>{tx('Dispatches requiring administrative retry', 'إشعارات تتطلب إعادة محاولة إدارية')}</div>
        </div>
      </div>

      {/* 3. Super Admin Email Configuration Summary Banner */}
      {isSuperAdmin && emailConfig && (
        <div className={styles.configBanner}>
          <div className={styles.configBannerLeft}>
            <div className={styles.configIconWrap}>
              <i className="fa-solid fa-server" aria-hidden="true" />
            </div>
            <div>
              <div className={styles.configTitle}>
                {tx(`Official Transactional Email Service: ${emailConfig.senderName} (${emailConfig.senderEmail})`, `خدمة البريد الرسمي: ${emailConfig.senderName} (${emailConfig.senderEmail})`)}
              </div>
              <div className={styles.configSubtitle}>
                {tx('Transport: Nodemailer SMTP | Status:', 'بروتوكول الإرسال: Nodemailer SMTP | الحالة:')}{' '}
                {emailConfig.globalEmailEnabled ? (
                  <span className="text-success fw-bold">{tx('Active & Enabled', 'نشط ومفعّل')}</span>
                ) : (
                  <span className="text-danger fw-bold">{tx('Suspended (Disabled)', 'موقوف (معطّل)')}</span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() => setShowConfigModal(true)}
          >
            <i className="fa-solid fa-sliders me-1" aria-hidden="true" />
            {tx('Manage Settings', 'إدارة الإعدادات')}
          </button>
        </div>
      )}

      {/* Action Toast Alert Banner */}
      {actionToast && (
        <div
          className={`alert alert-${actionToast.type} alert-dismissible fade show d-flex align-items-center justify-content-between p-2 mb-3 small`}
          role="alert"
        >
          <div className="d-flex align-items-center gap-2">
            <i
              className={`fa-solid ${
                actionToast.type === 'success'
                  ? 'fa-circle-check text-success'
                  : actionToast.type === 'danger'
                  ? 'fa-circle-exclamation text-danger'
                  : 'fa-triangle-exclamation text-warning'
              }`}
            />
            <span>{actionToast.message}</span>
          </div>
          <button
            type="button"
            className="btn-close p-2"
            aria-label={tx('Close', 'إغلاق')}
            onClick={() => setActionToast(null)}
          />
        </div>
      )}

      {/* 4. Table Card & Filter Toolbar */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeaderRow}>
          <div className={styles.tableTitleWrap}>
            <h2 className={styles.tableTitle}>{tx('Notification Records', 'سجلات الإشعارات')}</h2>
            <span className={styles.tableCountBadge}>
              {tx(`${pagination.total} ${pagination.total === 1 ? 'Record' : 'Records'}`, `${pagination.total} سجل`)}
            </span>
          </div>
        </div>

        {/* Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.searchBox}>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder={tx('Search title, message, or recipient...', 'ابحث بالعنوان أو الرسالة أو المستلم...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="input-search-notifications"
            />
          </div>

          <div className={styles.filters}>
            {isSuperAdmin && (
              <select
                className={styles.selectInput}
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                id="select-notif-division"
                aria-label={tx('Filter by division', 'تصفية حسب القطاع')}
              >
                <option value="">{tx('All Divisions', 'جميع القطاعات')}</option>
                <option value="PRE_UNIVERSITY">{tx('Pre-University', 'ما قبل الجامعي')}</option>
                <option value="UNIVERSITY">{tx('University', 'الجامعي')}</option>
              </select>
            )}

            <select
              className={styles.selectInput}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              id="select-notif-type"
              aria-label={tx('Filter by event type', 'تصفية حسب نوع الحدث')}
            >
              <option value="">{tx('All Event Types', 'جميع أنواع الأحداث')}</option>
              {Object.entries(TYPE_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>

            <select
              className={styles.selectInput}
              value={readFilter}
              onChange={(e) => setReadFilter(e.target.value)}
              id="select-notif-read"
              aria-label={tx('Filter by in-app read state', 'تصفية حسب حالة القراءة')}
            >
              <option value="">{tx('All Read States', 'جميع حالات القراءة')}</option>
              <option value="false">{tx('Unread Only', 'غير المقروءة فقط')}</option>
              <option value="true">{tx('Read Only', 'المقروءة فقط')}</option>
            </select>

            <select
              className={styles.selectInput}
              value={emailStatusFilter}
              onChange={(e) => setEmailStatusFilter(e.target.value)}
              id="select-notif-email-status"
              aria-label={tx('Filter by email delivery', 'تصفية حسب إرسال البريد')}
            >
              <option value="">{tx('All Email Statuses', 'جميع حالات البريد')}</option>
              <option value="SENT">{tx('Email Sent', 'تم إرسال البريد')}</option>
              <option value="FAILED">{tx('Email Failed', 'فشل الإرسال')}</option>
              <option value="NONE">{tx('In-App Only', 'داخل التطبيق فقط')}</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className={styles.clearFilterBtn}
                onClick={handleResetFilters}
                id="btn-clear-notification-filters"
                title={tx('Reset all search and filter criteria', 'إعادة ضبط جميع الفلاتر والبحث')}
              >
                <i className="fa-solid fa-filter-circle-xmark" aria-hidden="true" />
                <span>{tx('Reset Filters', 'إعادة الضبط')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Table & States */}
        {loading ? (
          <LoadingState message={tx('Loading notification oversight log...', 'جارٍ تحميل سجل متابعة الإشعارات...')} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => loadNotifications(pagination.page)} />
        ) : displayedNotifications.length === 0 ? (
          <EmptyState
            title={tx('No Notification Records Found', 'لم يتم العثور على سجلات إشعارات')}
            message={
              hasActiveFilters
                ? tx('No notifications match the active filter criteria. Click Reset Filters to view all records.', 'لا توجد إشعارات مطابقة لمعايير التصفية الحالية.')
                : tx('No notification records exist for this division scope.', 'لا توجد سجلات إشعارات في نطاق هذا القطاع.')
            }
            icon="fa-regular fa-bell-slash"
          />
        ) : (
          <DataTable
            columns={columns}
            rows={displayedNotifications}
            pagination={{
              page: pagination.page,
              totalPages: pagination.totalPages,
              total: pagination.total,
              onPageChange: (p) => loadNotifications(p),
            }}
            emptyTitle={tx('No notification records found', 'لم يتم العثور على سجلات إشعارات')}
            id="table-admin-notifications"
          />
        )}
      </div>

      {/* 5. Detail Inspection Modal */}
      {selectedNotif && (
        <Modal
          title={tx('Notification Audit Record', 'سجل تدقيق الإشعار')}
          isOpen={Boolean(selectedNotif)}
          onClose={() => setSelectedNotif(null)}
          size="md"
        >
          <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
            <div>
              <div className="fw-bold text-dark fs-6">
                {sanitizeRecipientName(selectedNotif.recipient?.fullName, tx('Enrolled Student', 'طالب مسجل'))}
              </div>
              <div className="text-muted small">
                {selectedNotif.recipient?.email || tx('Confidential Student Account', 'حساب طالب سري')}
              </div>
            </div>
            <div className="text-end">
              <span className="badge bg-secondary-subtle text-secondary me-1">
                {selectedNotif.recipient?.role?.replace(/_/g, ' ') || 'USER'}
              </span>
              <span className="badge bg-light text-dark border">
                {selectedNotif.division
                  ? divLabel(selectedNotif.division)
                  : tx('Cross-Division', 'عبر القطاعات')}
              </span>
            </div>
          </div>

          <div className="p-3 bg-light rounded border mb-3 small">
            <div className="row g-2">
              <div className="col-sm-6">
                <span className="text-secondary fw-semibold">{tx('Event Type:', 'نوع الحدث:')}</span>
                <div className="fw-medium text-dark">
                  {TYPE_META[selectedNotif.type]?.label || selectedNotif.type}
                </div>
              </div>
              <div className="col-sm-6">
                <span className="text-secondary fw-semibold">{tx('Creation Date:', 'تاريخ الإنشاء:')}</span>
                <div className="fw-medium text-dark">
                  {fmtDateTime(selectedNotif.createdAt)}
                </div>
              </div>
              <div className="col-sm-6">
                <span className="text-secondary fw-semibold">{tx('In-App Read State:', 'حالة القراءة:')}</span>
                <div>
                  {selectedNotif.read ? (
                    <span className="text-success fw-medium">
                      {tx('Read', 'مقروء')} {selectedNotif.readAt ? `(${fmtDateTime(selectedNotif.readAt)})` : ''}
                    </span>
                  ) : (
                    <span className="text-primary fw-medium">{tx('Unread by student', 'لم يقرأه الطالب بعد')}</span>
                  )}
                </div>
              </div>
              <div className="col-sm-6">
                <span className="text-secondary fw-semibold">{tx('Email Dispatch:', 'إرسال البريد:')}</span>
                <div>
                  {selectedNotif.emailSent ? (
                    <span className="text-success fw-medium">
                      <i className="fa-solid fa-circle-check me-1" />
                      {tx('Dispatched Successfully', 'تم الإرسال بنجاح')}
                    </span>
                  ) : selectedNotif.emailError ? (
                    <span className="text-danger fw-medium">
                      <i className="fa-solid fa-triangle-exclamation me-1" />
                      {tx('Dispatch Failed', 'فشل الإرسال')}
                    </span>
                  ) : (
                    <span className="text-muted">{tx('In-App Only (No Email Sent)', 'داخل التطبيق فقط')}</span>
                  )}
                </div>
              </div>
            </div>

            {selectedNotif.emailError && (
              <div className="mt-2 pt-2 border-top">
                <span className="text-danger fw-semibold">{tx('Email Error Diagnostic:', 'تفاصيل خطأ البريد:')}</span>
                <div className="p-2 bg-danger bg-opacity-10 border border-danger border-opacity-25 rounded text-danger small mt-1 font-monospace">
                  {selectedNotif.emailError}
                </div>
              </div>
            )}
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold text-dark small">{tx('Notification Subject & Title', 'عنوان الإشعار وموضوعه')}</label>
            <div className="p-2 bg-white border rounded text-dark small fw-medium">
              {selectedNotif.title}
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold text-dark small">{tx('Message Body', 'نص الرسالة')}</label>
            <div
              className="p-3 bg-white border rounded small text-dark"
              style={{ minHeight: '80px', lineHeight: 1.55 }}
            >
              {selectedNotif.message}
            </div>
          </div>

          {selectedNotif.relatedResource && (
            <div className="mb-3">
              <label className="form-label fw-bold text-dark small">{tx('Linked Academy Resource', 'المورد المرتبط بالأكاديمية')}</label>
              <div className="p-2 bg-light border rounded small text-dark d-flex align-items-center gap-2">
                <i className="fa-solid fa-link text-secondary" />
                <span>
                  <strong>{tx('Type:', 'النوع:')}</strong> {selectedNotif.relatedResource.resourceType} |{' '}
                  <strong>ID:</strong>{' '}
                  <span className="font-monospace">{selectedNotif.relatedResource.resourceId}</span>
                </span>
              </div>
            </div>
          )}

          <div className="d-flex justify-content-between align-items-center pt-3 border-top mt-3">
            <div className="d-flex gap-2">
              {!selectedNotif.emailSent && selectedNotif.recipient?.email && (
                <button
                  type="button"
                  className="btn btn-outline-warning btn-sm"
                  disabled={retryingEmailId === selectedNotif._id}
                  onClick={() => handleRetryEmail(selectedNotif)}
                >
                  {retryingEmailId === selectedNotif._id ? (
                    <i className="fa-solid fa-spinner fa-spin me-1" />
                  ) : (
                    <i className="fa-solid fa-rotate-right me-1" />
                  )}
                  {tx('Resend Email', 'إعادة إرسال البريد')}
                </button>
              )}
              {selectedNotif.recipient && (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => {
                    const recipient = selectedNotif.recipient;
                    setSelectedNotif(null);
                    handleOpenStudentMessage(recipient);
                  }}
                >
                  <i className="fa-solid fa-paper-plane me-1" /> {tx('Message Student', 'مراسلة الطالب')}
                </button>
              )}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedNotif(null)}
            >
              {tx('Close', 'إغلاق')}
            </button>
          </div>
        </Modal>
      )}

      {/* 6. Email Configuration Modal (Super Admin only) */}
      {isSuperAdmin && (
        <Modal
          title={tx('Official Email Service Configuration', 'إعدادات خدمة البريد الإلكتروني الرسمي')}
          isOpen={showConfigModal}
          onClose={() => setShowConfigModal(false)}
          size="md"
        >
          <form onSubmit={handleSaveConfig}>
            <div className="mb-3">
              <label className="form-label text-dark fw-bold small">{tx('Official Sender Name', 'اسم المرسل الرسمي')}</label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={configForm.senderName}
                onChange={(e) => setConfigForm({ ...configForm, senderName: e.target.value })}
                required
              />
            </div>

            <div className="mb-3">
              <label className="form-label text-dark fw-bold small">{tx('Official Sender Email', 'البريد الرسمي للمرسل')}</label>
              <input
                type="email"
                className="form-control form-control-sm"
                value={configForm.senderEmail}
                onChange={(e) => setConfigForm({ ...configForm, senderEmail: e.target.value })}
                required
              />
            </div>

            <div className="mb-3 form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                id="globalEmailSwitch"
                checked={configForm.globalEmailEnabled}
                onChange={(e) =>
                  setConfigForm({ ...configForm, globalEmailEnabled: e.target.checked })
                }
              />
              <label className="form-check-label text-dark fw-semibold small" htmlFor="globalEmailSwitch">
                {tx('Global Transactional Email Dispatch Enabled', 'تفعيل إرسال البريد الإلكتروني على مستوى المنصة')}
              </label>
            </div>

            <div className="border-top pt-3 mb-3">
              <label className="form-label text-dark fw-bold small mb-2">
                {tx('Category Delivery Toggles', 'تفعيل الإرسال حسب الفئة')}
              </label>
              <div className="row g-2">
                {Object.entries(TYPE_META).map(([typeKey, typeMeta]) => (
                  <div key={typeKey} className="col-12 col-sm-6">
                    <div className="form-check form-switch small">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`switch-${typeKey}`}
                        checked={configForm.enabledTypes[typeKey] ?? true}
                        onChange={(e) =>
                          setConfigForm({
                            ...configForm,
                            enabledTypes: {
                              ...configForm.enabledTypes,
                              [typeKey]: e.target.checked,
                            },
                          })
                        }
                      />
                      <label className="form-check-label text-dark" htmlFor={`switch-${typeKey}`}>
                        {typeMeta.label}
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 border-top pt-3">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setShowConfigModal(false)}
                disabled={configSaving}
              >
                {tx('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={configSaving}
              >
                {configSaving ? tx('Saving...', 'جارٍ الحفظ...') : tx('Save Configuration', 'حفظ الإعدادات')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 7. Broadcast Announcement Modal */}
      <Modal
        title={tx('Broadcast Academy Announcement', 'إرسال إعلان عام بالأكاديمية')}
        isOpen={showBroadcastModal}
        onClose={() => {
          setShowBroadcastModal(false);
          setBroadcastError('');
          setBroadcastSuccess('');
        }}
        size="md"
      >
        <form onSubmit={handleSendBroadcast}>
          {broadcastError && <div className="alert alert-danger py-2 small">{broadcastError}</div>}
          {broadcastSuccess && <div className="alert alert-success py-2 small">{broadcastSuccess}</div>}

          <div className="mb-3">
            <label className="form-label text-dark fw-bold small">{tx('Target Audience', 'الجمهور المستهدف')}</label>
            <select
              className="form-select form-select-sm"
              value={broadcastForm.targetType}
              onChange={(e) => {
                setBroadcastForm({ ...broadcastForm, targetType: e.target.value });
                setBroadcastPreview(null);
              }}
            >
              <option value="ALL_ENROLLED">{tx('All Enrolled Candidates in Scope', 'جميع الطلاب المسجلين في النطاق')}</option>
              <option value="ELIGIBLE_CERTIFICATES">{tx('Candidates with Passing Evaluations', 'الطلاب المجتازون للتقييمات')}</option>
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label text-dark fw-bold small">{tx('Announcement Title', 'عنوان الإعلان')}</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder={tx('e.g. Schedule Update or Lab Safety Guidelines', 'مثال: تحديث المواعيد أو تعليمات سلامة المعامل')}
              value={broadcastForm.title}
              onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label text-dark fw-bold small">{tx('Announcement Message', 'نص الإعلان')}</label>
            <textarea
              className="form-control form-control-sm"
              rows={4}
              placeholder={tx('Provide clear institutional instructions...', 'اكتب تعليمات أو تفاصيل واضحة...')}
              value={broadcastForm.message}
              onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
              required
            />
          </div>

          {/* Recipient preview check */}
          <div className="mb-3 p-2 bg-light border rounded small d-flex justify-content-between align-items-center">
            <div>
              <span className="text-secondary fw-semibold">{tx('Targeted Students:', 'الطلاب المستهدفون:')} </span>
              {broadcastPreviewLoading ? (
                <span className="text-muted">{tx('Calculating...', 'جارٍ الحساب...')}</span>
              ) : broadcastPreview ? (
                <span className="text-primary fw-bold">{tx(`${broadcastPreview.count} Students`, `${broadcastPreview.count} طالب`)}</span>
              ) : (
                <span className="text-muted">{tx('Click to preview count', 'انقر لمعاينة العدد')}</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm py-0 px-2"
              onClick={handlePreviewRecipients}
              disabled={broadcastPreviewLoading}
            >
              {tx('Preview Audience', 'معاينة المستلمين')}
            </button>
          </div>

          <div className="d-flex justify-content-end gap-2 border-top pt-3">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowBroadcastModal(false)}
              disabled={broadcastLoading}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={broadcastLoading}
            >
              {broadcastLoading ? tx('Delivering...', 'جارٍ الإرسال...') : tx('Send Broadcast', 'إرسال الإعلان')}
            </button>
          </div>
        </form>
      </Modal>

      {/* 8. Individual Student Messaging Modal */}
      <Modal
        title={tx('Send Individual Student Message', 'إرسال رسالة لطالب محدد')}
        isOpen={showMessageModal}
        onClose={() => {
          setShowMessageModal(false);
          setMessageError('');
          setMessageSuccess('');
        }}
        size="md"
      >
        <form onSubmit={handleSendMessage}>
          {messageError && <div className="alert alert-danger py-2 small">{messageError}</div>}
          {messageSuccess && <div className="alert alert-success py-2 small">{messageSuccess}</div>}

          {messageTarget && (
            <div className="p-3 mb-3 bg-light border rounded small">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span className="fw-bold text-dark">
                  {sanitizeRecipientName(messageTarget.fullName, tx('Enrolled Student', 'طالب مسجل'))}
                </span>
                <span className="badge bg-secondary-subtle text-secondary border">
                  {messageTarget.role ? messageTarget.role.replace(/_/g, ' ') : 'STUDENT'}
                </span>
              </div>
              <div className="text-muted d-flex align-items-center gap-2">
                <i className="fa-regular fa-envelope" />
                <span>{messageTarget.email || tx('No email registered', 'لا يوجد بريد مسجل')}</span>
              </div>
            </div>
          )}

          <div className="mb-3">
            <label className="form-label text-dark fw-bold small">{tx('Delivery Channels', 'قنوات التسليم')}</label>
            <div className="d-flex gap-3">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="channel-inapp"
                  checked={messageChannels.inApp}
                  onChange={(e) =>
                    setMessageChannels((prev) => ({ ...prev, inApp: e.target.checked }))
                  }
                />
                <label className="form-check-label small" htmlFor="channel-inapp">
                  {tx('In-App Notification', 'إشعار داخل التطبيق')}
                </label>
              </div>
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="channel-email"
                  checked={messageChannels.email}
                  disabled={!messageTarget?.email}
                  onChange={(e) =>
                    setMessageChannels((prev) => ({ ...prev, email: e.target.checked }))
                  }
                />
                <label className="form-check-label small" htmlFor="channel-email">
                  {tx('Official Email', 'البريد الرسمي')} {!messageTarget?.email && tx('(Unavailable)', '(غير متاح)')}
                </label>
              </div>
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label text-dark fw-bold small">{tx('Subject', 'الموضوع')}</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder={tx('e.g. Important Update Regarding Your Cohort Participation', 'مثال: تحديث مهم بخصوص مشاركتك في المجموعة')}
              value={messageSubject}
              onChange={(e) => setMessageSubject(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label text-dark fw-bold small">{tx('Message Body', 'نص الرسالة')}</label>
            <textarea
              className="form-control form-control-sm"
              rows={4}
              placeholder={tx('Type your official administrative message...', 'اكتب رسالتك الإدارية الرسمية...')}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              required
            />
          </div>

          <div className="d-flex justify-content-end gap-2 border-top pt-3">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowMessageModal(false)}
              disabled={messageSending}
            >
              {tx('Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={messageSending || (!messageChannels.inApp && !messageChannels.email)}
            >
              {messageSending ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin me-1" /> {tx('Sending...', 'جارٍ الإرسال...')}
                </>
              ) : (
                <>
                  <i className="fa-solid fa-paper-plane me-1" /> {tx('Send Message', 'إرسال الرسالة')}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
