import { createContext, useCallback, useContext, useMemo } from 'react';
import en from './en.js';
import ar from './ar.js';
import { useI18n as useGlobalI18n } from '../../../shared/i18n/I18nContext.jsx';

const dict = { en, ar };
const I18nCtx = createContext(null);
const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);

export function I18nProvider({ children }) {
  const global = useGlobalI18n();
  const lang = global.lang;
  const setLang = global.setLang;

  const t = useCallback(
    (key, fallback) => get(dict[lang], key) ?? get(dict.en, key) ?? fallback ?? key,
    [lang]
  );

  const fmtDate = useCallback(
    (d, opts) =>
      d
        ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
            dateStyle: 'medium',
            timeZone: 'UTC',
            ...opts,
          }).format(new Date(d))
        : '—',
    [lang]
  );

  const fmtDateTime = useCallback(
    (d) =>
      d
        ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(d))
        : '—',
    [lang]
  );

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      tx: global.tx,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      isAr: lang === 'ar',
      fmtDate,
      fmtDateTime,
    }),
    [lang, setLang, t, global.tx, fmtDate, fmtDateTime]
  );

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);
