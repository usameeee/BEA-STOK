import { useTranslation } from 'react-i18next';

// Compact "from / to" date range shared by the list toolbars.
export function DateRangeFilter({ from, to, onFromChange, onToChange }) {
  const { t } = useTranslation();

  return (
    <div className="toolbar__range">
      <input
        type="date"
        className="field__input toolbar__date"
        value={from}
        max={to || undefined}
        onChange={(event) => onFromChange(event.target.value)}
        aria-label={t('catalog.filters.from')}
        title={t('catalog.filters.from')}
      />
      <span className="toolbar__range-sep" aria-hidden="true">
        –
      </span>
      <input
        type="date"
        className="field__input toolbar__date"
        value={to}
        min={from || undefined}
        onChange={(event) => onToChange(event.target.value)}
        aria-label={t('catalog.filters.to')}
        title={t('catalog.filters.to')}
      />
    </div>
  );
}
