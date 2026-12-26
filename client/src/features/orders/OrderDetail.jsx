import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';

import { api } from '../../lib/api.js';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Field, Select, TextInput } from '../../components/ui/Field.jsx';
import { formatMoney, formatNumber } from '../../lib/format.js';
import { ORDER_STATUS_CLASS, PAYMENT_METHODS, PAYMENT_STATUS_CLASS } from './constants.js';

function today() {
  return new Date().toISOString().slice(0, 10);
}

function emptyPayment() {
  return { date: today(), amountCNY: '', amountMRU: '', method: 'cash', note: '' };
}

export function OrderDetail({ orderId, onClose, language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [paymentDraft, setPaymentDraft] = useState(null);
  const [paymentToDelete, setPaymentToDelete] = useState(null);

  useEffect(() => {
    setPaymentDraft(null);
    setPaymentToDelete(null);
  }, [orderId]);

  const detail = useQuery({
    queryKey: ['orders', 'detail', orderId],
    queryFn: () => api.get(`/orders/${orderId}`),
    select: (data) => data.item,
    enabled: Boolean(orderId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['orders'] });

  const addPayment = useMutation({
    mutationFn: (body) => api.post(`/orders/${orderId}/payments`, body),
    meta: { successMessage: t('catalog.toast.paymentAdded') },
    onSuccess: invalidate,
  });

  const updatePayment = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/payments/${id}`, body),
    meta: { successMessage: t('catalog.toast.paymentUpdated') },
    onSuccess: invalidate,
  });

  const removePayment = useMutation({
    mutationFn: (id) => api.delete(`/payments/${id}`),
    meta: { successMessage: t('catalog.toast.paymentDeleted') },
    onSuccess: invalidate,
  });

  const order = detail.data;
  const cancelled = order?.status === 'cancelled';
  const payments = order?.payments ?? [];

  const savingPayment = addPayment.isPending || updatePayment.isPending;
  const paymentError = addPayment.error ?? updatePayment.error;
  const rate =
    paymentDraft && Number(paymentDraft.amountCNY) > 0
      ? Number(paymentDraft.amountMRU) / Number(paymentDraft.amountCNY)
      : 0;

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
      amountCNY: payment.amountCNY ?? '',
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
      amountCNY: Number(paymentDraft.amountCNY) || 0,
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
      header: t('catalog.orders.product'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.product?.nameFr ?? '—'}</span>
          {row.product?.sku ? <span className="cell-sub mono">{row.product.sku}</span> : null}
        </div>
      ),
    },
    { key: 'qty', header: t('catalog.orders.qty'), align: 'end', render: (row) => formatNumber(row.qtyOrdered, language) },
    {
      key: 'unitPrice',
      header: t('catalog.orders.unitPrice'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.unitPriceCNY, 'CNY', language)}</span>,
    },
    {
      key: 'lineTotal',
      header: t('catalog.orders.lineTotal'),
      align: 'end',
      render: (row) => (
        <span className="mono">{formatMoney((Number(row.qtyOrdered) || 0) * (Number(row.unitPriceCNY) || 0), 'CNY', language)}</span>
      ),
    },
  ];

  const paymentColumns = [
    {
      key: 'date',
      header: t('catalog.orders.paymentDate'),
      render: (row) => <span className="mono">{String(row.date ?? '').slice(0, 10)}</span>,
    },
    {
      key: 'amountCNY',
      header: t('catalog.orders.amountCNY'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.amountCNY, 'CNY', language)}</span>,
    },
    {
      key: 'amountMRU',
      header: t('catalog.orders.amountMRU'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.amountMRU, 'MRU', language)}</span>,
    },
    {
      key: 'rate',
      header: t('catalog.orders.rate'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.rate, language)}</span>,
    },
    {
      key: 'method',
      header: t('catalog.orders.method'),
      render: (row) => <span className="badge">{t(`catalog.orders.method_${row.method}`)}</span>,
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${PAYMENT_STATUS_CLASS[row.status] ?? ''}`}>
          {t(`catalog.orders.paymentStatus_${row.status}`)}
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
              row.status === 'active' ? t('catalog.orders.cancelPayment') : t('catalog.orders.reactivatePayment')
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
      open={Boolean(orderId)}
      size="lg"
      title={order?.orderNumber ?? t('catalog.orders.detail')}
      subtitle={order ? `${order.supplier?.name ?? '—'}` : undefined}
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t('catalog.actions.close')}
        </button>
      }
    >
      {detail.isPending ? <p className="table-state">{t('catalog.loading')}</p> : null}
      {detail.isError ? <p className="form__error">{detail.error.message}</p> : null}

      {order ? (
        <div className="detail">
          <div className="summary">
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.orders.total')}</div>
              <div className="summary__value mono">{formatMoney(order.totalCNY, 'CNY', language)}</div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.orders.paidMRU')}</div>
              <div className="summary__value summary__value--mono">{formatMoney(order.paidMRU, 'MRU', language)}</div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.orders.remaining')}</div>
              <div className="summary__value mono">{formatMoney(order.remainingCNY, 'CNY', language)}</div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.orders.averageRate')}</div>
              <div className="summary__value summary__value--rate">{formatNumber(order.averageRate, language)}</div>
            </div>
          </div>

          <div className="detail__meta">
            <span className={`badge ${ORDER_STATUS_CLASS[order.status] ?? ''}`}>
              {t(`catalog.orders.status_${order.status}`)}
            </span>
            <span className="mono">{String(order.orderDate ?? '').slice(0, 10)}</span>
          </div>

          <section className="detail__section">
            <h3 className="section__title">{t('catalog.orders.items')}</h3>
            <DataTable columns={itemColumns} rows={order.items ?? []} empty={t('catalog.orders.itemsEmpty')} />
          </section>

          <section className="detail__section">
            <div className="detail__section-head">
              <h3 className="section__title">{t('catalog.orders.payments')}</h3>
              <button
                type="button"
                className="btn btn--sm"
                onClick={openAddPayment}
                disabled={cancelled || Boolean(paymentDraft)}
              >
                <Plus size={14} strokeWidth={2.2} />
                {t('catalog.orders.addPayment')}
              </button>
            </div>

            {paymentDraft ? (
              <form className="payment-form" onSubmit={submitPayment}>
                <div className="form-grid">
                  <Field label={t('catalog.orders.paymentDate')}>
                    <TextInput type="date" value={paymentDraft.date} onChange={updatePaymentField('date')} />
                  </Field>
                  <Field label={t('catalog.orders.method')}>
                    <Select value={paymentDraft.method} onChange={updatePaymentField('method')}>
                      {PAYMENT_METHODS.map((method) => (
                        <option key={method} value={method}>
                          {t(`catalog.orders.method_${method}`)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t('catalog.orders.amountCNY')}>
                    <TextInput
                      className="mono"
                      inputMode="decimal"
                      value={paymentDraft.amountCNY}
                      onChange={updatePaymentField('amountCNY')}
                      required
                      autoFocus
                    />
                  </Field>
                  <Field label={t('catalog.orders.amountMRU')}>
                    <TextInput
                      className="mono"
                      inputMode="decimal"
                      value={paymentDraft.amountMRU}
                      onChange={updatePaymentField('amountMRU')}
                      required
                    />
                  </Field>
                </div>

                <div className="payment-form__rate">
                  <span className="summary__label">{t('catalog.orders.rate')}</span>
                  <span className="mono">{formatNumber(rate, language)}</span>
                </div>

                <Field label={t('catalog.orders.paymentNote')}>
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
              <DataTable columns={paymentColumns} rows={payments} empty={t('catalog.orders.paymentsEmpty')} />
            )}
          </section>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(paymentToDelete)}
        busy={removePayment.isPending}
        title={t('catalog.orders.deletePaymentTitle')}
        message={t('catalog.orders.deletePaymentMessage')}
        onConfirm={confirmDeletePayment}
        onCancel={() => setPaymentToDelete(null)}
      />
    </Modal>
  );
}
