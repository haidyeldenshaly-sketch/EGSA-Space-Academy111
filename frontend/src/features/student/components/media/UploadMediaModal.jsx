import React, { useState, useEffect } from 'react';
import { enrollmentService } from '../../services/cycleServices';
import { attendanceService, mediaService } from '../../services/studentPortalServices';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

/**
 * UploadMediaModal
 * 5-Step institutional media submission wizard:
 * Step 1: Select Session
 * Step 2: Upload Photos
 * Step 3: Add Metadata
 * Step 4: Preview
 * Step 5: Consent & Submit
 */
export default function UploadMediaModal({ isOpen, onClose, onSuccess, onUploadSuccess, initialSession = null }) {
  const { tx, fmtDate, fmtNumber, isAr } = useI18n();
  const [step, setStep] = useState(1);
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');

  // Media files & form data
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Project');
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  // States
  const [loading, setLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch enrollments on open
  useEffect(() => {
    if (isOpen) {
      setError('');
      setStep(1);
      setFile(null);
      setFilePreview('');
      setTitle('');
      setCaption('');
      setDescription('');
      setConsentConfirmed(false);

      enrollmentService.my().then((res) => {
        const list = res.data || [];
        setEnrollments(list);
        if (list.length > 0) {
          const firstEnr = list[0];
          setSelectedEnrollmentId(firstEnr._id);
        }
      }).catch((err) => {
        setError(err.message || tx('Failed to load enrolled courses.', 'تعذر تحميل المساقات المسجل بها.'));
      });
    }
  }, [isOpen]);

  // When selected enrollment changes, fetch its sessions
  useEffect(() => {
    if (!selectedEnrollmentId) return;
    const currentEnr = enrollments.find((e) => e._id === selectedEnrollmentId);
    const cohortId = currentEnr?.cohort?._id || currentEnr?.cohort;

    if (cohortId) {
      setSessionsLoading(true);
      attendanceService.getSessions({ cohortId }).then((sessList) => {
        setSessions(sessList || []);
        if (initialSession && sessList.some((s) => s._id === initialSession._id)) {
          setSelectedSessionId(initialSession._id);
        } else if (sessList.length > 0) {
          setSelectedSessionId(sessList[0]._id);
        } else {
          setSelectedSessionId('');
        }
      }).catch(() => {
        setSessions([]);
      }).finally(() => {
        setSessionsLoading(false);
      });
    }
  }, [selectedEnrollmentId, enrollments, initialSession]);

  if (!isOpen) return null;

  const currentEnrollment = enrollments.find((e) => e._id === selectedEnrollmentId);
  const currentSession = sessions.find((s) => s._id === selectedSessionId);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(selected.type)) {
      setError(tx('Unsupported file type. Please choose a JPG, PNG, or WEBP image.', 'نوع الملف غير مدعوم. يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.'));
      return;
    }

    if (selected.size > 10 * 1024 * 1024) {
      setError(tx('File size exceeds the 10MB institutional limit. Please upload an optimized image.', 'يتجاوز حجم الملف الحد المؤسسي البالغ 10 ميجابايت. يرجى رفع صورة أصغر حجماً.'));
      return;
    }

    setError('');
    setFile(selected);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setFilePreview(ev.target.result);
      if (!title) {
        // Derive clean title from filename
        const cleanName = selected.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
        setTitle(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
      }
    };
    reader.readAsDataURL(selected);
  };

  const handleRemoveFile = () => {
    setFile(null);
    setFilePreview('');
  };

  const handleSubmit = async (submitImmediately = true) => {
    if (!file) {
      setError(tx('Please select an image file to upload.', 'يرجى اختيار ملف صورة لرفعه.'));
      return;
    }
    if (!selectedEnrollmentId) {
      setError(tx('Please select an enrolled course.', 'يرجى اختيار المساق المسجل به.'));
      return;
    }
    if (!title.trim()) {
      setError(tx('Please provide a title for the media.', 'يرجى إدخال عنوان للوسائط.'));
      return;
    }
    if (submitImmediately && !consentConfirmed) {
      setError(tx('Please confirm that you understand the media will be reviewed prior to publication.', 'يرجى تأكيد موافقتك على مراجعة الوسائط قبل نشرها.'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('courseId', currentEnrollment.course?._id || currentEnrollment.course);
      formData.append('cohortId', currentEnrollment.cohort?._id || currentEnrollment.cohort);
      if (selectedSessionId) {
        formData.append('sessionId', selectedSessionId);
      }
      formData.append('category', category || 'Project');
      formData.append('title', title.trim());
      formData.append('caption', caption.trim());
      formData.append('description', description.trim());
      formData.append('consentConfirmed', consentConfirmed);
      formData.append('submitImmediately', submitImmediately);

      await mediaService.uploadMedia(formData);
      if (onSuccess) onSuccess();
      if (onUploadSuccess) onUploadSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || tx('Failed to upload training media.', 'تعذر رفع وسائط التدريب.'));
    } finally {
      setLoading(false);
    }
  };

  const stepAngleIcon = isAr ? 'fa-angle-left' : 'fa-angle-right';

  return (
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(5, 15, 30, 0.75)', backdropFilter: 'blur(4px)', zIndex: 1060 }}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content shadow-lg border-0" style={{ borderRadius: 'var(--radius-lg, 12px)' }}>
          {/* Header */}
          <div className="modal-header bg-dark text-white border-bottom border-secondary pb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-primary-egsa p-2">
                <i className="fa-solid fa-cloud-arrow-up fs-6"></i>
              </span>
              <div>
                <h5 className="modal-title fw-bold mb-0">{tx('Upload Training Media', 'رفع وسائط التدريب')}</h5>
                <small className="text-muted">{tx('EGSA Space Academy · Institutional Media Submission', 'أكاديمية وكالة الفضاء المصرية · مشاركة الوسائط المؤسسية')}</small>
              </div>
            </div>
            <button
              type="button"
              className="btn-close btn-close-white"
              aria-label={tx('Close', 'إغلاق')}
              onClick={onClose}
              disabled={loading}
            ></button>
          </div>

          {/* Stepper Progress Header */}
          <div className="bg-light px-4 py-2 border-bottom">
            <div className="d-flex justify-content-between align-items-center small">
              <span className={`fw-bold ${step === 1 ? 'text-primary-egsa' : 'text-muted'}`}>
                {tx('1. Select Session', '1. اختر الجلسة')}
              </span>
              <i className={`fa-solid ${stepAngleIcon} text-muted small`}></i>
              <span className={`fw-bold ${step === 2 ? 'text-primary-egsa' : 'text-muted'}`}>
                {tx('2. Upload Photos', '2. رفع الصور')}
              </span>
              <i className={`fa-solid ${stepAngleIcon} text-muted small`}></i>
              <span className={`fw-bold ${step === 3 ? 'text-primary-egsa' : 'text-muted'}`}>
                {tx('3. Add Metadata', '3. إضافة التفاصيل')}
              </span>
              <i className={`fa-solid ${stepAngleIcon} text-muted small`}></i>
              <span className={`fw-bold ${step === 4 ? 'text-primary-egsa' : 'text-muted'}`}>
                {tx('4. Review & Consent', '4. المراجعة والموافقة')}
              </span>
            </div>
          </div>

          {/* Body */}
          <div className="modal-body p-4">
            {error && (
              <div className="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2 mb-3">
                <i className="fa-solid fa-triangle-exclamation flex-shrink-0"></i>
                <span>{error}</span>
              </div>
            )}

            {/* STEP 1: Select Session */}
            {step === 1 && (
              <div>
                <h6 className="fw-bold text-dark mb-1">{tx('Associate with Training Session', 'الربط بالجلسة التدريبية')}</h6>
                <p className="text-muted small mb-3">
                  {tx('All submitted media must be associated with an active cohort session in which you are enrolled.', 'يجب ربط جميع الوسائط المقدمة بجلسة دفعة نشطة أنت مسجل بها.')}
                </p>

                {enrollments.length === 0 ? (
                  <div className="alert alert-warning small">
                    {tx('You do not currently have any active course enrollments to associate media with.', 'لا توجد لديك أي تسجيلات نشطة في المساقات لربط الوسائط بها حالياً.')}
                  </div>
                ) : (
                  <>
                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-dark">{tx('Select Enrolled Course:', 'اختر المساق المسجل به:')}</label>
                      <select
                        className="form-select form-select-sm"
                        value={selectedEnrollmentId}
                        onChange={(e) => setSelectedEnrollmentId(e.target.value)}
                      >
                        {enrollments.map((enr) => (
                          <option key={enr._id} value={enr._id}>
                            {enr.course?.title} ({enr.cohort?.name || tx('Cohort', 'الدفعة')})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-dark">{tx('Media Category:', 'تصنيف الوسائط:')}</label>
                      <select
                        className="form-select form-select-sm"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        <option value="Project">{tx('Project / Capstone Documentation', 'توثيق المشروع / مشروع التخرج')}</option>
                        <option value="Activity">{tx('Workshop / Practical Activity', 'ورشة عمل / نشاط عملي')}</option>
                        <option value="Student Photo">{tx('Student in Action / Laboratory Portrait', 'صورة الطالب أثناء التطبيق العملي')}</option>
                        <option value="Workshop">{tx('Technical Drill / Cleanroom Work', 'تدريب تقني / عمل في الغرفة النظيفة')}</option>
                        <option value="Other">{tx('Other Institutional Media', 'وسائط مؤسسية أخرى')}</option>
                      </select>
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-dark">
                        {tx('Training Session (Optional):', 'الجلسة التدريبية (اختياري):')} {sessionsLoading && <span className="spinner-border spinner-border-sm ms-2" />}
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={selectedSessionId}
                        onChange={(e) => setSelectedSessionId(e.target.value)}
                        disabled={sessionsLoading}
                      >
                        <option value="">{tx('General Course Project / Activity (No specific session)', 'مشروع / نشاط عام للمساق (بدون جلسة محددة)')}</option>
                        {sessions.map((sess) => (
                          <option key={sess._id} value={sess._id}>
                            {tx('Session #', 'جلسة #')}{fmtNumber(sess.sessionNumber)}: {sess.title} ({fmtDate(sess.date)})
                          </option>
                        ))}
                      </select>
                    </div>

                    {currentSession && (
                      <div className="p-3 bg-light rounded border">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <strong className="text-dark">{currentSession.title}</strong>
                          <span className="badge bg-light text-dark border small">{currentSession.deliveryMode || tx('Onsite', 'حضوري')}</span>
                        </div>
                        <div className="small text-muted">
                          <i className="fa-solid fa-location-dot me-1 text-primary-egsa"></i>
                          {currentSession.location || tx('EGSA Academy Cairo', 'أكاديمية وكالة الفضاء المصرية بالقاهرة')} · {tx('Instructor:', 'المحاضر:')} {currentSession.instructor || tx('EGSA Faculty', 'هيئة التدريس بالوكالة')}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* STEP 2: Upload Photos */}
            {step === 2 && (
              <div>
                <h6 className="fw-bold text-dark mb-1">{tx('Select Training Photos', 'اختيار صور التدريب')}</h6>
                <p className="text-muted small mb-3">
                  {tx('Upload crisp photos captured during your laboratory drill or lecture session (JPG, PNG, WEBP · Max 10MB).', 'ارفع صوراً واضحة التُقطت أثناء التدريب العملي أو المحاضرة (JPG، PNG، WEBP · الحد الأقصى 10 ميجابايت).')}
                </p>

                {!filePreview ? (
                  <label
                    className="border border-2 border-dashed rounded p-5 text-center d-block bg-light"
                    style={{ cursor: 'pointer' }}
                  >
                    <i className="fa-solid fa-images fa-3x text-primary-egsa mb-3 d-block"></i>
                    <h6 className="fw-bold text-dark mb-1">{tx('Choose an image or drag & drop here', 'اختر صورة أو اسحبها وأفلتها هنا')}</h6>
                    <small className="text-muted d-block mb-3">{tx('Supported formats: JPG, PNG, WEBP up to 10MB', 'الصيغ المدعومة: JPG، PNG، WEBP حتى 10 ميجابايت')}</small>
                    <span className="btn btn-outline-primary btn-sm px-3">
                      <i className="fa-solid fa-folder-open me-1"></i> {tx('Browse Files', 'استعراض الملفات')}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                  </label>
                ) : (
                  <div className="card p-3 bg-light border">
                    <div className="row g-3 align-items-center">
                      <div className="col-sm-4 text-center">
                        <img
                          src={filePreview}
                          alt={tx('Upload preview', 'معاينة الرفع')}
                          className="img-fluid rounded border shadow-sm"
                          style={{ maxHeight: '180px', objectFit: 'contain' }}
                        />
                      </div>
                      <div className="col-sm-8">
                        <h6 className="fw-bold text-dark mb-1">{file?.name}</h6>
                        <small className="text-muted d-block mb-2">
                          {tx('Size:', 'الحجم:')} {(file.size / 1024).toFixed(1)} {tx('KB', 'ك.ب')} · {tx('Format:', 'الصيغة:')} {file.type}
                        </small>
                        <span className="badge bg-success-subtle text-success border border-success-subtle mb-3">
                          <i className="fa-solid fa-circle-check me-1"></i> {tx('File Verified', 'تم التحقق من الملف')}
                        </span>
                        <div>
                          <button className="btn btn-outline-danger btn-sm" onClick={handleRemoveFile}>
                            <i className="fa-solid fa-trash me-1"></i> {tx('Remove & Choose Another', 'إزالة واختيار ملف آخر')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: Add Metadata */}
            {step === 3 && (
              <div>
                <h6 className="fw-bold text-dark mb-1">{tx('Media Title & Context', 'عنوان الوسائط والسياق')}</h6>
                <p className="text-muted small mb-3">
                  {tx('Provide descriptive context for the Academy curation team.', 'قدّم سياقاً وصفياً لفريق التحرير والمراجعة بالأكاديمية.')}
                </p>

                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Media Title', 'عنوان الوسائط')} <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={tx('e.g. Cleanroom SMT Soldering Bench Calibration', 'مثال: معايرة طاولة اللحام في الغرفة النظيفة')}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={150}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Caption (Public display caption)', 'التعليق (يُعرض للعامة)')}
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={tx('Short summary highlighting the activity or experiment...', 'ملخص قصير يوضح النشاط أو التجربة...')}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={300}
                  />
                  <small className="text-muted">{tx('Displayed under the image in the official media gallery.', 'يُعرض أسفل الصورة في معرض الوسائط الرسمي.')}</small>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold text-dark">
                    {tx('Technical Description (Optional details for moderation)', 'الوصف التقني (تفاصيل اختيارية للمراجعة)')}
                  </label>
                  <textarea
                    className="form-control"
                    rows="3"
                    placeholder={tx('Provide additional details regarding instruments used, procedures tested, or team members present...', 'أضف تفاصيل إضافية حول الأجهزة المستخدمة أو الإجراءات المختبرة أو أعضاء الفريق المشاركين...')}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={2000}
                  ></textarea>
                </div>
              </div>
            )}

            {/* STEP 4: Preview & Consent */}
            {step === 4 && (
              <div>
                <h6 className="fw-bold text-dark mb-1">{tx('Review & Student Consent', 'المراجعة وموافقة الطالب')}</h6>
                <p className="text-muted small mb-3">
                  {tx('Confirm your submission details before dispatching for review.', 'تأكد من تفاصيل مشاركتك قبل إرسالها للمراجعة.')}
                </p>

                {/* Preview Card */}
                <div className="card border mb-3 overflow-hidden shadow-sm">
                  <div className="row g-0">
                    <div className="col-md-5 bg-black d-flex align-items-center justify-content-center">
                      <img
                        src={filePreview}
                        alt={title}
                        className="img-fluid"
                        style={{ maxHeight: '220px', objectFit: 'contain' }}
                      />
                    </div>
                    <div className="col-md-7 p-3 d-flex flex-column justify-content-between">
                      <div>
                        <span className="badge bg-primary-egsa mb-1">
                          {currentEnrollment?.course?.title || tx('Course', 'المساق')}
                        </span>
                        <h6 className="fw-bold text-dark mb-1">{title}</h6>
                        <small className="text-muted d-block mb-2">
                          {tx('Session #', 'جلسة #')}{fmtNumber(currentSession?.sessionNumber)}: {currentSession?.title}
                        </small>
                        <p className="small text-muted mb-0">{caption || tx('No caption provided.', 'لا يوجد تعليق توضيحي.')}</p>
                      </div>
                      <small className="text-muted pt-2 border-top mt-2">
                        {tx('Status upon submission:', 'الحالة عند الإرسال:')} <span className="badge bg-warning text-dark">{tx('Pending Review', 'قيد المراجعة')}</span>
                      </small>
                    </div>
                  </div>
                </div>

                {/* Institutional Consent Notice */}
                <div className="p-3 bg-light rounded border mb-3">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="consentCheck"
                      checked={consentConfirmed}
                      onChange={(e) => setConsentConfirmed(e.target.checked)}
                    />
                    <label className="form-check-label small text-dark" htmlFor="consentCheck">
                      <strong>{tx('Institutional Publication Consent:', 'الموافقة المؤسسية على النشر:')}</strong>{' '}
                      {tx(
                        'I confirm that this media was taken during an authorized EGSA Space Academy training activity and may be reviewed and curated for publication on official Egyptian Space Agency media channels. Submission does not guarantee public display.',
                        'أقر بأن هذه الوسائط التُقطت خلال نشاط تدريبي معتمد في أكاديمية وكالة الفضاء المصرية، وأوافق على مراجعتها واختيارها للنشر عبر القنوات الإعلامية الرسمية للوكالة. تقديم الوسائط لا يضمن نشرها.'
                      )}
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="modal-footer bg-light border-top justify-content-between py-2 px-3">
            <div>
              {step > 1 && (
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setStep(step - 1)}
                  disabled={loading}
                >
                  <i className={`fa-solid ${isAr ? 'fa-arrow-right' : 'fa-arrow-left'} me-1`}></i> {tx('Back', 'السابق')}
                </button>
              )}
            </div>

            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-sm btn-link text-muted"
                onClick={onClose}
                disabled={loading}
              >
                {tx('Cancel', 'إلغاء')}
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm px-3 fw-semibold"
                  onClick={() => {
                    if (step === 1 && !selectedEnrollmentId) {
                      setError(tx('Please select an enrolled course.', 'يرجى اختيار المساق المسجل به.'));
                      return;
                    }
                    if (step === 2 && !file) {
                      setError(tx('Please select an image file to proceed.', 'يرجى اختيار ملف صورة للمتابعة.'));
                      return;
                    }
                    if (step === 3 && !title.trim()) {
                      setError(tx('Please provide a title for your media.', 'يرجى إدخال عنوان للوسائط.'));
                      return;
                    }
                    setError('');
                    setStep(step + 1);
                  }}
                >
                  {tx('Next', 'التالي')} <i className={`fa-solid ${isAr ? 'fa-arrow-left' : 'fa-arrow-right'} ms-1`}></i>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => handleSubmit(false)}
                    disabled={loading}
                  >
                    {tx('Save as Draft', 'حفظ كمسودة')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm px-3 fw-semibold"
                    onClick={() => handleSubmit(true)}
                    disabled={loading || !consentConfirmed}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" />
                        {tx('Submitting…', 'جاري الإرسال...')}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-paper-plane me-1"></i> {tx('Submit for Review', 'إرسال للمراجعة')}
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
