import { Link } from 'react-router-dom';
import { useI18n } from '../../../shared/i18n/I18nContext.jsx';

export default function UnauthorizedPage() {
  const { tx } = useI18n();
  return (
    <div className="d-flex flex-column align-items-center justify-content-center text-center" style={{ minHeight: '70vh' }}>
      <i className="fa-solid fa-lock mb-3" style={{ fontSize: '2.5rem', color: 'var(--esa-danger)' }}></i>
      <h1 className="h4 mb-2">{tx('Access denied', 'تم رفض الوصول')}</h1>
      <p className="esa-text-muted mb-3">{tx('You do not have permission to view this page.', 'ليس لديك صلاحية لعرض هذه الصفحة.')}</p>
      <Link to="/" className="btn btn-primary btn-sm">{tx('Return home', 'العودة للرئيسية')}</Link>
    </div>
  );
}
