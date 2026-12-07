import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import tr from './locales/tr.json';
import en from './locales/en.json';

export const LANG_STORAGE_KEY = 'akin_lang';

function detectInitialLanguage(): 'tr' | 'en' {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'tr') return saved;
    } catch {
      // Ignore storage access errors
    }
  }
  return 'tr';
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      tr: { translation: tr },
      en: { translation: en },
    },
    lng: detectInitialLanguage(),
    fallbackLng: 'tr',
    interpolation: {
      escapeValue: false,
    },
  });
}

export function setAppLanguage(lang: 'tr' | 'en') {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage access errors
    }
    document.documentElement.lang = lang;
  }
  void i18n.changeLanguage(lang);
}

export default i18n;
