import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import { DataTable } from '../../components/ui/DataTable.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Field, TextInput } from '../../components/ui/Field.jsx';
import { useResourceList, useResourceMutations } from '../../lib/useResource.js';

const EMPTY = { code: '', labelFr: '', labelAr: '', isDecimal: false };

export function UnitsPanel() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const { data: units, isPending } = useResourceList('units');
  const { create, update, remove } = useResourceMutations('units');

  const mutationError = create.error ?? update.error;
  const saving = create.isPending || update.isPending;

  const openNew = () => {
    create.reset();
    update.reset();
    setDraft({ ...EMPTY });
  };

  const openEdit = (row) => {
    create.reset();
    update.reset();
    setDraft({ ...EMPTY, ...row });
  };

  const closeEditor = () => {
    create.reset();
    update.reset();
    setDraft(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const { id, ...payload } = draft;
    if (id) {
      await update.mutateAsync({ id, ...payload });
    } else {
      await create.mutateAsync(payload);
    }
    closeEditor();
  };

  const columns = [
    { key: 'code', header: t('catalog.units.code'), render: (row) => <span className="mono">{row.code}</span> },
    { key: 'labelFr', header: t('catalog.units.labelFr') },
    { key: 'labelAr', header: t('catalog.units.labelAr'), render: (row) => <span dir="rtl">{row.labelAr || '—'}</span> },
    {
      key: 'isDecimal',
      header: t('catalog.units.isDecimal'),
      render: (row) => (
        <span className="badge">
          {row.isDecimal ? t('catalog.units.decimalYes') : t('catalog.units.decimalNo')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => (
        <div className="row-actions">
          <button
            type="button"
            className="icon-btn icon-btn--bare"
            onClick={() => openEdit(row)}
            aria-label={t('catalog.actions.edit')}
          >
            <Pencil size={15} strokeWidth={1.7} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--bare icon-btn--danger"
            onClick={() => setToDelete(row)}
            aria-label={t('catalog.actions.delete')}
          >
            <Trash2 size={15} strokeWidth={1.7} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <span className="card__title">{t('catalog.units.title')}</span>
          <p className="card__desc">{t('catalog.units.description')}</p>
        </div>
        <button type="button" className="btn" onClick={openNew}>
          <Plus size={15} strokeWidth={2.2} />
          {t('catalog.units.new')}
        </button>
      </div>

      <DataTable
        columns={columns}
        rows={units ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(draft)}
        title={draft?.id ? t('catalog.units.edit') : t('catalog.units.new')}
        onClose={closeEditor}
        footer={
          <>
            <button type="button" className="btn" onClick={closeEditor} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button type="submit" form="unit-form" className="btn btn--primary" disabled={saving}>
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {draft ? (
          <form id="unit-form" className="form" onSubmit={submit}>
            {mutationError ? <p className="form__error">{mutationError.message}</p> : null}

            <Field label={t('catalog.units.code')} hint={t('catalog.units.codeHint')}>
              <TextInput
                value={draft.code}
                onChange={(event) => setDraft((prev) => ({ ...prev, code: event.target.value }))}
                className="mono"
                required
                autoFocus
              />
            </Field>

            <div className="form-grid">
              <Field label={t('catalog.units.labelFr')}>
                <TextInput
                  value={draft.labelFr}
                  onChange={(event) => setDraft((prev) => ({ ...prev, labelFr: event.target.value }))}
                  required
                />
              </Field>
              <Field label={t('catalog.units.labelAr')}>
                <TextInput
                  value={draft.labelAr}
                  onChange={(event) => setDraft((prev) => ({ ...prev, labelAr: event.target.value }))}
                  dir="rtl"
                />
              </Field>
            </div>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={draft.isDecimal}
                onChange={(event) => setDraft((prev) => ({ ...prev, isDecimal: event.target.checked }))}
              />
              <span>{t('catalog.units.isDecimalLabel')}</span>
            </label>
          </form>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        busy={remove.isPending}
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
