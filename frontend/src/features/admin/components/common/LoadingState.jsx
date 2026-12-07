import styles from './LoadingState.module.css';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function LoadingState({ message, fullPage = false }) {
  const { tx } = useI18n();
  return (
    <div className={`${styles.wrap} ${fullPage ? styles.fullPage : ''}`}>
      <div className="spinner-border text-primary mb-2" role="status" aria-hidden="true"></div>
      <div>{message || tx('Loading...', 'جارٍ التحميل...')}</div>
    </div>
  );
}
