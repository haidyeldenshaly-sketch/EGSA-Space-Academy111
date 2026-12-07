import styles from './ErrorState.module.css';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function ErrorState({ message, onRetry }) {
  const { tx } = useI18n();
  return (
    <div className={styles.wrap}>
      <div className={styles.icon}><i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></div>
      <div className={styles.message}>{message || tx('Something went wrong.', 'حدث خطأ ما.')}</div>
      {onRetry && (
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onRetry}>
          {tx('Try again', 'إعادة المحاولة')}
        </button>
      )}
    </div>
  );
}
