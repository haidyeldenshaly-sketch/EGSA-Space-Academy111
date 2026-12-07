import { Link } from 'react-router-dom';
import { useI18n } from '../../../shared/i18n/I18nContext.jsx';

export default function NotFoundPage() {
  const { tx } = useI18n();
  return (
    <div className="d-flex flex-column align-items-center justify-content-center text-center" style={{ minHeight: '70vh' }}>
      <i className="fa-solid fa-satellite-dish mb-3" style={{ fontSize: '2.5rem', color: 'var(--esa-text-muted)' }}></i>
      <h1 className="h4 mb-2">{tx('Page not found', 'الصفحة غير موجودة')}</h1>
      <p className="esa-text-muted mb-3">{tx("The page you're looking for doesn't exist.", 'الصفحة التي تبحث عنها غير موجودة.')}</p>
      <Link to="/" className="btn btn-primary btn-sm">{tx('Return home', 'العودة للرئيسية')}</Link>
    </div>
  );
}
