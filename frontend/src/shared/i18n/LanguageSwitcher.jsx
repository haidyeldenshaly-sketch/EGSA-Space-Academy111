import React from 'react';
import { useI18n } from './I18nContext';
import s from './LanguageSwitcher.module.css';

/**
 * Reusable bilingual Language Switcher (العربية / English).
 * Variants:
 * - "light": crisp light header toggle (Student Portal)
 * - "dark": aerospace dark topbar toggle (Public, Admin, Instructor)
 * - "pill": compact pill toggle
 */
export default function LanguageSwitcher({ variant = 'light', className = '', compact = false }) {
  const { isAr, toggleLang } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLang}
      className={`${s.btn} ${variant === 'dark' ? s.dark : s.light} ${compact ? s.compact : ''} ${className}`.trim()}
      aria-label={isAr ? 'Switch language to English' : 'التبديل إلى اللغة العربية'}
      title={isAr ? 'English' : 'العربية'}
    >
      <i className="fa-solid fa-globe" aria-hidden="true" />
      <span className={s.label}>{isAr ? 'English' : 'العربية'}</span>
    </button>
  );
}
