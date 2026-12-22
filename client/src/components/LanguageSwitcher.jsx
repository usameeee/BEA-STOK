import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES } from '../i18n/index.js';

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const current = i18n.resolvedLanguage?.startsWith('ar') ? 'ar' : 'fr';

  return (
    <div className="segmented" role="group" aria-label={t('common.language')}>
      {SUPPORTED_LANGUAGES.map((language) => (
        <button
          key={language.code}
          type="button"
          className={current === language.code ? 'is-active' : ''}
          aria-pressed={current === language.code}
          title={language.label}
          onClick={() => i18n.changeLanguage(language.code)}
        >
          {language.short}
        </button>
      ))}
    </div>
  );
}
