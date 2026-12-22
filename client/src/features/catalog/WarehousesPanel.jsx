import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import { DataTable } from '../../components/ui/DataTable.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../../components/ui/Field.jsx';
import { useResourceList, useResourceMutations } from '../../lib/useResource.js';

const EMPTY = { nameFr: '', nameAr: '', type: 'main', isDefaultReceiving: false };

export function WarehousesPanel() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const { data: warehouses, isPending } = useResourceList('warehouses');
  const { create, update, remove } = useResourceMutations('warehouses');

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
    {
      key: 'nameFr',
      header: t('catalog.warehouses.nameFr'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.nameFr}</span>
          {row.nameAr ? <span className="cell-sub" dir="rtl">{row.nameAr}</span> : null}
        </div>
      ),
    },
    {
      key: 'type',
      header: t('catalog.warehouses.type'),
      render: (row) => <span className="badge">{t(`catalog.warehouses.type_${row.type}`)}</span>,
    },
    {
      key: 'isDefaultReceiving',
      header: t('catalog.warehouses.defaultReceiving'),
      render: (row) =>
        row.isDefaultReceiving ? (
          <span className="badge badge--ok">{t('catalog.warehouses.defaultYes')}</span>
        ) : (
          <span className="badge">{t('catalog.warehouses.defaultNo')}</span>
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
          <span className="card__title">{t('catalog.warehouses.title')}</span>
          <p className="card__desc">{t('catalog.warehouses.description')}</p>
        </div>
        <button type="button" className="btn" onClick={openNew}>
          <Plus size={15} strokeWidth={2.2} />
          {t('catalog.warehouses.new')}
        </button>
      </div>

      <DataTable
        columns={columns}
        rows={warehouses ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(draft)}
        title={draft?.id ? t('catalog.warehouses.edit') : t('catalog.warehouses.new')}
        onClose={closeEditor}
        footer={
          <>
            <button type="button" className="btn" onClick={closeEditor} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button type="submit" form="warehouse-form" className="btn btn--primary" disabled={saving}>
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {draft ? (
          <form id="warehouse-form" className="form" onSubmit={submit}>
            {mutationError ? <p className="form__error">{mutationError.message}</p> : null}

            <Field label={t('catalog.warehouses.nameFr')}>
              <TextInput
                value={draft.nameFr}
                onChange={(event) => setDraft((prev) => ({ ...prev, nameFr: event.target.value }))}
                required
                autoFocus
              />
            </Field>

            <Field label={t('catalog.warehouses.nameAr')}>
              <TextInput
                value={draft.nameAr}
                onChange={(event) => setDraft((prev) => ({ ...prev, nameAr: event.target.value }))}
                dir="rtl"
              />
            </Field>

            <Field label={t('catalog.warehouses.type')}>
              <Select
                value={draft.type}
                onChange={(event) => setDraft((prev) => ({ ...prev, type: event.target.value }))}
              >
                <option value="main">{t('catalog.warehouses.type_main')}</option>
                <option value="sales">{t('catalog.warehouses.type_sales')}</option>
              </Select>
            </Field>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={draft.isDefaultReceiving}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, isDefaultReceiving: event.target.checked }))
                }
              />
              <span>{t('catalog.warehouses.defaultReceivingLabel')}</span>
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
