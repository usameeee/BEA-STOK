import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Pencil, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';

import { api } from '../../lib/api.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../../components/ui/Field.jsx';
import { Receipt } from '../../components/print/Receipt.jsx';
import { formatMoney, formatNumber } from '../../lib/format.js';
import {
  MOVEMENT_STATUS_CLASS,
  MOVEMENT_TYPE_CLASS,
  PAYMENT_METHODS,
  PAYMENT_STATUS_CLASS,
  SYSTEM_SOURCES,
} from './constants.js';

function today() {
  return new Date().toISOString().slice(0, 10);
}

function refId(value) {
  return value && typeof value === 'object' ? value.id : value ?? '';
}

// A Bon shows either its single day or the period it totals (§9).
function formatPeriod(date, dateEnd) {
  const start = String(date ?? '').slice(0, 10);
  const end = String(dateEnd ?? '').slice(0, 10);
  if (!start) return '—';
  return end && end !== start ? `${start} → ${end}` : start;
}

function emptyPayment() {
  return { date: today(), amountMRU: '', method: 'cash', note: '' };
}

export function MovementDetail({ movementId, onClose, language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [paymentDraft, setPaymentDraft] = useState(null);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setPaymentDraft(null);
    setPaymentToDelete(null);
    setConfirmCancelOpen(false);
    setConfirmDeleteOpen(false);
  }, [movementId]);

  const detail = useQuery({
    queryKey: ['movements', 'detail', movementId],
    queryFn: () => api.get(`/movements/${movementId}`),
    select: (data) => data.item,
    enabled: Boolean(movementId),
  });

  const movement = detail.data;
  const items = movement?.items ?? [];
  const saleId = refId(movement?.sale);

  // A sale-typed sortie carries its customer payments on the sale document.
  const saleQuery = useQuery({
    queryKey: ['sales', 'detail', saleId],
    queryFn: () => api.get(`/sales/${saleId}`),
    select: (data) => data.item,
    enabled: Boolean(saleId),
  });

  const sale = saleQuery.data;
  const payments = sale?.payments ?? [];
  const cancelled = sale?.status === 'cancelled';

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['sales', 'detail', saleId] });
    queryClient.invalidateQueries({ queryKey: ['movements'] });
    queryClient.invalidateQueries({ queryKey: ['stock'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
  };

  const cancelMovement = useMutation({
    mutationFn: () => api.post(`/movements/${movementId}/cancel`),
    meta: { successMessage: t('catalog.toast.movementCancelled') },
    onSuccess: () => {
      invalidate();
      setConfirmCancelOpen(false);
    },
  });

  const removeMovement = useMutation({
    mutationFn: () => api.delete(`/movements/${movementId}`),
    meta: { successMessage: t('catalog.toast.movementDeleted') },
    onSuccess: () => {
      invalidate();
      onClose();
    },
  });

  const addPayment = useMutation({
    mutationFn: (body) => api.post(`/sales/${saleId}/payments`, body),
    meta: { successMessage: t('catalog.toast.paymentAdded') },
    onSuccess: invalidate,
  });

  const updatePayment = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/sale-payments/${id}`, body),
    meta: { successMessage: t('catalog.toast.paymentUpdated') },
    onSuccess: invalidate,
  });

  const removePayment = useMutation({
    mutationFn: (id) => api.delete(`/sale-payments/${id}`),
    meta: { successMessage: t('catalog.toast.paymentDeleted') },
    onSuccess: invalidate,
  });

  const savingPayment = addPayment.isPending || updatePayment.isPending;
  const paymentError = addPayment.error ?? updatePayment.error;

  const openAddPayment = () => {
    addPayment.reset();
    updatePayment.reset();
    setPaymentDraft(emptyPayment());
  };

  const openEditPayment = (payment) => {
    addPayment.reset();
    updatePayment.reset();
    setPaymentDraft({
      id: payment.id,
      status: payment.status,
      date: String(payment.date ?? '').slice(0, 10) || today(),
      amountMRU: payment.amountMRU ?? '',
      method: payment.method ?? 'cash',
      note: payment.note ?? '',
    });
  };

  const closePaymentForm = () => {
    addPayment.reset();
    updatePayment.reset();
    setPaymentDraft(null);
  };

  const submitPayment = async (event) => {
    event.preventDefault();
    const payload = {
      date: paymentDraft.date || undefined,
      amountMRU: Number(paymentDraft.amountMRU) || 0,
      method: paymentDraft.method,
      note: paymentDraft.note,
    };

    if (paymentDraft.id) {
      await updatePayment.mutateAsync({ id: paymentDraft.id, status: paymentDraft.status, ...payload });
    } else {
      await addPayment.mutateAsync(payload);
    }
    closePaymentForm();
  };

  const togglePayment = (payment) =>
    updatePayment.mutate({
      id: payment.id,
      status: payment.status === 'active' ? 'cancelled' : 'active',
    });

  const confirmDeletePayment = async () => {
    await removePayment.mutateAsync(paymentToDelete.id);
    setPaymentToDelete(null);
  };

  const updatePaymentField = (key) => (event) =>
    setPaymentDraft((prev) => ({ ...prev, [key]: event.target.value }));

  const itemColumns = [
    {
      key: 'product',
      header: t('catalog.movements.product'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.product?.nameFr ?? '—'}</span>
          {row.product?.sku ? <span className="cell-sub mono">{row.product.sku}</span> : null}
        </div>
      ),
    },
    {
      key: 'unit',
      header: t('catalog.movements.unit'),
      render: (row) => <span className="mono">{row.unit?.code ?? '—'}</span>,
    },
    {
      key: 'quantity',
      header: t('catalog.movements.quantity'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.quantity, language)}</span>,
    },
    {
      key: 'date',
      header: t('catalog.movements.lineDate'),
      render: (row) => <span className="mono cell-sub">{String(row.date ?? '—').slice(0, 10)}</span>,
    },
  ];

  const saleItemColumns = [
    ...itemColumns,
    {
      key: 'unitPriceMRU',
      header: t('catalog.sales.unitPriceMRU'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.unitPriceMRU, 'MRU', language)}</span>,
    },
    {
      key: 'lineTotal',
      header: t('catalog.sales.lineTotal'),
      align: 'end',
      render: (row) => (
        <span className="mono">{formatMoney(Number(row.quantity) * Number(row.unitPriceMRU), 'MRU', language)}</span>
      ),
    },
  ];

  const columns = sale ? saleItemColumns : itemColumns;

  const paymentColumns = [
    {
      key: 'date',
      header: t('catalog.sales.paymentDate'),
      render: (row) => <span className="mono">{String(row.date ?? '').slice(0, 10)}</span>,
    },
    {
      key: 'amountMRU',
      header: t('catalog.sales.amountMRU'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.amountMRU, 'MRU', language)}</span>,
    },
    {
      key: 'method',
      header: t('catalog.sales.method'),
      render: (row) => <span className="badge">{t(`catalog.sales.method_${row.method}`)}</span>,
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${PAYMENT_STATUS_CLASS[row.status] ?? ''}`}>
          {t(`catalog.sales.paymentStatus_${row.status}`)}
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
            onClick={() => openEditPayment(row)}
            aria-label={t('catalog.actions.edit')}
          >
            <Pencil size={15} strokeWidth={1.7} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--bare"
            onClick={() => togglePayment(row)}
            aria-label={
              row.status === 'active' ? t('catalog.sales.cancelPayment') : t('catalog.sales.reactivatePayment')
            }
          >
            {row.status === 'active' ? <Ban size={15} strokeWidth={1.7} /> : <RotateCcw size={15} strokeWidth={1.7} />}
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--bare icon-btn--danger"
            onClick={() => setPaymentToDelete(row)}
            aria-label={t('catalog.actions.delete')}
          >
            <Trash2 size={15} strokeWidth={1.7} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Modal
      open={Boolean(movementId)}
      size="lg"
      title={movement?.documentNumber ?? t('catalog.movements.detail')}
      subtitle={
        movement ? `${t(`catalog.movements.type_${movement.type}`)} · ${t(`catalog.movements.source_${movement.source}`)}` : undefined
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {t('catalog.actions.close')}
          </button>
          {movement && movement.status === 'active' && !SYSTEM_SOURCES.includes(movement.source) ? (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => setConfirmCancelOpen(true)}
            >
              <Ban size={15} strokeWidth={1.8} />
              {t('catalog.movements.cancelMovement')}
            </button>
          ) : null}
          {movement ? (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={15} strokeWidth={1.8} />
              {t('catalog.actions.delete')}
            </button>
          ) : null}
          <button type="button" className="btn btn--primary" onClick={() => window.print()} disabled={!movement}>
            <Printer size={15} strokeWidth={1.8} />
            {t('catalog.actions.print')}
          </button>
        </>
      }
    >
      {detail.isPending ? <p className="table-state">{t('catalog.loading')}</p> : null}
      {detail.isError ? <p className="form__error">{detail.error.message}</p> : null}

      {movement ? (
        <div className="detail">
          <div className="summary">
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.movements.type')}</div>
              <div className="summary__value">
                <span className={`badge ${MOVEMENT_TYPE_CLASS[movement.type] ?? ''}`}>
                  {t(`catalog.movements.type_${movement.type}`)}
                </span>
              </div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.movements.source')}</div>
              <div className="summary__value">{t(`catalog.movements.source_${movement.source}`)}</div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.movements.warehouse')}</div>
              <div className="summary__value">{movement.warehouse?.nameFr ?? '—'}</div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.status.label')}</div>
              <div className="summary__value">
                <span className={`badge ${MOVEMENT_STATUS_CLASS[movement.status] ?? ''}`}>
                  {t(`catalog.movements.status_${movement.status}`)}
                </span>
              </div>
            </div>
          </div>

          {movement.counterpartyWarehouse || movement.order || sale ? (
            <div className="summary">
              {movement.counterpartyWarehouse ? (
                <div className="summary__cell">
                  <div className="summary__label">
                    {movement.type === 'EXIT'
                      ? t('catalog.movements.destination')
                      : t('catalog.movements.origin')}
                  </div>
                  <div className="summary__value">{movement.counterpartyWarehouse.nameFr ?? '—'}</div>
                </div>
              ) : null}
              {movement.order ? (
                <div className="summary__cell">
                  <div className="summary__label">{t('catalog.movements.order')}</div>
                  <div className="summary__value mono">{movement.order.orderNumber ?? '—'}</div>
                </div>
              ) : null}
              {sale ? (
                <div className="summary__cell">
                  <div className="summary__label">{t('catalog.sales.customer')}</div>
                  <div className="summary__value">{sale.customer?.name ?? t('catalog.sales.noCustomer')}</div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="detail__meta">
            <span className="mono">{formatPeriod(movement.date, movement.dateEnd)}</span>
          </div>

          {sale ? (
            <div className="summary">
              <div className="summary__cell">
                <div className="summary__label">{t('catalog.sales.total')}</div>
                <div className="summary__value mono">{formatMoney(sale.totalMRU, 'MRU', language)}</div>
              </div>
              <div className="summary__cell">
                <div className="summary__label">{t('catalog.sales.paidMRU')}</div>
                <div className="summary__value mono">{formatMoney(sale.paidMRU, 'MRU', language)}</div>
              </div>
              <div className="summary__cell">
                <div className="summary__label">{t('catalog.sales.remaining')}</div>
                <div className="summary__value mono">{formatMoney(sale.remainingMRU, 'MRU', language)}</div>
              </div>
            </div>
          ) : null}

          <section className="detail__section">
            <h3 className="section__title">{t('catalog.movements.items')}</h3>
            <DataTable columns={columns} rows={items} empty={t('catalog.movements.itemsEmpty')} />
          </section>

          {sale ? (
            <section className="detail__section">
              <div className="detail__section-head">
                <h3 className="section__title">{t('catalog.sales.payments')}</h3>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={openAddPayment}
                  disabled={cancelled || Boolean(paymentDraft)}
                >
                  <Plus size={14} strokeWidth={2.2} />
                  {t('catalog.sales.addPayment')}
                </button>
              </div>

              {paymentDraft ? (
                <form className="payment-form" onSubmit={submitPayment}>
                  <div className="form-grid">
                    <Field label={t('catalog.sales.paymentDate')}>
                      <TextInput type="date" value={paymentDraft.date} onChange={updatePaymentField('date')} />
                    </Field>
                    <Field label={t('catalog.sales.method')}>
                      <Select value={paymentDraft.method} onChange={updatePaymentField('method')}>
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method} value={method}>
                            {t(`catalog.sales.method_${method}`)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={t('catalog.sales.amountMRU')}>
                      <TextInput
                        className="mono"
                        inputMode="decimal"
                        value={paymentDraft.amountMRU}
                        onChange={updatePaymentField('amountMRU')}
                        required
                        autoFocus
                      />
                    </Field>
                  </div>

                  <Field label={t('catalog.sales.paymentNote')}>
                    <TextInput value={paymentDraft.note} onChange={updatePaymentField('note')} />
                  </Field>

                  {paymentError ? <p className="form__error">{paymentError.message}</p> : null}

                  <div className="payment-form__actions">
                    <button type="button" className="btn" onClick={closePaymentForm} disabled={savingPayment}>
                      {t('catalog.actions.cancel')}
                    </button>
                    <button type="submit" className="btn btn--primary" disabled={savingPayment}>
                      {savingPayment ? t('catalog.actions.saving') : t('catalog.actions.save')}
                    </button>
                  </div>
                </form>
              ) : (
                <DataTable columns={paymentColumns} rows={payments} empty={t('catalog.sales.paymentsEmpty')} />
              )}
            </section>
          ) : null}

          {movement.note ? <p className="detail__notes">{movement.note}</p> : null}
        </div>
      ) : null}

      {movement ? (
        <Receipt
          kind={t(`catalog.movements.type_${movement.type}`)}
          number={movement.documentNumber}
          meta={[
            { label: t('catalog.movements.date'), value: formatPeriod(movement.date, movement.dateEnd) },
            { label: t('catalog.movements.warehouse'), value: movement.warehouse?.nameFr ?? '—' },
            { label: t('catalog.movements.source'), value: t(`catalog.movements.source_${movement.source}`) },
            { label: t('catalog.status.label'), value: t(`catalog.movements.status_${movement.status}`) },
          ]}
          columns={columns}
          rows={items}
          note={movement.note}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(paymentToDelete)}
        busy={removePayment.isPending}
        title={t('catalog.sales.deletePaymentTitle')}
        message={t('catalog.sales.deletePaymentMessage')}
        onConfirm={confirmDeletePayment}
        onCancel={() => setPaymentToDelete(null)}
      />

      <ConfirmDialog
        open={confirmCancelOpen}
        busy={cancelMovement.isPending}
        title={t('catalog.movements.cancelTitle')}
        message={t('catalog.movements.cancelMessage')}
        confirmLabel={t('catalog.movements.cancelMovement')}
        onConfirm={() => cancelMovement.mutate()}
        onCancel={() => setConfirmCancelOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        busy={removeMovement.isPending}
        title={t('catalog.movements.deleteTitle')}
        message={t('catalog.movements.deleteMessage')}
        onConfirm={() => removeMovement.mutate()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </Modal>
  );
}
