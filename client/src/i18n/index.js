import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import fr from './locales/fr.json';
import ar from './locales/ar.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'fr', short: 'FR', label: 'Français', dir: 'ltr' },
  { code: 'ar', short: 'AR', label: 'العربية', dir: 'rtl' },
];

const RTL_LANGUAGES = ['ar'];

export function getDirection(language) {
  return RTL_LANGUAGES.some((code) => language?.startsWith(code)) ? 'rtl' : 'ltr';
}

function applyDocumentLanguage(language) {
  const normalized = RTL_LANGUAGES.some((code) => language?.startsWith(code)) ? 'ar' : 'fr';
  document.documentElement.lang = normalized;
  document.documentElement.dir = getDirection(normalized);
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      ar: { translation: ar },
    },
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'ar'],
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'bea-stok.lang',
      caches: ['localStorage'],
    },
    react: { useSuspense: false },
  });

i18n.on('languageChanged', applyDocumentLanguage);
applyDocumentLanguage(i18n.resolvedLanguage ?? i18n.language ?? 'fr');

export default i18n;
