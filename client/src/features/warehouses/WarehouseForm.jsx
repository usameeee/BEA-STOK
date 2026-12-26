import { useTranslation } from 'react-i18next';

import { Field, Select, TextInput } from '../../components/ui/Field.jsx';

export const EMPTY_WAREHOUSE = {
  nameFr: '',
  nameAr: '',
  type: 'main',
  isDefaultReceiving: false,
};

// Shared depot editor used by the Warehouses list and the depot page.
export function WarehouseForm({ draft, setDraft }) {
  const { t } = useTranslation();
  const bind = (key) => (event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }));

  return (
    <div className="form">
      <Field label={t('catalog.warehouses.nameFr')}>
        <TextInput value={draft.nameFr} onChange={bind('nameFr')} required autoFocus />
      </Field>

      <Field label={t('catalog.warehouses.nameAr')}>
        <TextInput value={draft.nameAr} onChange={bind('nameAr')} dir="rtl" />
      </Field>

      <Field label={t('catalog.warehouses.type')}>
        <Select value={draft.type} onChange={bind('type')}>
          <option value="main">{t('catalog.warehouses.type_main')}</option>
          <option value="sales">{t('catalog.warehouses.type_sales')}</option>
        </Select>
      </Field>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={Boolean(draft.isDefaultReceiving)}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, isDefaultReceiving: event.target.checked }))
          }
        />
        <span>{t('catalog.warehouses.defaultReceivingLabel')}</span>
      </label>
    </div>
  );
}
