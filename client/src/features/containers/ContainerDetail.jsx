import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, CheckCheck, PackageCheck } from 'lucide-react';

import { api } from '../../lib/api.js';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Field, TextInput } from '../../components/ui/Field.jsx';
import { formatMoney, formatNumber } from '../../lib/format.js';
import { CONTAINER_ITEM_STATUS_CLASS, CONTAINER_STATUS_CLASS } from './constants.js';

export function ContainerDetail({ containerId, onClose, language }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [arrival, setArrival] = useState({});
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    setArrival({});
    setConfirmCancel(false);
  }, [containerId]);

  const detail = useQuery({
    queryKey: ['containers', 'detail', containerId],
    queryFn: () => api.get(`/containers/${containerId}`),
    select: (data) => data.item,
    enabled: Boolean(containerId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['containers'] });
    // Arrivals push received quantities onto the linked orders.
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  const arrive = useMutation({
    mutationFn: (body) => api.post(`/containers/${containerId}/arrive`, body),
    meta: { successMessage: t('catalog.toast.containerArrived') },
    onSuccess: invalidate,
  });
  const close = useMutation({
    mutationFn: () => api.post(`/containers/${containerId}/close`),
    meta: { successMessage: t('catalog.toast.containerClosed') },
    onSuccess: invalidate,
  });
  const cancel = useMutation({
    mutationFn: () => api.post(`/containers/${containerId}/cancel`),
    meta: { successMessage: t('catalog.toast.containerCancelled') },
    onSuccess: invalidate,
  });

  const container = detail.data;
  const status = container?.status;
  const items = container?.items ?? [];
  const terminal = status === 'closed' || status === 'cancelled';
  const hasArrived = items.some((item) => Number(item.qtyArrived) > 0);

  const savingArrival = arrive.isPending;
  const actionError = arrive.error ?? close.error ?? cancel.error;

  const setLine = (id, value) => setArrival((prev) => ({ ...prev, [id]: value }));

  const submitArrival = async () => {
    const payload = {
      items: items.map((item) => ({
        item: item.id,
        qtyArrived: Number(arrival[item.id] ?? item.qtyArrived) || 0,
      })),
    };
    await arrive.mutateAsync(payload);
  };

  const receiveAll = () => arrive.mutate({});

  const itemColumns = [
    {
      key: 'order',
      header: t('catalog.containers.order'),
      render: (row) => <span className="mono">{row.order?.orderNumber ?? '—'}</span>,
    },
    {
      key: 'product',
      header: t('catalog.containers.product'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.product?.nameFr ?? '—'}</span>
          {row.product?.sku ? <span className="cell-sub mono">{row.product.sku}</span> : null}
        </div>
      ),
    },
    { key: 'qty', header: t('catalog.containers.qty'), align: 'end', render: (row) => formatNumber(row.qty, language) },
    {
      key: 'qtyArrived',
      header: t('catalog.containers.qtyArrived'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.qtyArrived, language)}</span>,
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${CONTAINER_ITEM_STATUS_CLASS[row.status] ?? ''}`}>
          {t(`catalog.containers.itemStatus_${row.status}`)}
        </span>
      ),
    },
  ];

  return (
    <Modal
      open={Boolean(containerId)}
      size="lg"
      title={container?.containerNumber ?? t('catalog.containers.detail')}
      subtitle={container ? t(`catalog.containers.type_${container.type}`) : undefined}
      onClose={onClose}
      footer={
        <>
          {!terminal && !hasArrived ? (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => setConfirmCancel(true)}
              disabled={cancel.isPending}
            >
              <Ban size={15} strokeWidth={1.9} />
              {t('catalog.containers.cancelContainer')}
            </button>
          ) : null}
          {status === 'arrived' ? (
            <button type="button" className="btn btn--primary" onClick={() => close.mutate()} disabled={close.isPending}>
              <PackageCheck size={15} strokeWidth={1.9} />
              {t('catalog.containers.closeContainer')}
            </button>
          ) : null}
          <button type="button" className="btn" onClick={onClose}>
            {t('catalog.actions.close')}
          </button>
        </>
      }
    >
      {detail.isPending ? <p className="table-state">{t('catalog.loading')}</p> : null}
      {detail.isError ? <p className="form__error">{detail.error.message}</p> : null}

      {container ? (
        <div className="detail">
          <div className="summary">
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.status.label')}</div>
              <div className="summary__value">
                <span className={`badge ${CONTAINER_STATUS_CLASS[status] ?? ''}`}>
                  {t(`catalog.containers.status_${status}`)}
                </span>
              </div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.containers.type')}</div>
              <div className="summary__value summary__value--mono">
                {t(`catalog.containers.type_${container.type}`)}
              </div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.containers.shippingCostCNY')}</div>
              <div className="summary__value summary__value--mono">
                {formatMoney(container.shippingCostCNY, 'CNY', language)}
              </div>
            </div>
            <div className="summary__cell">
              <div className="summary__label">{t('catalog.containers.shippingCostMRU')}</div>
              <div className="summary__value summary__value--mono">
                {formatMoney(container.shippingCostMRU, 'MRU', language)}
              </div>
            </div>
          </div>

          <div className="detail__meta">
            <span className="mono">
              {t('catalog.containers.departureDate')}: {String(container.departureDate ?? '—').slice(0, 10)}
            </span>
            <span className="mono">
              {t('catalog.containers.arrivalDate')}: {String(container.arrivalDate ?? '—').slice(0, 10)}
            </span>
          </div>

          {actionError ? <p className="form__error">{actionError.message}</p> : null}

          <section className="detail__section">
            <h3 className="section__title">{t('catalog.containers.items')}</h3>
            <DataTable columns={itemColumns} rows={items} empty={t('catalog.containers.itemsEmpty')} />
          </section>

          {!terminal ? (
            <section className="detail__section">
              <div className="detail__section-head">
                <h3 className="section__title">{t('catalog.containers.arrival')}</h3>
                <button type="button" className="btn btn--sm" onClick={receiveAll} disabled={savingArrival}>
                  <CheckCheck size={14} strokeWidth={2.2} />
                  {t('catalog.containers.receiveAll')}
                </button>
              </div>

              <div className="arrival-grid">
                {items.map((item) => (
                  <Field
                    key={item.id}
                    label={`${item.product?.nameFr ?? '—'} / ${formatNumber(item.qty, language)}`}
                  >
                    <TextInput
                      inputMode="decimal"
                      className="mono"
                      value={arrival[item.id] ?? String(item.qtyArrived ?? 0)}
                      onChange={(event) => setLine(item.id, event.target.value)}
                    />
                  </Field>
                ))}
              </div>

              <div className="arrival-actions">
                <button type="button" className="btn btn--primary" onClick={submitArrival} disabled={savingArrival}>
                  {savingArrival ? t('catalog.actions.saving') : t('catalog.containers.registerArrival')}
                </button>
              </div>
            </section>
          ) : null}

          {container.notes ? <p className="detail__notes">{container.notes}</p> : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmCancel}
        busy={cancel.isPending}
        title={t('catalog.containers.cancelTitle')}
        message={t('catalog.containers.cancelMessage')}
        confirmLabel={t('catalog.containers.cancelContainer')}
        onConfirm={async () => {
          await cancel.mutateAsync();
          setConfirmCancel(false);
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </Modal>
  );
}
