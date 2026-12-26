import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceMutations } from '../lib/useResource.js';
import { formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { WarehouseForm, EMPTY_WAREHOUSE } from '../features/warehouses/WarehouseForm.jsx';

export default function Warehouses() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const { data: summary, isPending } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.get('/dashboard/summary'),
  });

  const { create, update, remove } = useResourceMutations('warehouses');
  const mutationError = create.error ?? update.error;
  const saving = create.isPending || update.isPending;

  const warehouses = summary?.warehouses ?? [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['warehouses'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
  };

  const openNew = () => {
    create.reset();
    update.reset();
    setDraft({ ...EMPTY_WAREHOUSE });
  };

  const openEdit = (warehouse) => {
    create.reset();
    update.reset();
    setDraft({
      ...EMPTY_WAREHOUSE,
      id: warehouse.id,
      nameFr: warehouse.nameFr ?? '',
      nameAr: warehouse.nameAr ?? '',
      type: warehouse.type ?? 'main',
      isDefaultReceiving: Boolean(warehouse.isDefaultReceiving),
    });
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
    invalidate();
    closeEditor();
  };

  const confirmDelete = async () => {
    await remove.mutateAsync(toDelete.id);
    invalidate();
    setToDelete(null);
  };

  return (
    <>
      <PageHeader
        meta={t('pages.warehouses.meta')}
        title={t('pages.warehouses.title')}
        subtitle={t('pages.warehouses.subtitle')}
        actions={
          <button type="button" className="btn btn--primary" onClick={openNew}>
            <Plus size={15} strokeWidth={2.2} />
            {t('catalog.warehouses.new')}
          </button>
        }
      />

      {isPending ? (
        <p className="table-state">{t('catalog.loading')}</p>
      ) : warehouses.length ? (
        <div className="warehouse-grid">
          {warehouses.map((warehouse) => (
            <article className="warehouse-card" key={warehouse.id}>
              <div className="warehouse-card__head">
                <span className="badge">{t(`catalog.warehouses.type_${warehouse.type}`)}</span>
                {warehouse.isDefaultReceiving ? (
                  <span className="badge badge--ok">{t('catalog.warehouses.defaultYes')}</span>
                ) : null}
              </div>

              <Link className="warehouse-card__body" to={`/warehouses/${warehouse.id}`}>
                <h3 className="warehouse-card__name">{warehouse.nameFr}</h3>
                {warehouse.nameAr ? (
                  <span className="warehouse-card__name-ar" dir="rtl">
                    {warehouse.nameAr}
                  </span>
                ) : null}
              </Link>

              <div className="warehouse-card__stats">
                <div className="warehouse-card__stat">
                  <span className="warehouse-card__stat-value mono">
                    {formatNumber(warehouse.quantity, language)}
                  </span>
                  <span className="warehouse-card__stat-label">{t('catalog.warehouses.units')}</span>
                </div>
                <div className="warehouse-card__stat">
                  <span className="warehouse-card__stat-value mono">
                    {formatNumber(warehouse.skus, language)}
                  </span>
                  <span className="warehouse-card__stat-label">{t('catalog.warehouses.references')}</span>
                </div>
              </div>

              <div className="warehouse-card__foot">
                <Link className="warehouse-card__open" to={`/warehouses/${warehouse.id}`}>
                  {t('catalog.warehouses.open')}
                  <ArrowRight size={14} strokeWidth={2} />
                </Link>
                <div className="row-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn--bare"
                    onClick={() => openEdit(warehouse)}
                    aria-label={t('catalog.actions.edit')}
                  >
                    <Pencil size={15} strokeWidth={1.7} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--bare icon-btn--danger"
                    onClick={() => setToDelete(warehouse)}
                    aria-label={t('catalog.actions.delete')}
                  >
                    <Trash2 size={15} strokeWidth={1.7} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="table-state">{t('catalog.noResults')}</p>
      )}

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
          <form id="warehouse-form" onSubmit={submit}>
            {mutationError ? <p className="form__error">{mutationError.message}</p> : null}
            <WarehouseForm draft={draft} setDraft={setDraft} />
          </form>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
