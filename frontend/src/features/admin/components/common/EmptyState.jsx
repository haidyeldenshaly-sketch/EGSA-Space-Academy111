import styles from './EmptyState.module.css';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function EmptyState({ icon = 'fa-inbox', title, description }) {
  const { tx } = useI18n();
  return (
    <div className={styles.wrap}>
      <div className={styles.icon}><i className={`fa-solid ${icon}`} aria-hidden="true"></i></div>
      <div className={styles.title}>{title || tx('No records found', 'لا توجد سجلات')}</div>
      {description && <div>{description}</div>}
    </div>
  );
}
