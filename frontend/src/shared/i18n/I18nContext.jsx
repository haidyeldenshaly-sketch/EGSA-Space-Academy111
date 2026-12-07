import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import ltrCss from 'bootstrap/dist/css/bootstrap.min.css?url';
import rtlCss from 'bootstrap/dist/css/bootstrap.rtl.min.css?url';
import en from './translations/en';
import ar from './translations/ar';

const STORAGE_KEY = 'egsa_lang';
const I18nContext = createContext(null);
const DICT = { en, ar };

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  return String(path)
    .split('.')
    .reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

function interpolate(str, params) {
  if (typeof str !== 'string' || !params || typeof params !== 'object') return str;
  return str.replace(/\{(\w+)\}/g, (_m, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
}

function applyDocumentLanguage(lang) {
  const safeLang = lang === 'ar' ? 'ar' : 'en';
  const dir = safeLang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = safeLang;
  document.documentElement.dir = dir;
  document.documentElement.dataset.themeLang = safeLang;

  let link = document.getElementById('bootstrap-css');
  if (!link) {
    link = document.createElement('link');
    link.id = 'bootstrap-css';
    link.rel = 'stylesheet';
    document.head.prepend(link);
  }
  const href = dir === 'rtl' ? rtlCss : ltrCss;
  if (link.getAttribute('href') !== href) {
    link.setAttribute('href', href);
  }
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    applyDocumentLanguage(lang);
  }, [lang]);

  // Keep multiple tabs / sibling hooks synchronized via storage and custom event
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        const next = e.newValue === 'ar' ? 'ar' : 'en';
        setLangState(next);
      }
    };
    const onCustom = (e) => {
      const next = e.detail === 'ar' ? 'ar' : 'en';
      setLangState(next);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('egsa_lang_change', onCustom);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('egsa_lang_change', onCustom);
    };
  }, []);

  const setLang = useCallback((next) => {
    const valid = next === 'ar' ? 'ar' : 'en';
    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch {}
    setLangState(valid);
    applyDocumentLanguage(valid);
    window.dispatchEvent(new CustomEvent('egsa_lang_change', { detail: valid }));
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'ar' : 'en');
  }, [lang, setLang]);

  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';

  const t = useCallback(
    (key, fallbackOrParams, maybeParams) => {
      const params =
        typeof fallbackOrParams === 'object' && fallbackOrParams !== null
          ? fallbackOrParams
          : maybeParams;
      const fallback = typeof fallbackOrParams === 'string' ? fallbackOrParams : undefined;
      const raw = getByPath(DICT[lang], key) ?? getByPath(DICT.en, key) ?? fallback ?? key;
      return interpolate(raw, params);
    },
    [lang]
  );

  // Bilingual inline helper for UI chrome where dictionaries haven't extracted every label
  const tx = useCallback(
    (enText, arText, params) => {
      const chosen = lang === 'ar' ? (arText ?? enText) : enText;
      return interpolate(chosen, params);
    },
    [lang]
  );

  const fmtDate = useCallback(
    (dt, opts = {}) => {
      if (!dt) return '—';
      try {
        return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          ...opts,
        }).format(new Date(dt));
      } catch {
        return '—';
      }
    },
    [isAr]
  );

  const fmtDateTime = useCallback(
    (dt, opts = {}) => {
      if (!dt) return '—';
      try {
        return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
          ...opts,
        }).format(new Date(dt));
      } catch {
        return '—';
      }
    },
    [isAr]
  );

  const fmtNumber = useCallback(
    (num) => {
      if (num === null || num === undefined || Number.isNaN(Number(num))) return '—';
      try {
        return new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US').format(Number(num));
      } catch {
        return String(num);
      }
    },
    [isAr]
  );

  const fmtCurrency = useCallback(
    (amount, currency = 'EGP') => {
      if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
      try {
        return new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', {
          style: 'currency',
          currency,
          maximumFractionDigits: 0,
        }).format(Number(amount));
      } catch {
        return `${amount} ${currency}`;
      }
    },
    [isAr]
  );

  const value = useMemo(
    () => ({
      lang,
      dir,
      isAr,
      setLang,
      toggleLang,
      t,
      tx,
      fmtDate,
      fmtDateTime,
      fmtNumber,
      fmtCurrency,
    }),
    [lang, dir, isAr, setLang, toggleLang, t, tx, fmtDate, fmtDateTime, fmtNumber, fmtCurrency]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: 'en',
      dir: 'ltr',
      isAr: false,
      setLang: () => {},
      toggleLang: () => {},
      t: (k, fb) => (typeof fb === 'string' ? fb : k),
      tx: (enText) => enText,
      fmtDate: (d) => (d ? new Date(d).toLocaleDateString() : '—'),
      fmtDateTime: (d) => (d ? new Date(d).toLocaleString() : '—'),
      fmtNumber: (n) => String(n ?? '—'),
      fmtCurrency: (n, c = 'EGP') => `${n ?? '—'} ${c}`,
    };
  }
  return ctx;
}
