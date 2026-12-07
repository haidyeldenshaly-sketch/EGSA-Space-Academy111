import styles from './SearchBar.module.css';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function SearchBar({ value, onChange, placeholder }) {
  const { tx } = useI18n();
  return (
    <div className={styles.wrap}>
      <i className={`fa-solid fa-magnifying-glass ${styles.icon}`} aria-hidden="true"></i>
      <input
        type="text"
        className={`form-control ${styles.input}`}
        placeholder={placeholder || tx('Search...', 'بحث...')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
