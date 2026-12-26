import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, Ban, Eye, Pencil, Trash2 } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceList } from '../lib/useResource.js';
import { formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { WarehouseForm } from '../features/warehouses/WarehouseForm.jsx';
import {
  MOVEMENT_STATUS_CLASS,
  MOVEMENT_TYPE_CLASS,
  SYSTEM_SOURCES,
} from '../features/movements/constants.js';
import { MovementDetail } from '../features/movements/MovementDetail.jsx';
import {
  MovementForm,
  draftIsComplete,
  draftToPayload,
  newMovementDraft,
} from '../features/movements/MovementForm.jsx';

export default function WarehouseDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('stock');
  const [formDraft, setFormDraft] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [viewId, setViewId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const warehouseQuery = useQuery({
    queryKey: ['warehouses', 'detail', id],
    queryFn: () => api.get(`/warehouses/${id}`),
    select: (data) => data.item,
    enabled: Boolean(id),
  });
  const warehouse = warehouseQuery.data;

  const { data: stock, isPending: stockPending } = useResourceList('stock', { warehouse: id });
  const { data: movements, isPending: movementsPending } = useResourceList('movements', { warehouse: id });
  const { data: warehouses } = useResourceList('warehouses');
  const { data: products } = useResourceList('products');
  const { data: orders } = useResourceList('orders');
  const { data: customers } = useResourceList('customers');

  const invalidateMovements = () => {
    queryClient.invalidateQueries({ queryKey: ['movements'] });
    queryClient.invalidateQueries({ queryKey: ['stock'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
  };

  const createMovement = useMutation({
    mutationFn: (body) => api.post('/movements', body),
    meta: { successMessage: t('catalog.toast.movementCreated') },
    onSuccess: invalidateMovements,
  });

  const cancelMovement = useMutation({
    mutationFn: (id) => api.post(`/movements/${id}/cancel`),
    meta: { successMessage: t('catalog.toast.movementCancelled') },
    onSuccess: invalidateMovements,
  });

  const removeMovement = useMutation({
    mutationFn: (id) => api.delete(`/movements/${id}`),
    meta: { successMessage: t('catalog.toast.movementDeleted') },
    onSuccess: invalidateMovements,
  });

  const confirmCancel = async () => {
    if (cancelMovement.isPending) return;
    await cancelMovement.mutateAsync(cancelTarget.id);
    setCancelTarget(null);
  };

  const confirmDelete = async () => {
    if (removeMovement.isPending) return;
    await removeMovement.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const updateWarehouse = useMutation({
    mutationFn: ({ id: warehouseId, ...body }) => api.patch(`/warehouses/${warehouseId}`, body),
    meta: { successMessage: t('catalog.toast.updated') },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
    },
  });

  const openBon = (type) => {
    createMovement.reset();
    setFormDraft({ ...newMovementDraft(), type, source: 'adjustment', warehouse: id });
  };

  const closeBon = () => {
    createMovement.reset();
    setFormDraft(null);
  };

  const submitBon = async (event) => {
    event.preventDefault();
    await createMovement.mutateAsync(draftToPayload(formDraft));
    closeBon();
  };

  const openEdit = () => {
    updateWarehouse.reset();
    setEditDraft({
      id: warehouse.id,
      nameFr: warehouse.nameFr ?? '',
      nameAr: warehouse.nameAr ?? '',
      type: warehouse.type ?? 'main',
      isDefaultReceiving: Boolean(warehouse.isDefaultReceiving),
    });
  };

  const submitEdit = async (event) => {
    event.preventDefault();
    await updateWarehouse.mutateAsync(editDraft);
    setEditDraft(null);
  };

  const stockRows = stock ?? [];
  const movementRows = movements ?? [];
  const totalUnits = stockRows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);

  const stockColumns = [
    {
      key: 'product',
      header: t('catalog.stock.product'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.product?.nameFr ?? '—'}</span>
          {row.product?.sku ? <span className="cell-sub mono">{row.product.sku}</span> : null}
        </div>
      ),
    },
    {
      key: 'unit',
      header: t('catalog.stock.unit'),
      render: (row) => <span className="mono">{row.product?.unit?.code ?? '—'}</span>,
    },
    {
      key: 'quantity',
      header: t('catalog.stock.quantity'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.quantity, language)}</span>,
    },
  ];

  const movementColumns = [
    {
      key: 'documentNumber',
      header: t('catalog.movements.number'),
      render: (row) => <span className="mono">{row.documentNumber}</span>,
    },
    {
      key: 'type',
      header: t('catalog.movements.type'),
      render: (row) => (
        <span className={`badge ${MOVEMENT_TYPE_CLASS[row.type] ?? ''}`}>
          {t(`catalog.movements.type_${row.type}`)}
        </span>
      ),
    },
    {
      key: 'source',
      header: t('catalog.movements.source'),
      render: (row) => <span className="cell-sub">{t(`catalog.movements.source_${row.source}`)}</span>,
    },
    {
      key: 'date',
      header: t('catalog.movements.date'),
      render: (row) => <span className="mono cell-sub">{String(row.date ?? '').slice(0, 10)}</span>,
    },
    {
      key: 'quantity',
      header: t('catalog.movements.quantity'),
      align: 'end',
      render: (row) => (
        <span className="mono">
          {formatNumber(
            (row.items ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
            language,
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${MOVEMENT_STATUS_CLASS[row.status] ?? ''}`}>
          {t(`catalog.movements.status_${row.status}`)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => {
        const system = SYSTEM_SOURCES.includes(row.source);
        return (
          <div className="row-actions">
            <button
              type="button"
              className="icon-btn icon-btn--bare"
              onClick={() => setViewId(row.id)}
              aria-label={t('catalog.movements.view')}
            >
              <Eye size={15} strokeWidth={1.7} />
            </button>
            {!system && row.status === 'active' ? (
              <button
                type="button"
                className="icon-btn icon-btn--bare icon-btn--danger"
                onClick={() => setCancelTarget(row)}
                aria-label={t('catalog.movements.cancelMovement')}
              >
                <Ban size={15} strokeWidth={1.7} />
              </button>
            ) : null}
            <button
              type="button"
              className="icon-btn icon-btn--bare icon-btn--danger"
              onClick={() => setDeleteTarget(row)}
              aria-label={t('catalog.actions.delete')}
            >
              <Trash2 size={15} strokeWidth={1.7} />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <Link to="/warehouses" className="link-back">
        <ArrowLeft size={15} strokeWidth={1.9} />
        {t('catalog.warehouses.back')}
      </Link>

      {warehouse ? (
        <PageHeader
          meta={t(`catalog.warehouses.type_${warehouse.type}`)}
          title={warehouse.nameFr}
          subtitle={warehouse.nameAr || undefined}
          actions={
            <div className="header-actions">
              <button type="button" className="btn btn--sm" onClick={openEdit}>
                <Pencil size={14} strokeWidth={1.8} />
                {t('catalog.actions.edit')}
              </button>
              <button type="button" className="btn btn--sm" onClick={() => openBon('ENTRY')}>
                <ArrowDownToLine size={14} strokeWidth={1.9} />
                {t('catalog.movements.newEntry')}
              </button>
              <button type="button" className="btn btn--sm btn--primary" onClick={() => openBon('EXIT')}>
                <ArrowUpFromLine size={14} strokeWidth={1.9} />
                {t('catalog.movements.newExit')}
              </button>
            </div>
          }
        />
      ) : warehouseQuery.isError ? (
        <p className="form__error">{warehouseQuery.error.message}</p>
      ) : (
        <p className="table-state">{t('catalog.loading')}</p>
      )}

      {warehouse ? (
        <div className="summary">
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.warehouses.units')}</div>
            <div className="summary__value mono">{formatNumber(totalUnits, language)}</div>
          </div>
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.warehouses.references')}</div>
            <div className="summary__value mono">{formatNumber(stockRows.length, language)}</div>
          </div>
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.warehouses.defaultReceiving')}</div>
            <div className="summary__value">
              <span className={`badge${warehouse.isDefaultReceiving ? ' badge--ok' : ''}`}>
                {warehouse.isDefaultReceiving
                  ? t('catalog.warehouses.defaultYes')
                  : t('catalog.warehouses.defaultNo')}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="toolbar">
        <div className="segmented" role="group">
          <button type="button" className={tab === 'stock' ? 'is-active' : undefined} onClick={() => setTab('stock')}>
            {t('catalog.warehouses.tabStock')}
          </button>
          <button
            type="button"
            className={tab === 'movements' ? 'is-active' : undefined}
            onClick={() => setTab('movements')}
          >
            {t('catalog.warehouses.tabMovements')}
          </button>
        </div>
        <span className="toolbar__count">
          {tab === 'stock'
            ? t('catalog.count', { count: stockRows.length })
            : t('catalog.count', { count: movementRows.length })}
        </span>
      </div>

      {tab === 'stock' ? (
        <DataTable
          columns={stockColumns}
          rows={stockRows}
          empty={stockPending ? t('catalog.loading') : t('catalog.stock.empty')}
        />
      ) : (
        <DataTable
          columns={movementColumns}
          rows={movementRows}
          empty={movementsPending ? t('catalog.loading') : t('catalog.movements.summaryEmpty')}
        />
      )}

      <Modal
        open={Boolean(formDraft)}
        size="lg"
        title={t('catalog.movements.new')}
        subtitle={t('catalog.movements.requiredHint')}
        onClose={closeBon}
        footer={
          <>
            <button type="button" className="btn" onClick={closeBon} disabled={createMovement.isPending}>
              {t('catalog.actions.cancel')}
            </button>
            <button
              type="submit"
              form="warehouse-bon-form"
              className="btn btn--primary"
              disabled={createMovement.isPending || !formDraft || !draftIsComplete(formDraft)}
            >
              {createMovement.isPending ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        <form id="warehouse-bon-form" onSubmit={submitBon}>
          {createMovement.error ? <p className="form__error">{createMovement.error.message}</p> : null}
          {formDraft ? (
            <MovementForm
              draft={formDraft}
              setDraft={setFormDraft}
              warehouses={warehouses}
              products={products}
              orders={orders}
              customers={customers}
              lockWarehouse
            />
          ) : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(editDraft)}
        title={t('catalog.warehouses.edit')}
        onClose={() => setEditDraft(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditDraft(null)} disabled={updateWarehouse.isPending}>
              {t('catalog.actions.cancel')}
            </button>
            <button
              type="submit"
              form="warehouse-edit-form"
              className="btn btn--primary"
              disabled={updateWarehouse.isPending}
            >
              {updateWarehouse.isPending ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {editDraft ? (
          <form id="warehouse-edit-form" onSubmit={submitEdit}>
            {updateWarehouse.error ? <p className="form__error">{updateWarehouse.error.message}</p> : null}
            <WarehouseForm draft={editDraft} setDraft={setEditDraft} />
          </form>
        ) : null}
      </Modal>

      <MovementDetail movementId={viewId} onClose={() => setViewId(null)} language={language} />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        busy={cancelMovement.isPending}
        title={t('catalog.movements.cancelTitle')}
        message={t('catalog.movements.cancelMessage')}
        confirmLabel={t('catalog.movements.cancelMovement')}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        busy={removeMovement.isPending}
        title={t('catalog.movements.deleteTitle')}
        message={t('catalog.movements.deleteMessage')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
