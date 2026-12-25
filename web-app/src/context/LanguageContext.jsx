import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { PUBLIC_TRANSLATIONS } from '../data/translations';

export const LANG_STORAGE_KEY = 'srividya_public_lang';

export const LANG_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'te', label: 'తెలుగు' },
  { value: 'hi', label: 'हिन्दी' },
];

const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: (text) => text,
  tr: (en) => en,
});

function readStoredLang() {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    if (val === 'en' || val === 'te' || val === 'hi') return val;
  } catch {
    // Ignore storage restriction
  }
  return 'en';
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readStoredLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage restriction
    }
  }, [lang]);

  const setLang = useCallback((nextLang) => {
    if (nextLang === 'en' || nextLang === 'te' || nextLang === 'hi') {
      setLangState(nextLang);
    }
  }, []);

  const t = useCallback(
    (text) => {
      if (lang === 'en' || typeof text !== 'string') return text;
      const normalized = text.replace(/\s+/g, ' ').trim();
      const entry = PUBLIC_TRANSLATIONS[normalized];
      if (entry && entry[lang]) return entry[lang];
      return text;
    },
    [lang]
  );

  const tr = useCallback(
    (en, te, hi) => {
      if (lang === 'te' && te) return te;
      if (lang === 'hi' && hi) return hi;
      return en;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, tr }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
