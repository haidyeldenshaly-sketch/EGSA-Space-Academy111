import React, { useState, useEffect, useCallback } from 'react';
import websiteContentService from '../../services/api/websiteContentService';
import PageHeader from '../../components/common/PageHeader';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import ConfirmModal from '../../components/common/ConfirmModal';
import Modal from '../../components/common/Modal';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './WebsiteContentPage.module.css';

const TABS = [
  { id: 'hero', labelEn: 'Hero Section', labelAr: 'القسم الرئيسي', icon: 'fa-meteor' },
  { id: 'about', labelEn: 'About EGSA', labelAr: 'عن الوكالة', icon: 'fa-landmark' },
  { id: 'programs', labelEn: 'Programs & Courses', labelAr: 'البرامج والمساقات', icon: 'fa-graduation-cap' },
  { id: 'stats', labelEn: 'Statistics', labelAr: 'الإحصائيات', icon: 'fa-chart-column' },
  { id: 'news', labelEn: 'News & Announcements', labelAr: 'الأخبار والإعلانات', icon: 'fa-bullhorn' },
  { id: 'partners', labelEn: 'Partners & Collaborators', labelAr: 'الشركاء والمتعاونون', icon: 'fa-handshake' },
  { id: 'gallery', labelEn: 'Media & Gallery', labelAr: 'الوسائط والمعرض', icon: 'fa-photo-film' },
  { id: 'contact', labelEn: 'Contact & Footer', labelAr: 'التواصل والتذييل', icon: 'fa-address-book' },
  { id: 'preview', labelEn: 'Live Preview', labelAr: 'معاينة حية', icon: 'fa-eye' },
];

export default function WebsiteContentPage() {
  const { tx, fmtDate, fmtNumber } = useI18n();
  const [activeTab, setActiveTab] = useState('hero');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Core CMS state
  const [draft, setDraft] = useState(null);
  const [published, setPublished] = useState(null);
  const [liveStats, setLiveStats] = useState(null);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [publishedAt, setPublishedAt] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [availableCourses, setAvailableCourses] = useState([]);

  // Modals
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showRevertModal, setShowRevertModal] = useState(false);
  const [showCoursePickerModal, setShowCoursePickerModal] = useState(false);
  const [notification, setNotification] = useState(null);

  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cmsData, coursesData] = await Promise.all([
        websiteContentService.getContent(),
        websiteContentService.getAvailableCourses().catch(() => []),
      ]);

      setDraft(cmsData.draft);
      setPublished(cmsData.published);
      setLiveStats(cmsData.liveStats);
      setLastSavedAt(cmsData.lastSavedAt);
      setPublishedAt(cmsData.publishedAt);
      setAvailableCourses(coursesData || []);
      setHasUnsavedChanges(false);
    } catch (err) {
      setError(err.message || tx('Failed to load website content data', 'تعذر تحميل بيانات محتوى الموقع'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Generic draft updater
  const updateDraftField = (section, field, value) => {
    setDraft((prev) => {
      const updated = { ...prev };
      if (field.includes('.')) {
        const [subSec, subField] = field.split('.');
        updated[section] = {
          ...updated[section],
          [subSec]: {
            ...updated[section]?.[subSec],
            [subField]: value,
          },
        };
      } else {
        updated[section] = {
          ...updated[section],
          [field]: value,
        };
      }
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  // Save Draft to Backend
  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const res = await websiteContentService.updateDraft(draft);
      setDraft(res.draft);
      setLastSavedAt(res.lastSavedAt);
      setHasUnsavedChanges(false);
      showToast(tx('Draft changes saved successfully without affecting the live site.', 'تم حفظ تغييرات المسودة بنجاح دون التأثير على الموقع المباشر.'));
    } catch (err) {
      showToast(err.message || tx('Failed to save draft', 'تعذر حفظ المسودة'), 'danger');
    } finally {
      setSaving(false);
    }
  };

  // Publish Draft to Live Site
  const handlePublish = async () => {
    setPublishing(true);
    try {
      // First ensure latest draft is saved
      if (hasUnsavedChanges) {
        await websiteContentService.updateDraft(draft);
      }
      const res = await websiteContentService.publishContent({ section: 'all' });
      setPublished(res.published);
      setPublishedAt(res.publishedAt);
      setHasUnsavedChanges(false);
      setShowPublishModal(false);
      showToast(tx('Website content published successfully! Live homepage has been updated.', 'تم نشر محتوى الموقع بنجاح! تم تحديث الصفحة الرئيسية المباشرة.'));
    } catch (err) {
      showToast(err.message || tx('Failed to publish changes', 'تعذر نشر التغييرات'), 'danger');
    } finally {
      setPublishing(false);
    }
  };

  // Revert Draft
  const handleRevert = async () => {
    setReverting(true);
    try {
      const res = await websiteContentService.revertDraft();
      setDraft(res.draft);
      setHasUnsavedChanges(false);
      setShowRevertModal(false);
      showToast(tx('Draft has been reverted to match currently published live content.', 'تمت استعادة المسودة لتطابق المحتوى المنشور حالياً.'));
    } catch (err) {
      showToast(err.message || tx('Failed to revert draft', 'تعذر استعادة المسودة'), 'danger');
    } finally {
      setReverting(false);
    }
  };

  // Media upload handler
  const handleFileUpload = async (e, onComplete) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const res = await websiteContentService.uploadMedia(file);
      onComplete(res.url);
      setHasUnsavedChanges(true);
      showToast(tx('File uploaded successfully!', 'تم رفع الملف بنجاح!'));
    } catch (err) {
      showToast(err.message || tx('Upload failed', 'فشل رفع الملف'), 'danger');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <LoadingState message={tx('Loading Website Content Management System...', 'جاري تحميل نظام إدارة محتوى الموقع...')} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;
  if (!draft) return <ErrorState message={tx('Content configuration not initialized', 'لم يتم تهيئة إعدادات المحتوى')} onRetry={loadData} />;

  return (
    <div className={styles.container}>
      <PageHeader
        title={tx('Website Content Management', 'إدارة محتوى الموقع')}
        subtitle={tx('Manage public homepage sections, announcements, course highlights, and institutional media directly.', 'إدارة أقسام الصفحة الرئيسية العامة، الإعلانات، المساقات المميزة، والوسائط المؤسسية مباشرة.')}
      />

      {/* Global Notifications Toast */}
      {notification && (
        <div
          className={`alert alert-${notification.type} d-flex align-items-center justify-content-between mb-3 shadow-sm`}
          role="alert"
        >
          <div>
            <i
              className={`fa-solid ${
                notification.type === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-check'
              } me-2`}
            ></i>
            {notification.message}
          </div>
          <button
            type="button"
            className="btn-close"
            aria-label={tx('Close', 'إغلاق')}
            onClick={() => setNotification(null)}
          ></button>
        </div>
      )}

      {/* Action Bar & Publishing Status */}
      <div className={styles.actionBar}>
        <div className={styles.actionMeta}>
          {hasUnsavedChanges ? (
            <span className={`${styles.statusIndicator} ${styles.unsavedBadge}`}>
              <i className="fa-solid fa-pen-ruler"></i> {tx('Unsaved Draft Modifications', 'تعديلات مسودة غير محفوظة')}
            </span>
          ) : (
            <span className={styles.statusIndicator}>
              <i className="fa-solid fa-circle-check"></i> {tx('Draft In Sync', 'المسودة متزامنة')}
            </span>
          )}

          {lastSavedAt && (
            <span className={styles.metaText}>
              <i className="fa-regular fa-clock"></i> {tx('Draft saved:', 'حُفظت المسودة:')} {new Date(lastSavedAt).toLocaleTimeString()}
            </span>
          )}

          {publishedAt && (
            <span className={styles.metaText}>
              <i className="fa-solid fa-signal"></i> {tx('Published:', 'تاريخ النشر:')}{' '}
              {fmtDate(publishedAt)} {new Date(publishedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div className={styles.actionButtons}>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => window.open('/', '_blank')}
            title={tx('View public live homepage in a new tab', 'عرض الصفحة الرئيسية المباشرة في علامة تبويب جديدة')}
          >
            <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> {tx('Live Site', 'الموقع المباشر')}
          </button>

          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={() => setShowRevertModal(true)}
            disabled={saving || publishing}
            title={tx('Discard current draft modifications and reset to published live state', 'تجاهل تعديلات المسودة الحالية والرجوع إلى النسخة المنشورة')}
          >
            <i className="fa-solid fa-rotate-left me-1"></i> {tx('Discard Draft', 'تجاهل المسودة')}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSaveDraft}
            disabled={saving || publishing}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm me-1" role="status"></span> {tx('Saving...', 'جاري الحفظ...')}
              </>
            ) : (
              <>
                <i className="fa-solid fa-floppy-disk me-1"></i> {tx('Save Draft', 'حفظ المسودة')}
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowPublishModal(true)}
            disabled={saving || publishing}
          >
            {publishing ? (
              <>
                <span className="spinner-border spinner-border-sm me-1" role="status"></span> {tx('Publishing...', 'جاري النشر...')}
              </>
            ) : (
              <>
                <i className="fa-solid fa-upload me-1"></i> {tx('Publish to Live Site', 'نشر إلى الموقع المباشر')}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <nav className={styles.tabNav} aria-label={tx('CMS Navigation Tabs', 'تبويبات إدارة المحتوى')}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`${styles.tabButton} ${activeTab === tab.id ? styles.activeTab : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <i className={`fa-solid ${tab.icon}`}></i>
            {tx(tab.labelEn, tab.labelAr)}
          </button>
        ))}
      </nav>

      {/* TAB CONTENT: HERO */}
      {activeTab === 'hero' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-meteor text-primary"></i> {tx('Hero Section', 'القسم الرئيسي')}
              </h3>
              <p>{tx('Configure the primary headline, institution slogan, background media, and call-to-action buttons.', 'تهيئة العنوان الرئيسي وشعار المؤسسة ووسائط الخلفية وأزرار الإجراءات.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.hero?.isVisible !== false}
                onChange={(e) => updateDraftField('hero', 'isVisible', e.target.checked)}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Main Headline', 'العنوان الرئيسي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.headline || ''}
                onChange={(e) => updateDraftField('hero', 'headline', e.target.value)}
                placeholder={tx('e.g. Egyptian Space Agency', 'مثال: وكالة الفضاء المصرية')}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Headline Highlight Phrase', 'العبارة المميزة بالعنوان')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.headlineHighlight || ''}
                onChange={(e) => updateDraftField('hero', 'headlineHighlight', e.target.value)}
                placeholder={tx('e.g. Shaping Tomorrow’s Space', 'مثال: نصنع مستقبل الفضاء')}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Eyebrow Subtitle', 'العنوان الفرعي العلوي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.eyebrow || ''}
                onChange={(e) => updateDraftField('hero', 'eyebrow', e.target.value)}
                placeholder={tx('e.g. Explore • Learn • Build • The Future', 'مثال: استكشف • تعلّم • ابنِ • المستقبل')}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Slogan / Micro-badge', 'الشعار / الشارة المصغرة')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.slogan || ''}
                onChange={(e) => updateDraftField('hero', 'slogan', e.target.value)}
                placeholder={tx('e.g. Egypt in space for a brighter future', 'مثال: مصر في الفضاء لمستقبل أكثر إشراقاً')}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Hero Description', 'الوصف الرئيسي')}</label>
              <textarea
                className={styles.textareaControl}
                value={draft.hero?.description || ''}
                onChange={(e) => updateDraftField('hero', 'description', e.target.value)}
                placeholder={tx('Enter detailed introductory description...', 'أدخل وصفاً تمهيدياً تفصيلياً...')}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Primary Button Text', 'نص الزر الأساسي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.primaryButton?.text || ''}
                onChange={(e) => updateDraftField('hero', 'primaryButton.text', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Primary Button URL', 'رابط الزر الأساسي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.primaryButton?.url || ''}
                onChange={(e) => updateDraftField('hero', 'primaryButton.url', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Secondary Button Text', 'نص الزر الثانوي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.secondaryButton?.text || ''}
                onChange={(e) => updateDraftField('hero', 'secondaryButton.text', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Secondary Button URL', 'رابط الزر الثانوي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.secondaryButton?.url || ''}
                onChange={(e) => updateDraftField('hero', 'secondaryButton.url', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>
                <span>{tx('Background Image URL', 'رابط صورة الخلفية')}</span>
                <span className={styles.fieldHint}>{tx('Leave empty to use high-fidelity default 3D space backdrop', 'اتركه فارغاً لاستخدام خلفية الفضاء ثلاثية الأبعاد الافتراضية')}</span>
              </label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.hero?.bgImage || ''}
                onChange={(e) => updateDraftField('hero', 'bgImage', e.target.value)}
                placeholder={tx('URL or uploaded media path', 'رابط الصورة أو مسار الوسائط المرفوعة')}
              />
              <div className={styles.mediaUploadBox}>
                {draft.hero?.bgImage && (
                  <img src={draft.hero.bgImage} alt={tx('Hero BG Preview', 'معاينة خلفية القسم الرئيسي')} className={styles.mediaPreview} />
                )}
                <div>
                  <label className="btn btn-outline-primary btn-sm cursor-pointer mb-0">
                    <i className="fa-solid fa-cloud-arrow-up me-1"></i> {tx('Upload Image', 'رفع صورة')}
                    <input
                      type="file"
                      accept="image/*"
                      className={styles.uploadInputHidden}
                      onChange={(e) => handleFileUpload(e, (url) => updateDraftField('hero', 'bgImage', url))}
                    />
                  </label>
                  {draft.hero?.bgImage && (
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm ms-2"
                      onClick={() => updateDraftField('hero', 'bgImage', '')}
                    >
                      {tx('Clear', 'مسح')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: ABOUT EGSA */}
      {activeTab === 'about' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-landmark text-primary"></i> {tx('About EGSA Section', 'قسم عن وكالة الفضاء المصرية')}
              </h3>
              <p>{tx('Institutional mandate, national vision, agency mission, and core aerospace capability pillars.', 'الرسالة المؤسسية، الرؤية الوطنية، مهمة الوكالة، والركائز الأساسية للقدرات الفضائية.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.about?.isVisible !== false}
                onChange={(e) => updateDraftField('about', 'isVisible', e.target.checked)}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className={styles.formGrid}>
            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Section Title', 'عنوان القسم')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.about?.title || ''}
                onChange={(e) => updateDraftField('about', 'title', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Introduction Description', 'الوصف التمهيدي')}</label>
              <textarea
                className={styles.textareaControl}
                value={draft.about?.description || ''}
                onChange={(e) => updateDraftField('about', 'description', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Institutional Vision', 'الرؤية المؤسسية')}</label>
              <textarea
                className={styles.textareaControl}
                value={draft.about?.vision || ''}
                onChange={(e) => updateDraftField('about', 'vision', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Mission Title', 'عنوان الرسالة')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.about?.mission?.title || ''}
                onChange={(e) => updateDraftField('about', 'mission.title', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Mission CTA Link', 'رابط دعوة الإجراء للرسالة')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.about?.mission?.ctaUrl || ''}
                onChange={(e) => updateDraftField('about', 'mission.ctaUrl', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Mission Text', 'نص الرسالة')}</label>
              <textarea
                className={styles.textareaControl}
                value={draft.about?.mission?.text || ''}
                onChange={(e) => updateDraftField('about', 'mission.text', e.target.value)}
              />
            </div>
          </div>

          {/* Highlights Cards Management */}
          <div className="mt-4 pt-3 border-top border-secondary">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="text-white mb-0">
                <i className="fa-solid fa-award text-warning me-2"></i>{tx('Institutional Highlights (4 Cards)', 'أبرز المحطات المؤسسية (4 بطاقات)')}
              </h5>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  const items = [...(draft.about?.highlights || [])];
                  items.push({
                    title: 'New Milestone',
                    text: 'Description of key milestone or legal framework.',
                    icon: 'fa-shield-halved',
                    order: items.length + 1,
                  });
                  updateDraftField('about', 'highlights', items);
                }}
              >
                <i className="fa-solid fa-plus me-1"></i> {tx('Add Highlight Card', 'إضافة بطاقة تميز')}
              </button>
            </div>

            <div className={styles.itemsList}>
              {(draft.about?.highlights || []).map((item, idx) => (
                <div key={idx} className={styles.itemCard}>
                  <div className={styles.itemCardHeader}>
                    <span className={styles.itemHeaderTitle}>
                      <i className={`fa-solid ${item.icon || 'fa-star'} text-info`}></i>
                      {tx('Card #', 'بطاقة #')}{idx + 1}: {item.title || tx('Untitled', 'بدون عنوان')}
                    </span>
                    <div className={styles.itemControls}>
                      <button
                        type="button"
                        className={`${styles.btnControl} ${styles.btnControlDanger}`}
                        onClick={() => {
                          const items = draft.about.highlights.filter((_, i) => i !== idx);
                          updateDraftField('about', 'highlights', items);
                        }}
                        title={tx('Delete card', 'حذف البطاقة')}
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  </div>
                  <div className={styles.formGrid}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Title', 'العنوان')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={item.title || ''}
                        onChange={(e) => {
                          const items = [...draft.about.highlights];
                          items[idx].title = e.target.value;
                          updateDraftField('about', 'highlights', items);
                        }}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Icon (Font Awesome class)', 'الأيقونة (صنف Font Awesome)')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={item.icon || ''}
                        onChange={(e) => {
                          const items = [...draft.about.highlights];
                          items[idx].icon = e.target.value;
                          updateDraftField('about', 'highlights', items);
                        }}
                        placeholder="e.g. fa-landmark"
                      />
                    </div>
                    <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
                      <label className={styles.fieldLabel}>{tx('Text', 'النص')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={item.text || ''}
                        onChange={(e) => {
                          const items = [...draft.about.highlights];
                          items[idx].text = e.target.value;
                          updateDraftField('about', 'highlights', items);
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: PROGRAMS & COURSES */}
      {activeTab === 'programs' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-graduation-cap text-primary"></i> {tx('Programs & Courses Section', 'قسم البرامج والمساقات')}
              </h3>
              <p>{tx('Select programs from existing database courses or configure featured cards on the homepage.', 'اختر البرامج من قاعدة بيانات المساقات الحالية أو هيّئ البطاقات المميزة في الصفحة الرئيسية.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.programs?.isVisible !== false}
                onChange={(e) => updateDraftField('programs', 'isVisible', e.target.checked)}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Section Header Eyebrow', 'العنوان العلوي للقسم')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.programs?.title || ''}
                onChange={(e) => updateDraftField('programs', 'title', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Subtitle', 'العنوان الفرعي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.programs?.subtitle || ''}
                onChange={(e) => updateDraftField('programs', 'subtitle', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Introductory Description', 'الوصف التمهيدي')}</label>
              <textarea
                className={styles.textareaControl}
                value={draft.programs?.description || ''}
                onChange={(e) => updateDraftField('programs', 'description', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('CTA Banner Title', 'عنوان شريط الإجراء')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.programs?.ctaBarTitle || ''}
                onChange={(e) => updateDraftField('programs', 'ctaBarTitle', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('CTA Button Text', 'نص زر الإجراء')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.programs?.ctaButtonText || ''}
                onChange={(e) => updateDraftField('programs', 'ctaButtonText', e.target.value)}
              />
            </div>
          </div>

          {/* Featured Programs List */}
          <div className="mt-4 pt-3 border-top border-secondary">
            <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
              <h5 className="text-white mb-0">
                <i className="fa-solid fa-list-check text-info me-2"></i>{tx('Featured Homepage Programs', 'البرامج المميزة بالصفحة الرئيسية')} (
                {fmtNumber(draft.programs?.featuredPrograms?.length || 0)})
              </h5>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-info btn-sm"
                  onClick={() => setShowCoursePickerModal(true)}
                >
                  <i className="fa-solid fa-magnifying-glass-plus me-1"></i> {tx('Pick from Database', 'اختر من قاعدة البيانات')} ({fmtNumber(availableCourses.length)}{' '}
                  {tx('Available', 'متاح')})
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => {
                    const items = [...(draft.programs?.featuredPrograms || [])];
                    items.push({
                      slug: `custom-course-${Date.now()}`,
                      title: 'New Program Title',
                      tagline: 'Program tagline and aerospace competencies',
                      category: 'Aerospace Engineering',
                      duration: '5 days',
                      planetSkin: 'earth',
                      price: 2000,
                      order: items.length + 1,
                      status: 'published',
                    });
                    updateDraftField('programs', 'featuredPrograms', items);
                  }}
                >
                  <i className="fa-solid fa-plus me-1"></i> {tx('Add Custom Card', 'إضافة بطاقة مخصصة')}
                </button>
              </div>
            </div>

            <div className={styles.itemsList}>
              {(draft.programs?.featuredPrograms || []).map((prog, idx) => (
                <div key={idx} className={styles.itemCard}>
                  <div className={styles.itemCardHeader}>
                    <span className={styles.itemHeaderTitle}>
                      <span className="badge bg-primary text-uppercase me-2">{prog.planetSkin || 'earth'}</span>
                      {prog.title || tx('Untitled Program', 'برنامج بدون عنوان')}
                    </span>
                    <div className={styles.itemControls}>
                      <select
                        className={styles.selectControl}
                        style={{ width: 'auto', padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                        value={prog.status || 'published'}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].status = e.target.value;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      >
                        <option value="published">{tx('Published', 'منشور')}</option>
                        <option value="draft">{tx('Draft', 'مسودة')}</option>
                        <option value="hidden">{tx('Hidden', 'مخفي')}</option>
                      </select>

                      <button
                        type="button"
                        className={styles.btnControl}
                        disabled={idx === 0}
                        onClick={() => {
                          const items = [...draft.programs.featuredPrograms];
                          const temp = items[idx - 1];
                          items[idx - 1] = items[idx];
                          items[idx] = temp;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                        title={tx('Move Up', 'تحريك لأعلى')}
                      >
                        <i className="fa-solid fa-arrow-up"></i>
                      </button>

                      <button
                        type="button"
                        className={styles.btnControl}
                        disabled={idx === draft.programs.featuredPrograms.length - 1}
                        onClick={() => {
                          const items = [...draft.programs.featuredPrograms];
                          const temp = items[idx + 1];
                          items[idx + 1] = items[idx];
                          items[idx] = temp;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                        title={tx('Move Down', 'تحريك لأسفل')}
                      >
                        <i className="fa-solid fa-arrow-down"></i>
                      </button>

                      <button
                        type="button"
                        className={`${styles.btnControl} ${styles.btnControlDanger}`}
                        onClick={() => {
                          const items = draft.programs.featuredPrograms.filter((_, i) => i !== idx);
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                        title={tx('Remove', 'إزالة')}
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  </div>

                  <div className={styles.formGrid}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Title', 'العنوان')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={prog.title || ''}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].title = e.target.value;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Tagline / Focus', 'الوصف المختصر / التركيز')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={prog.tagline || ''}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].tagline = e.target.value;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Category', 'التصنيف')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={prog.category || ''}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].category = e.target.value;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Planet Visual Skin', 'المظهر المرئي للكوكب')}</label>
                      <select
                        className={styles.selectControl}
                        value={prog.planetSkin || 'earth'}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].planetSkin = e.target.value;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      >
                        <option value="earth">{tx('Earth (Cyan / Blue)', 'الأرض (سماوي / أزرق)')}</option>
                        <option value="mars">{tx('Mars (Red / Orange)', 'المريخ (أحمر / برتقالي)')}</option>
                        <option value="neptune">{tx('Neptune (Deep Blue)', 'نبتون (أزرق داكن)')}</option>
                        <option value="europa">{tx('Europa (Ice / Emerald)', 'أوروبا (جليدي / زمردي)')}</option>
                        <option value="jupiter">{tx('Jupiter (Gold / Striped)', 'المشتري (ذهبي / مخطط)')}</option>
                      </select>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Tuition Fee (EGP)', 'الرسوم الدراسية (ج.م)')}</label>
                      <input
                        type="number"
                        className={styles.inputControl}
                        value={prog.price ?? 0}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].price = Number(e.target.value);
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Duration', 'المدة')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={prog.duration || '3 days'}
                        onChange={(e) => {
                          const items = [...draft.programs.featuredPrograms];
                          items[idx].duration = e.target.value;
                          updateDraftField('programs', 'featuredPrograms', items);
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: STATISTICS */}
      {activeTab === 'stats' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-chart-column text-primary"></i> {tx('Statistics & Performance Counters', 'الإحصائيات ومؤشرات الأداء')}
              </h3>
              <p>{tx('Configure institutional metrics. Support automatic real-time calculation or manual authoritative overrides.', 'تهيئة المؤشرات المؤسسية مع دعم الحساب التلقائي اللحظي أو التعديل اليدوي المعتمد.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.stats?.isVisible !== false}
                onChange={(e) => updateDraftField('stats', 'isVisible', e.target.checked)}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          {/* Mode Switcher */}
          <div className={styles.modeSwitcher}>
            <div
              className={`${styles.modeOption} ${
                draft.stats?.mode !== 'manual' ? styles.modeOptionActive : ''
              }`}
              onClick={() => updateDraftField('stats', 'mode', 'automatic')}
            >
              <div className={styles.modeOptionTitle}>
                <i className="fa-solid fa-bolt text-warning"></i> {tx('Automatic Real-Time Mode', 'الوضع التلقائي الفوري')}
              </div>
              <p className={styles.modeOptionDesc}>
                {tx(
                  'Metrics are calculated live directly from authoritative database records (Students, Active Courses, Faculty Instructors, Certificates). Never generates fake data.',
                  'تُحسب المؤشرات مباشرة وفوراً من سجلات قاعدة البيانات الفعلية (الطلاب، المساقات النشطة، المحاضرون، الشهادات) دون أي بيانات وهمية.'
                )}
              </p>
            </div>

            <div
              className={`${styles.modeOption} ${
                draft.stats?.mode === 'manual' ? styles.modeOptionActive : ''
              }`}
              onClick={() => updateDraftField('stats', 'mode', 'manual')}
            >
              <div className={styles.modeOptionTitle}>
                <i className="fa-solid fa-sliders text-info"></i> {tx('Manual Override Mode', 'وضع التعديل اليدوي')}
              </div>
              <p className={styles.modeOptionDesc}>
                {tx(
                  'Set authoritative administrative counts manually when incorporating offline cohorts, governmental milestones, or historical agency archives.',
                  'تعيين الأعداد الإدارية المعتمدة يدوياً عند دمج دفعات حضورية سابقة أو إنجازات وطنية أو أرشيفات تاريخية للوكالة.'
                )}
              </p>
            </div>
          </div>

          {/* Live vs Manual Display */}
          {draft.stats?.mode !== 'manual' ? (
            <div className="alert alert-info d-flex align-items-center mb-4">
              <i className="fa-solid fa-database fa-2x me-3 text-info"></i>
              <div>
                <strong className="d-block">{tx('Currently querying live system database:', 'يتم الاستعلام حالياً من قاعدة البيانات المباشرة:')}</strong>
                <span>
                  {tx('Students:', 'الطلاب:')} <strong>{fmtNumber(liveStats?.students || 0)}</strong> | {tx('Active Courses:', 'المساقات النشطة:')}{' '}
                  <strong>{fmtNumber(liveStats?.programs || 0)}</strong> | {tx('Instructors:', 'المحاضرون:')}{' '}
                  <strong>{fmtNumber(liveStats?.instructors || 0)}</strong> | {tx('Completed Trainings:', 'التدريبات المكتملة:')}{' '}
                  <strong>{fmtNumber(liveStats?.completedTrainings || 0)}</strong>
                </span>
              </div>
            </div>
          ) : (
            <div className={styles.formGrid}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>{tx('Total Students', 'إجمالي الطلاب')}</label>
                <input
                  type="number"
                  className={styles.inputControl}
                  value={draft.stats?.manualCounts?.students ?? 1250}
                  onChange={(e) => updateDraftField('stats', 'manualCounts.students', Number(e.target.value))}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>{tx('Specialized Programs', 'البرامج المتخصصة')}</label>
                <input
                  type="number"
                  className={styles.inputControl}
                  value={draft.stats?.manualCounts?.programs ?? 24}
                  onChange={(e) => updateDraftField('stats', 'manualCounts.programs', Number(e.target.value))}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>{tx('Aerospace Faculty & Instructors', 'هيئة التدريس والمحاضرون')}</label>
                <input
                  type="number"
                  className={styles.inputControl}
                  value={draft.stats?.manualCounts?.instructors ?? 38}
                  onChange={(e) => updateDraftField('stats', 'manualCounts.instructors', Number(e.target.value))}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>{tx('Completed Training Cycles', 'الدورات التدريبية المكتملة')}</label>
                <input
                  type="number"
                  className={styles.inputControl}
                  value={draft.stats?.manualCounts?.completedTrainings ?? 950}
                  onChange={(e) =>
                    updateDraftField('stats', 'manualCounts.completedTrainings', Number(e.target.value))
                  }
                />
              </div>
            </div>
          )}

          {/* Custom Stats Cards */}
          <div className="mt-4 pt-3 border-top border-secondary">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="text-white mb-0">
                <i className="fa-solid fa-shapes text-warning me-2"></i>{tx('Custom Statistics Cards', 'بطاقات الإحصائيات المخصصة')} (
                {fmtNumber(draft.stats?.customStats?.length || 0)})
              </h5>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  const items = [...(draft.stats?.customStats || [])];
                  items.push({
                    label: 'Satellite Ground Stations',
                    value: '12',
                    icon: 'fa-satellite-dish',
                    order: items.length + 1,
                  });
                  updateDraftField('stats', 'customStats', items);
                }}
              >
                <i className="fa-solid fa-plus me-1"></i> {tx('Add Custom Card', 'إضافة بطاقة مخصصة')}
              </button>
            </div>

            <div className={styles.itemsList}>
              {(draft.stats?.customStats || []).map((stat, idx) => (
                <div key={idx} className={styles.itemCard}>
                  <div className={styles.itemCardHeader}>
                    <span className={styles.itemHeaderTitle}>
                      <i className={`fa-solid ${stat.icon || 'fa-chart-pie'} text-info`}></i>
                      {tx('Metric:', 'المؤشر:')} {stat.label} ({stat.value})
                    </span>
                    <button
                      type="button"
                      className={`${styles.btnControl} ${styles.btnControlDanger}`}
                      onClick={() => {
                        const items = draft.stats.customStats.filter((_, i) => i !== idx);
                        updateDraftField('stats', 'customStats', items);
                      }}
                      title={tx('Delete metric', 'حذف المؤشر')}
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                  <div className={styles.formGrid}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Metric Label', 'تسمية المؤشر')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={stat.label || ''}
                        onChange={(e) => {
                          const items = [...draft.stats.customStats];
                          items[idx].label = e.target.value;
                          updateDraftField('stats', 'customStats', items);
                        }}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Displayed Value', 'القيمة المعروضة')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={stat.value || ''}
                        onChange={(e) => {
                          const items = [...draft.stats.customStats];
                          items[idx].value = e.target.value;
                          updateDraftField('stats', 'customStats', items);
                        }}
                        placeholder="e.g. 1,200+ or 8"
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{tx('Icon (Font Awesome class)', 'الأيقونة (صنف Font Awesome)')}</label>
                      <input
                        type="text"
                        className={styles.inputControl}
                        value={stat.icon || ''}
                        onChange={(e) => {
                          const items = [...draft.stats.customStats];
                          items[idx].icon = e.target.value;
                          updateDraftField('stats', 'customStats', items);
                        }}
                        placeholder="e.g. fa-satellite-dish"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: NEWS & ANNOUNCEMENTS */}
      {activeTab === 'news' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-bullhorn text-primary"></i> {tx('News & Announcements', 'الأخبار والإعلانات')}
              </h3>
              <p>{tx('Publish press releases, admission announcements, academic visits, and space sector updates.', 'نشر البيانات الصحفية، إعلانات القبول، الزيارات الأكاديمية، ومستجدات قطاع الفضاء.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.newsVisible !== false}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, newsVisible: e.target.checked }));
                  setHasUnsavedChanges(true);
                }}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className="d-flex justify-content-end mb-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const items = [...(draft.news || [])];
                items.unshift({
                  id: `news-${Date.now()}`,
                  title: 'New Announcement Title',
                  excerpt: 'Brief overview displayed on the homepage announcement card.',
                  content: 'Full news details...',
                  category: 'Academy News',
                  date: new Date().toISOString().split('T')[0],
                  image: '',
                  link: '/news',
                  status: 'published',
                  isFeatured: true,
                  order: items.length + 1,
                });
                setDraft((prev) => ({ ...prev, news: items }));
                setHasUnsavedChanges(true);
              }}
            >
              <i className="fa-solid fa-plus me-1"></i> {tx('Create Announcement', 'إنشاء إعلان')}
            </button>
          </div>

          <div className={styles.itemsList}>
            {(draft.news || []).map((item, idx) => (
              <div key={item.id || idx} className={styles.itemCard}>
                <div className={styles.itemCardHeader}>
                  <div className={styles.itemHeaderTitle}>
                    <span className="badge bg-info text-dark me-2">{item.category || tx('General', 'عام')}</span>
                    {item.title || tx('Untitled Announcement', 'إعلان بدون عنوان')}
                  </div>

                  <div className={styles.itemControls}>
                    <select
                      className={styles.selectControl}
                      style={{ width: 'auto', padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                      value={item.status || 'published'}
                      onChange={(e) => {
                        const items = [...draft.news];
                        items[idx].status = e.target.value;
                        setDraft((prev) => ({ ...prev, news: items }));
                        setHasUnsavedChanges(true);
                      }}
                    >
                      <option value="published">{tx('Published', 'منشور')}</option>
                      <option value="draft">{tx('Draft', 'مسودة')}</option>
                      <option value="hidden">{tx('Hidden', 'مخفي')}</option>
                    </select>

                    <button
                      type="button"
                      className={`${styles.btnControl} ${styles.btnControlDanger}`}
                      onClick={() => {
                        const items = draft.news.filter((_, i) => i !== idx);
                        setDraft((prev) => ({ ...prev, news: items }));
                        setHasUnsavedChanges(true);
                      }}
                      title={tx('Delete', 'حذف')}
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
                    <label className={styles.fieldLabel}>{tx('Title', 'العنوان')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.title || ''}
                      onChange={(e) => {
                        const items = [...draft.news];
                        items[idx].title = e.target.value;
                        setDraft((prev) => ({ ...prev, news: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Category', 'التصنيف')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.category || ''}
                      onChange={(e) => {
                        const items = [...draft.news];
                        items[idx].category = e.target.value;
                        setDraft((prev) => ({ ...prev, news: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Publication Date', 'تاريخ النشر')}</label>
                    <input
                      type="date"
                      className={styles.inputControl}
                      value={item.date || ''}
                      onChange={(e) => {
                        const items = [...draft.news];
                        items[idx].date = e.target.value;
                        setDraft((prev) => ({ ...prev, news: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
                    <label className={styles.fieldLabel}>{tx('Summary / Excerpt', 'الملخص / المقتطف')}</label>
                    <textarea
                      className={styles.textareaControl}
                      value={item.excerpt || ''}
                      onChange={(e) => {
                        const items = [...draft.news];
                        items[idx].excerpt = e.target.value;
                        setDraft((prev) => ({ ...prev, news: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
                    <label className={styles.fieldLabel}>{tx('Image Attachment', 'صورة مرفقة')}</label>
                    <div className={styles.mediaUploadBox}>
                      {item.image && (
                        <img src={item.image} alt={tx('Announcement preview', 'معاينة الإعلان')} className={styles.mediaPreview} />
                      )}
                      <div>
                        <label className="btn btn-outline-primary btn-sm cursor-pointer mb-0">
                          <i className="fa-solid fa-cloud-arrow-up me-1"></i> {tx('Upload Image', 'رفع صورة')}
                          <input
                            type="file"
                            accept="image/*"
                            className={styles.uploadInputHidden}
                            onChange={(e) =>
                              handleFileUpload(e, (url) => {
                                const items = [...draft.news];
                                items[idx].image = url;
                                setDraft((prev) => ({ ...prev, news: items }));
                              })
                            }
                          />
                        </label>
                        {item.image && (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm ms-2"
                            onClick={() => {
                              const items = [...draft.news];
                              items[idx].image = '';
                              setDraft((prev) => ({ ...prev, news: items }));
                              setHasUnsavedChanges(true);
                            }}
                          >
                            {tx('Remove', 'إزالة')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT: PARTNERS & COLLABORATORS */}
      {activeTab === 'partners' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-handshake text-primary"></i> {tx('Partners & Collaborators', 'الشركاء والمتعاونون')}
              </h3>
              <p>{tx('Manage national ministries, international space agencies, universities, and industrial allies.', 'إدارة الوزارات الوطنية ووكالات الفضاء الدولية والجامعات والشركاء الصناعيين.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.partnersVisible !== false}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, partnersVisible: e.target.checked }));
                  setHasUnsavedChanges(true);
                }}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className="d-flex justify-content-end mb-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const items = [...(draft.partners || [])];
                items.push({
                  id: `partner-${Date.now()}`,
                  name: 'New Institutional Partner',
                  category: 'Academic & Research',
                  website: 'https://',
                  logo: '',
                  status: 'published',
                  order: items.length + 1,
                });
                setDraft((prev) => ({ ...prev, partners: items }));
                setHasUnsavedChanges(true);
              }}
            >
              <i className="fa-solid fa-plus me-1"></i> {tx('Add Partner', 'إضافة شريك')}
            </button>
          </div>

          <div className={styles.itemsList}>
            {(draft.partners || []).map((item, idx) => (
              <div key={item.id || idx} className={styles.itemCard}>
                <div className={styles.itemCardHeader}>
                  <div className={styles.itemHeaderTitle}>
                    <i className="fa-solid fa-building-columns text-primary"></i>
                    {item.name || tx('Untitled Partner', 'شريك بدون اسم')}
                  </div>
                  <div className={styles.itemControls}>
                    <button
                      type="button"
                      className={`${styles.btnControl} ${styles.btnControlDanger}`}
                      onClick={() => {
                        const items = draft.partners.filter((_, i) => i !== idx);
                        setDraft((prev) => ({ ...prev, partners: items }));
                        setHasUnsavedChanges(true);
                      }}
                      title={tx('Delete Partner', 'حذف الشريك')}
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Partner Name', 'اسم الشريك')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.name || ''}
                      onChange={(e) => {
                        const items = [...draft.partners];
                        items[idx].name = e.target.value;
                        setDraft((prev) => ({ ...prev, partners: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Category', 'التصنيف')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.category || ''}
                      onChange={(e) => {
                        const items = [...draft.partners];
                        items[idx].category = e.target.value;
                        setDraft((prev) => ({ ...prev, partners: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Official Website URL', 'رابط الموقع الرسمي')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.website || ''}
                      onChange={(e) => {
                        const items = [...draft.partners];
                        items[idx].website = e.target.value;
                        setDraft((prev) => ({ ...prev, partners: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Partner Logo', 'شعار الشريك')}</label>
                    <div className={styles.mediaUploadBox}>
                      {item.logo && (
                        <img src={item.logo} alt={tx('Partner Logo', 'شعار الشريك')} className={styles.mediaPreview} />
                      )}
                      <div>
                        <label className="btn btn-outline-primary btn-sm cursor-pointer mb-0">
                          <i className="fa-solid fa-cloud-arrow-up me-1"></i> {tx('Upload Logo', 'رفع الشعار')}
                          <input
                            type="file"
                            accept="image/*"
                            className={styles.uploadInputHidden}
                            onChange={(e) =>
                              handleFileUpload(e, (url) => {
                                const items = [...draft.partners];
                                items[idx].logo = url;
                                setDraft((prev) => ({ ...prev, partners: items }));
                              })
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT: MEDIA & GALLERY */}
      {activeTab === 'gallery' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-photo-film text-primary"></i> {tx('Media & Gallery Showcase', 'معرض الوسائط والصور')}
              </h3>
              <p>{tx('Curate satellite integration cleanrooms, telemetry laboratories, and training event imagery.', 'تنسيق صور غرف التجميع النظيفة للأقمار الصناعية ومعامل القياس والفعاليات التدريبية.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.galleryVisible !== false}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, galleryVisible: e.target.checked }));
                  setHasUnsavedChanges(true);
                }}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className="d-flex justify-content-end mb-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const items = [...(draft.gallery || [])];
                items.push({
                  id: `media-${Date.now()}`,
                  title: 'Facility or Training Event',
                  caption: 'Description of facility, equipment or satellite integration lab.',
                  type: 'image',
                  url: '',
                  category: 'Facilities',
                  isFeatured: true,
                  status: 'published',
                  order: items.length + 1,
                });
                setDraft((prev) => ({ ...prev, gallery: items }));
                setHasUnsavedChanges(true);
              }}
            >
              <i className="fa-solid fa-plus me-1"></i> {tx('Add Media Item', 'إضافة عنصر وسائط')}
            </button>
          </div>

          <div className={styles.itemsList}>
            {(draft.gallery || []).map((item, idx) => (
              <div key={item.id || idx} className={styles.itemCard}>
                <div className={styles.itemCardHeader}>
                  <div className={styles.itemHeaderTitle}>
                    <i className="fa-solid fa-image text-info"></i>
                    {item.title || tx('Untitled Media', 'وسائط بدون عنوان')}
                  </div>
                  <div className={styles.itemControls}>
                    <button
                      type="button"
                      className={`${styles.btnControl} ${styles.btnControlDanger}`}
                      onClick={() => {
                        const items = draft.gallery.filter((_, i) => i !== idx);
                        setDraft((prev) => ({ ...prev, gallery: items }));
                        setHasUnsavedChanges(true);
                      }}
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Title', 'العنوان')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.title || ''}
                      onChange={(e) => {
                        const items = [...draft.gallery];
                        items[idx].title = e.target.value;
                        setDraft((prev) => ({ ...prev, gallery: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>{tx('Category', 'التصنيف')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.category || ''}
                      onChange={(e) => {
                        const items = [...draft.gallery];
                        items[idx].category = e.target.value;
                        setDraft((prev) => ({ ...prev, gallery: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
                    <label className={styles.fieldLabel}>{tx('Caption', 'التعليق التوضيحي')}</label>
                    <input
                      type="text"
                      className={styles.inputControl}
                      value={item.caption || ''}
                      onChange={(e) => {
                        const items = [...draft.gallery];
                        items[idx].caption = e.target.value;
                        setDraft((prev) => ({ ...prev, gallery: items }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>

                  <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
                    <label className={styles.fieldLabel}>{tx('Media Asset', 'ملف الوسائط')}</label>
                    <div className={styles.mediaUploadBox}>
                      {item.url && (
                        <img src={item.url} alt={tx('Gallery Asset', 'عنصر المعرض')} className={styles.mediaPreview} />
                      )}
                      <div>
                        <label className="btn btn-outline-primary btn-sm cursor-pointer mb-0">
                          <i className="fa-solid fa-cloud-arrow-up me-1"></i> {tx('Upload Media', 'رفع وسائط')}
                          <input
                            type="file"
                            accept="image/*,video/mp4,video/webm"
                            className={styles.uploadInputHidden}
                            onChange={(e) =>
                              handleFileUpload(e, (url) => {
                                const items = [...draft.gallery];
                                items[idx].url = url;
                                setDraft((prev) => ({ ...prev, gallery: items }));
                              })
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT: CONTACT & FOOTER */}
      {activeTab === 'contact' && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h3>
                <i className="fa-solid fa-address-book text-primary"></i> {tx('Contact & Footer Section', 'قسم التواصل والتذييل')}
              </h3>
              <p>{tx('Official Egyptian Space Agency location, inquiries email, hotline, working hours, and social media.', 'الموقع الرسمي لوكالة الفضاء المصرية، بريد الاستفسارات، الخط الساخن، ساعات العمل، وروابط التواصل الاجتماعي.')}</p>
            </div>
            <label className={styles.visibilityToggle}>
              <input
                type="checkbox"
                checked={draft.contact?.isVisible !== false}
                onChange={(e) => updateDraftField('contact', 'isVisible', e.target.checked)}
              />
              <span>{tx('Section Visible on Homepage', 'القسم مرئي في الصفحة الرئيسية')}</span>
            </label>
          </div>

          <div className={styles.formGrid}>
            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Physical Address', 'العنوان الفعلي')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.address || ''}
                onChange={(e) => updateDraftField('contact', 'address', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Official General Inquiries Email', 'بريد الاستفسارات العامة الرسمي')}</label>
              <input
                type="email"
                className={styles.inputControl}
                value={draft.contact?.email || ''}
                onChange={(e) => updateDraftField('contact', 'email', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Academy Support Email', 'بريد دعم الأكاديمية')}</label>
              <input
                type="email"
                className={styles.inputControl}
                value={draft.contact?.supportEmail || ''}
                onChange={(e) => updateDraftField('contact', 'supportEmail', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Phone / Extension 1', 'الهاتف / التحويلة 1')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.phone1 || ''}
                onChange={(e) => updateDraftField('contact', 'phone1', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Phone / Extension 2', 'الهاتف / التحويلة 2')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.phone2 || ''}
                onChange={(e) => updateDraftField('contact', 'phone2', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Working Hours', 'ساعات العمل')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.workingHours || ''}
                onChange={(e) => updateDraftField('contact', 'workingHours', e.target.value)}
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel}>{tx('Footer Institutional Description', 'الوصف المؤسسي في التذييل')}</label>
              <textarea
                className={styles.textareaControl}
                value={draft.contact?.footerDescription || ''}
                onChange={(e) => updateDraftField('contact', 'footerDescription', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Facebook Link', 'رابط فيسبوك')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.socialLinks?.facebook || ''}
                onChange={(e) => updateDraftField('contact', 'socialLinks.facebook', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('Twitter / X Link', 'رابط إكس / تويتر')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.socialLinks?.twitter || ''}
                onChange={(e) => updateDraftField('contact', 'socialLinks.twitter', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('LinkedIn Link', 'رابط لينكدإن')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.socialLinks?.linkedin || ''}
                onChange={(e) => updateDraftField('contact', 'socialLinks.linkedin', e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>{tx('YouTube Link', 'رابط يوتيوب')}</label>
              <input
                type="text"
                className={styles.inputControl}
                value={draft.contact?.socialLinks?.youtube || ''}
                onChange={(e) => updateDraftField('contact', 'socialLinks.youtube', e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: LIVE PREVIEW */}
      {activeTab === 'preview' && (
        <div className={styles.previewShell}>
          <div className={styles.previewHeader}>
            <div className={styles.previewBrowserDots}>
              <span className={styles.browserDot}></span>
              <span className={styles.browserDot}></span>
              <span className={styles.browserDot}></span>
            </div>
            <span>{tx('Homepage Draft Live Preview — Egyptian Space Agency Space Academy', 'معاينة حية لمسودة الصفحة الرئيسية — أكاديمية الفضاء بوكالة الفضاء المصرية')}</span>
            <span className="badge bg-warning text-dark">{tx('Interactive Draft Mode', 'وضع المسودة التفاعلية')}</span>
          </div>

          <div className={styles.previewContent}>
            {/* Hero Preview */}
            {draft.hero?.isVisible !== false ? (
              <div className="p-4 mb-4 rounded border border-secondary" style={{ background: '#0a101d' }}>
                <span className="badge bg-primary mb-2">{draft.hero?.eyebrow}</span>
                <h2 className="text-white fw-bold display-6 mb-2">
                  {draft.hero?.headline}{' '}
                  <span className="text-info">{draft.hero?.headlineHighlight}</span>
                </h2>
                <p className="lead text-light mb-4">{draft.hero?.description}</p>
                <div className="d-flex gap-3">
                  <button className="btn btn-primary">{draft.hero?.primaryButton?.text || tx('Explore', 'استكشف')}</button>
                  <button className="btn btn-outline-light">{draft.hero?.secondaryButton?.text || tx('Overview', 'نظرة عامة')}</button>
                </div>
              </div>
            ) : (
              <div className="alert alert-secondary text-center mb-4">
                <i className="fa-solid fa-eye-slash me-2"></i>{tx('Hero Section is currently marked HIDDEN.', 'تم تعيين القسم الرئيسي كمخفي حالياً.')}
              </div>
            )}

            {/* Statistics Preview */}
            {draft.stats?.isVisible !== false ? (
              <div className="row g-3 mb-4">
                <div className="col-md-3">
                  <div className="p-3 bg-dark rounded border border-secondary text-center">
                    <h3 className="text-primary mb-0">
                      {fmtNumber(
                        draft.stats.mode === 'automatic'
                          ? liveStats?.students
                          : draft.stats?.manualCounts?.students
                      )}
                    </h3>
                    <small className="text-muted">{tx('Space Cadets & Students', 'المتدربون والطلاب')}</small>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="p-3 bg-dark rounded border border-secondary text-center">
                    <h3 className="text-info mb-0">
                      {fmtNumber(
                        draft.stats.mode === 'automatic'
                          ? liveStats?.programs
                          : draft.stats?.manualCounts?.programs
                      )}
                    </h3>
                    <small className="text-muted">{tx('Specialized Programs', 'البرامج المتخصصة')}</small>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="p-3 bg-dark rounded border border-secondary text-center">
                    <h3 className="text-warning mb-0">
                      {fmtNumber(
                        draft.stats.mode === 'automatic'
                          ? liveStats?.instructors
                          : draft.stats?.manualCounts?.instructors
                      )}
                    </h3>
                    <small className="text-muted">{tx('Aerospace Faculty', 'هيئة التدريس')}</small>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="p-3 bg-dark rounded border border-secondary text-center">
                    <h3 className="text-success mb-0">
                      {fmtNumber(
                        draft.stats.mode === 'automatic'
                          ? liveStats?.completedTrainings
                          : draft.stats?.manualCounts?.completedTrainings
                      )}
                    </h3>
                    <small className="text-muted">{tx('Completed Cycles', 'الدورات المكتملة')}</small>
                  </div>
                </div>
              </div>
            ) : (
              <div className="alert alert-secondary text-center mb-4">
                <i className="fa-solid fa-eye-slash me-2"></i>{tx('Statistics Section is currently marked HIDDEN.', 'تم تعيين قسم الإحصائيات كمخفي حالياً.')}
              </div>
            )}

            {/* Programs Preview */}
            <div className="mb-4">
              <h4 className="text-white mb-3">{tx('Featured Programs', 'البرامج المميزة')}</h4>
              <div className="row g-3">
                {(draft.programs?.featuredPrograms || []).map((p, idx) => (
                  <div key={idx} className="col-md-4">
                    <div className="p-3 bg-dark rounded border border-secondary h-100">
                      <span className="badge bg-secondary mb-2">{p.category}</span>
                      <h5 className="text-white">{p.title}</h5>
                      <p className="text-muted small mb-3">{p.tagline}</p>
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-info fw-bold">{fmtNumber(p.price)} {tx('EGP', 'ج.م')}</span>
                        <span className="badge bg-dark border text-light">{p.duration}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODALS */}
      <ConfirmModal
        isOpen={showPublishModal}
        onClose={() => setShowPublishModal(false)}
        onConfirm={handlePublish}
        title={tx('Publish Website Changes to Live Site?', 'نشر تعديلات الموقع إلى الموقع المباشر؟')}
        message={tx(
          'Are you sure you want to promote your current draft modifications directly to the live EGSA Space Academy public homepage? All updates will become immediately visible to students and visitors worldwide.',
          'هل أنت متأكد من ترقية تعديلات المسودة الحالية مباشرة إلى الصفحة الرئيسية العامة لأكاديمية الفضاء؟ ستصبح جميع التحديثات مرئية فوراً للطلاب والزوار.'
        )}
        confirmText={tx('Publish to Live Site', 'نشر إلى الموقع المباشر')}
        confirmTone="primary"
        loading={publishing}
        icon="fa-upload"
      />

      <ConfirmModal
        isOpen={showRevertModal}
        onClose={() => setShowRevertModal(false)}
        onConfirm={handleRevert}
        title={tx('Discard Draft Modifications?', 'تجاهل تعديلات المسودة؟')}
        message={tx(
          'Are you sure you want to discard your draft changes? The draft will be overwritten to match the currently published live version. This action cannot be undone.',
          'هل أنت متأكد من تجاهل تغييرات المسودة؟ سيتم استبدال المسودة لتطابق النسخة المنشورة حالياً. لا يمكن التراجع عن هذا الإجراء.'
        )}
        confirmText={tx('Discard Draft', 'تجاهل المسودة')}
        confirmTone="danger"
        loading={reverting}
        icon="fa-rotate-left"
      />

      {/* COURSE PICKER MODAL */}
      <Modal
        isOpen={showCoursePickerModal}
        onClose={() => setShowCoursePickerModal(false)}
        title={tx('Pick Programs from Existing Database', 'اختيار برامج من قاعدة البيانات الحالية')}
      >
        <p className="text-muted mb-3">
          {tx('Select courses currently created in the Academy curriculum database to feature on the homepage.', 'اختر المساقات المنشأة حالياً في قاعدة بيانات مناهج الأكاديمية لإبرازها في الصفحة الرئيسية.')}
        </p>

        <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
          <div className="list-group">
            {availableCourses.map((c) => (
              <div
                key={c.id}
                className="list-group-item list-group-item-action bg-dark text-light border-secondary d-flex justify-content-between align-items-center mb-1 rounded"
              >
                <div>
                  <h6 className="mb-1 text-white">{c.title}</h6>
                  <small className="text-muted">
                    {c.division} • {c.level} • {c.category || tx('Engineering', 'الهندسة')} • {fmtNumber(c.price)} {tx('EGP', 'ج.م')}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => {
                    const items = [...(draft.programs?.featuredPrograms || [])];
                    const existingIdx = items.findIndex((p) => p.slug === c.id);
                    if (existingIdx === -1) {
                      items.push({
                        slug: c.id,
                        title: c.title,
                        tagline: c.description ? c.description.slice(0, 100) + '...' : 'Specialized training program',
                        category: c.category || c.level || 'Engineering',
                        duration: '5 days',
                        planetSkin: 'earth',
                        price: c.price || 1500,
                        order: items.length + 1,
                        status: 'published',
                      });
                      updateDraftField('programs', 'featuredPrograms', items);
                      showToast(tx(`Added "${c.title}" to featured homepage programs`, `تمت إضافة "${c.title}" إلى البرامج المميزة بالصفحة الرئيسية`));
                    } else {
                      showToast(tx(`"${c.title}" is already in the featured list`, `"${c.title}" موجود بالفعل في القائمة المميزة`), 'info');
                    }
                  }}
                >
                  <i className="fa-solid fa-plus me-1"></i> {tx('Add', 'إضافة')}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="d-flex justify-content-end mt-3">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowCoursePickerModal(false)}
          >
            {tx('Done', 'تم')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

