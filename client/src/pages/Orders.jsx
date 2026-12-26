import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceList } from '../lib/useResource.js';
import { formatMoney, formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { DateRangeFilter } from '../components/ui/DateRangeFilter.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { ORDER_STATUS_CLASS } from '../features/orders/constants.js';
import { OrderDetail } from '../features/orders/OrderDetail.jsx';
import { OrderForm, draftIsComplete, draftToPayload, newOrderDraft, orderToDraft } from '../features/orders/OrderForm.jsx';

export default function Orders() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [formDraft, setFormDraft] = useState(null);
  const [viewId, setViewId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: orders, isPending } = useResourceList('orders', { search, from, to });
  const { data: suppliers } = useResourceList('suppliers');
  const { data: products } = useResourceList('products');
  const { data: units } = useResourceList('units');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['orders'] });

  const createOrder = useMutation({
    mutationFn: (body) => api.post('/orders', body),
    meta: { successMessage: t('catalog.toast.orderCreated') },
    onSuccess: invalidate,
  });
  const updateOrder = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/orders/${id}`, body),
    meta: { successMessage: t('catalog.toast.orderUpdated') },
    onSuccess: invalidate,
  });
  const cancelOrder = useMutation({
    mutationFn: (id) => api.post(`/orders/${id}/cancel`),
    meta: { successMessage: t('catalog.toast.orderCancelled') },
    onSuccess: invalidate,
  });
  const removeOrder = useMutation({
    mutationFn: (id) => api.delete(`/orders/${id}`),
    meta: { successMessage: t('catalog.toast.orderDeleted') },
    onSuccess: invalidate,
  });

  const saving = createOrder.isPending || updateOrder.isPending;
  const mutationError = createOrder.error ?? updateOrder.error;

  const openNew = () => {
    createOrder.reset();
    updateOrder.reset();
    setFormDraft(newOrderDraft());
  };

  const openEdit = (row) => {
    createOrder.reset();
    updateOrder.reset();
    setFormDraft(orderToDraft(row));
  };

  const closeForm = () => {
    createOrder.reset();
    updateOrder.reset();
    setFormDraft(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = draftToPayload(formDraft);
    if (formDraft.id) {
      await updateOrder.mutateAsync({ id: formDraft.id, ...payload });
    } else {
      await createOrder.mutateAsync(payload);
    }
    closeForm();
  };

  const confirmCancel = async () => {
    await cancelOrder.mutateAsync(cancelTarget.id);
    setCancelTarget(null);
  };

  const confirmDelete = async () => {
    await removeOrder.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const columns = [
    {
      key: 'orderNumber',
      header: t('catalog.orders.number'),
      render: (row) => <span className="mono">{row.orderNumber}</span>,
    },
    {
      key: 'supplier',
      header: t('catalog.orders.supplier'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.supplier?.name ?? '—'}</span>
          <span className="cell-sub mono">{String(row.orderDate ?? '').slice(0, 10)}</span>
        </div>
      ),
    },
    {
      key: 'total',
      header: t('catalog.orders.total'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.totalCNY, 'CNY', language)}</span>,
    },
    {
      key: 'remaining',
      header: t('catalog.orders.remaining'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.remainingCNY, 'CNY', language)}</span>,
    },
    {
      key: 'averageRate',
      header: t('catalog.orders.averageRate'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.averageRate, language)}</span>,
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${ORDER_STATUS_CLASS[row.status] ?? ''}`}>
          {t(`catalog.orders.status_${row.status}`)}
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
            onClick={() => setViewId(row.id)}
            aria-label={t('catalog.orders.view')}
          >
            <Eye size={15} strokeWidth={1.7} />
          </button>
          {row.status !== 'cancelled' ? (
            <button
              type="button"
              className="icon-btn icon-btn--bare"
              onClick={() => openEdit(row)}
              aria-label={t('catalog.actions.edit')}
            >
              <Pencil size={15} strokeWidth={1.7} />
            </button>
          ) : null}
          {row.status !== 'cancelled' ? (
            <button
              type="button"
              className="icon-btn icon-btn--bare icon-btn--danger"
              onClick={() => setCancelTarget(row)}
              aria-label={t('catalog.orders.cancelOrder')}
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
      ),
    },
  ];

  return (
    <>
      <PageHeader
        meta={t('pages.orders.meta')}
        title={t('pages.orders.title')}
        subtitle={t('pages.orders.subtitle')}
        actions={
          <button type="button" className="btn btn--primary" onClick={openNew}>
            <Plus size={15} strokeWidth={2.2} />
            {t('catalog.orders.new')}
          </button>
        }
      />

      <div className="toolbar">
        <div className="search">
          <Search size={15} strokeWidth={1.7} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('catalog.searchPlaceholder')}
          />
        </div>
        <DateRangeFilter from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        <span className="toolbar__count">
          {orders ? t('catalog.count', { count: orders.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={orders ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(formDraft)}
        size="lg"
        title={formDraft?.id ? t('catalog.orders.edit') : t('catalog.orders.new')}
        subtitle={t('catalog.orders.requiredHint')}
        onClose={closeForm}
        footer={
          <>
            <button type="button" className="btn" onClick={closeForm} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button
              type="submit"
              form="order-form"
              className="btn btn--primary"
              disabled={saving || !formDraft || !draftIsComplete(formDraft)}
            >
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        <form id="order-form" className="form" onSubmit={submit}>
          {mutationError ? <p className="form__error">{mutationError.message}</p> : null}
          {formDraft ? (
            <OrderForm
              draft={formDraft}
              setDraft={setFormDraft}
              products={products}
              units={units}
              suppliers={suppliers}
              language={language}
            />
          ) : null}
        </form>
      </Modal>

      <OrderDetail orderId={viewId} onClose={() => setViewId(null)} language={language} />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        busy={cancelOrder.isPending}
        title={t('catalog.orders.cancelTitle')}
        message={t('catalog.orders.cancelMessage')}
        confirmLabel={t('catalog.orders.cancelOrder')}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        busy={removeOrder.isPending}
        title={t('catalog.orders.deleteTitle')}
        message={t('catalog.orders.deleteMessage')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
