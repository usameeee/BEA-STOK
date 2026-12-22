const LOCALES = {
  fr: 'fr-FR',
  ar: 'ar-MR-u-nu-latn', // Arabic locale, Latin digits (accounting-friendly).
};

function localeFor(language) {
  return LOCALES[language] ?? LOCALES.fr;
}

export function formatNumber(value, language = 'fr') {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';

  return new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 2 }).format(number);
}

export function formatMoney(value, currency, language = 'fr') {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';

  return new Intl.NumberFormat(localeFor(language), {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(number);
}

export function formatDateTime(value, language = 'fr') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(localeFor(language), {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}
