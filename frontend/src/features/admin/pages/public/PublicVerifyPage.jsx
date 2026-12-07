import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingState from '../../components/common/LoadingState';
import certificateService from '../../services/api/certificateService';
import { CERTIFICATE_STATUS } from '../../constants/statuses';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import LanguageSwitcher from '../../../../shared/i18n/LanguageSwitcher.jsx';
import styles from './PublicVerifyPage.module.css';

export default function PublicVerifyPage() {
  const { tx, fmtDate } = useI18n();
  const { token: pathToken } = useParams();
  const [searchParams] = useSearchParams();
  const queryToken = searchParams.get('token');

  const initialInput = pathToken || queryToken || '';
  const [inputVal, setInputVal] = useState(initialInput);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const executeVerification = async (tokenOrSerial) => {
    if (!tokenOrSerial || !tokenOrSerial.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await certificateService.verifyCertificate(tokenOrSerial.trim());
      setResult(data);
    } catch (err) {
      setError(err.message || tx('Verification lookup failed. Please check the code.', 'تعذر التحقق من الشهادة. يرجى مراجعة الرمز.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialInput) {
      executeVerification(initialInput);
    }
  }, [initialInput]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputVal.trim()) {
      executeVerification(inputVal.trim());
    }
  };

  const divLabel = (d) => {
    if (d === 'PRE_UNIVERSITY') return tx('Pre-University', 'ما قبل الجامعي');
    if (d === 'UNIVERSITY') return tx('University', 'الجامعي');
    return d?.replace('_', ' ') || '—';
  };

  return (
    <div className={styles.container}>
      <div className="d-flex justify-content-end mb-2" style={{ maxWidth: 720, width: '100%' }}>
        <LanguageSwitcher variant="light" />
      </div>
      <div className={styles.header}>
        <div className={styles.brandLogo}>
          <i className="fa-solid fa-satellite"></i>
        </div>
        <h1 className={styles.title}>{tx('Official Credential Verification', 'التحقق الرسمي من الشهادات')}</h1>
        <p className={styles.subtitle}>
          {tx('Egyptian Space Agency Academy • Institutional Certificate Registry', 'أكاديمية وكالة الفضاء المصرية • سجل الشهادات المؤسسي')}
        </p>
      </div>

      <div className={styles.card}>
        <form onSubmit={handleSubmit} className={styles.searchForm}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder={tx('Enter Verification Token or Serial Number (e.g. CERT-PRE-2026-000001)...', 'أدخل رمز التحقق أو الرقم التسلسلي (مثال: CERT-PRE-2026-000001)...')}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            id="input-public-verify"
          />
          <button type="submit" className={styles.verifyBtn} disabled={loading || !inputVal.trim()} id="btn-public-verify">
            {loading ? tx('Verifying...', 'جاري التحقق...') : tx('Verify Credential', 'التحقق من الشهادة')}
          </button>
        </form>

        {loading && <LoadingState message={tx('Querying tamper-evident certificate registry...', 'جاري البحث في سجل الشهادات الموثق...')} />}

        {error && <div className="alert alert-danger p-3 mb-3">{error}</div>}

        {result && (
          <div>
            {result.found === false ? (
              <div className={styles.notFoundBadge} id="verification-not-found">
                <i className="fa-solid fa-triangle-exclamation fa-2x"></i>
                <div>
                  <div className="fw-bold">{tx('No Certificate Found', 'لم يتم العثور على شهادة')}</div>
                  <div className="small">
                    {result.message || tx('No official credential was found matching this code.', 'لم يتم العثور على شهادة رسمية مطابقة لهذا الرمز.')}
                  </div>
                </div>
              </div>
            ) : result.status === CERTIFICATE_STATUS.REVOKED ? (
              <div id="verification-result-revoked">
                <div className={styles.revokedBadge}>
                  <i className="fa-solid fa-ban fa-2x"></i>
                  <div>
                    <div className="fw-bold fs-5">{tx('CERTIFICATE REVOKED', 'شهادة ملغاة')}</div>
                    <div className="small">
                      {tx('This institutional certificate was officially REVOKED and is no longer valid.', 'تم إلغاء هذه الشهادة المؤسسية رسمياً ولم تعد سارية المفعول.')}
                    </div>
                  </div>
                </div>

                <div className={styles.resultGrid}>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Recipient', 'المستفيد')}</span>
                    <span className={styles.resultValue}>{result.studentName}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Program', 'البرنامج')}</span>
                    <span className={styles.resultValue}>{result.program?.title}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Serial Number', 'الرقم التسلسلي')}</span>
                    <span className="font-monospace fw-bold text-danger">{result.serialNumber}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Revocation Date', 'تاريخ الإلغاء')}</span>
                    <span className="text-danger fw-bold">
                      {fmtDate(result.revokedAt)}
                    </span>
                  </div>
                </div>

                {result.revocationReason && (
                  <div className="alert alert-danger py-2 small mt-3">
                    <strong>{tx('Official Revocation Reason:', 'سبب الإلغاء الرسمي:')}</strong> {result.revocationReason}
                  </div>
                )}
              </div>
            ) : (
              <div id="verification-result-valid">
                <div className={styles.validBadge}>
                  <i className="fa-solid fa-circle-check fa-2x"></i>
                  <div>
                    <div className="fw-bold fs-5">{tx('AUTHENTIC CREDENTIAL VERIFIED', 'تم التحقق من صحة الشهادة')}</div>
                    <div className="small">
                      {tx('Officially issued and registered by the Egyptian Space Agency Academy.', 'صادرة ومسجلة رسمياً لدى أكاديمية وكالة الفضاء المصرية.')}
                    </div>
                  </div>
                </div>

                <div className={styles.resultGrid}>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Student Name', 'اسم الطالب')}</span>
                    <span className={styles.resultValue} id="verify-student-name">{result.studentName}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Program', 'البرنامج')}</span>
                    <span className={styles.resultValue} id="verify-program-title">{result.program?.title}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Division', 'القسم')}</span>
                    <span className={styles.resultValue} id="verify-division">{divLabel(result.division)}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Cohort Identifier', 'معرّف الدفعة')}</span>
                    <span className={styles.resultValue} id="verify-cohort">{result.cohortNumber}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Serial Number', 'الرقم التسلسلي')}</span>
                    <span className="font-monospace fw-bold text-primary" id="verify-serial">{result.serialNumber}</span>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.resultLabel}>{tx('Issue Date', 'تاريخ الإصدار')}</span>
                    <span className={styles.resultValue} id="verify-date">
                      {fmtDate(result.issuedAt)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 d-flex justify-content-between align-items-center bg-light p-2 rounded border small">
                  <span className="text-muted">{tx('Credential Status:', 'حالة الشهادة:')}</span>
                  <StatusBadge status={result.status} />
                </div>
              </div>
            )}
          </div>
        )}

        <div className={styles.footerNote}>
          {tx(
            'This public registry confirms credential authenticity and awards without disclosing sensitive personal records, grades, or internal institutional identifiers.',
            'يؤكد هذا السجل العام صحة الشهادات والجوائز دون الكشف عن السجلات الشخصية الحساسة أو الدرجات أو المعرّفات المؤسسية الداخلية.'
          )}
          <div className="mt-2">
            <Link to="/login" className="text-decoration-none text-primary">
              <i className="fa-solid fa-lock me-1"></i> {tx('Authorized ESA Portal Login', 'تسجيل الدخول لبوابة الوكالة')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
