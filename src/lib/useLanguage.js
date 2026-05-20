import { useState, useCallback } from 'react';
import { createT } from './i18n';

export function useLanguage() {
  const [lang, setLang] = useState(() => localStorage.getItem('interlag_lang') || 'fr');

  const toggleLang = useCallback(() => {
    setLang(prev => {
      const next = prev === 'fr' ? 'en' : 'fr';
      localStorage.setItem('interlag_lang', next);
      return next;
    });
  }, []);

  const t = createT(lang);
  return { lang, toggleLang, t };
}