import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpFromLine, Plus, Printer, Trash2 } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceList } from '../lib/useResource.js';
import { formatMoney, formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { DateRangeFilter } from '../components/ui/DateRangeFilter.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../components/ui/Field.jsx';
import { Receipt } from '../components/print/Receipt.jsx';
import {
  MOVEMENT_TYPE_CLASS,
  PAYMENT_METHODS,
  PAYMENT_STATUS_CLASS,
} from '../features/movements/constants.js';
import {
  MovementForm,
  draftIsComplete,
  draftToPayload,
  newMovementDraft,
} from '../features/movements/MovementForm.jsx';

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function CustomerDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';
  const queryClient = useQueryClient();

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [saleDraft, setSaleDraft] = useState(null);
  const [paymentDraft, setPaymentDraft] = useState(null);
  const [deleteSaleTarget, setDeleteSaleTarget] = useState(null);

  // Print target: null = full history, otherwise the single sale being printed.
  const [printSale, setPrintSale] = useState(null);
  const [printTick, setPrintTick] = useState(0);

  useEffect(() => {
    if (!printTick) return undefined;
    const timer = window.setTimeout(() => window.print(), 80);
    return () => window.clearTimeout(timer);
  }, [printTick]);

  const rangeParams = Object.fromEntries(Object.entries({ from, to }).filter(([, value]) => value));
  const queryString = new URLSearchParams(rangeParams).toString();

  const statementQuery = useQuery({
    queryKey: ['customers', 'statement', id, rangeParams],
    queryFn: () => api.get(`/customers/${id}/statement${queryString ? `?${queryString}` : ''}`),
    select: (data) => data.item,
    enabled: Boolean(id),
  });

  const statement = statementQuery.data;
  const customer = statement?.customer;
  const sales = statement?.sales ?? [];
  const payments = statement?.payments ?? [];
  const totals = statement?.totals;

  const { data: warehouses } = useResourceList('warehouses');
  const { data: products } = useResourceList('products');
  const { data: customers } = useResourceList('customers');

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['movements'] });
    queryClient.invalidateQueries({ queryKey: ['sales'] });
    queryClient.invalidateQueries({ queryKey: ['stock'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
  };

  const createSale = useMutation({
    mutationFn: (body) => api.post('/movements', body),
    meta: { successMessage: t('catalog.toast.saleCreated') },
    onSuccess: invalidate,
  });

  const addPayment = useMutation({
    mutationFn: ({ saleId, ...body }) => api.post(`/sales/${saleId}/payments`, body),
    meta: { successMessage: t('catalog.toast.paymentAdded') },
    onSuccess: invalidate,
  });

  const removeSale = useMutation({
    mutationFn: (saleId) => api.delete(`/sales/${saleId}`),
    meta: { successMessage: t('catalog.toast.saleDeleted') },
    onSuccess: invalidate,
  });

  const confirmDeleteSale = async () => {
    if (removeSale.isPending) return;
    await removeSale.mutateAsync(deleteSaleTarget.id);
    setDeleteSaleTarget(null);
  };

  const openNewSale = () => {
    createSale.reset();
    setSaleDraft({ ...newMovementDraft(), type: 'EXIT', source: 'sale', customer: id, warehouse: '' });
  };

  const closeNewSale = () => {
    createSale.reset();
    setSaleDraft(null);
  };

  const submitSale = async (event) => {
    event.preventDefault();
    await createSale.mutateAsync(draftToPayload(saleDraft));
    closeNewSale();
  };

  const openPayment = (sale) => {
    addPayment.reset();
    setPaymentDraft({ saleId: sale.id, saleNumber: sale.saleNumber, date: today(), amountMRU: '', method: 'cash', note: '' });
  };

  const submitPayment = async (event) => {
    event.preventDefault();
    await addPayment.mutateAsync({
      saleId: paymentDraft.saleId,
      date: paymentDraft.date || undefined,
      amountMRU: Number(paymentDraft.amountMRU) || 0,
      method: paymentDraft.method,
      note: paymentDraft.note,
    });
    setPaymentDraft(null);
  };

  const printHistory = () => {
    setPrintSale(null);
    setPrintTick((value) => value + 1);
  };

  const printOneSale = (sale) => {
    setPrintSale(sale);
    setPrintTick((value) => value + 1);
  };

  const saleNumberById = new Map(sales.map((sale) => [sale.id, sale.saleNumber]));

  const salesColumns = [
    {
      key: 'saleNumber',
      header: t('catalog.sales.number'),
      render: (row) => <span className="mono">{row.saleNumber}</span>,
    },
    {
      key: 'date',
      header: t('catalog.sales.date'),
      render: (row) => <span className="mono cell-sub">{String(row.date ?? '').slice(0, 10)}</span>,
    },
    {
      key: 'warehouse',
      header: t('catalog.sales.warehouse'),
      render: (row) => <span className="cell-sub">{row.warehouse?.nameFr ?? '—'}</span>,
    },
    {
      key: 'totalMRU',
      header: t('catalog.sales.total'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.totalMRU, 'MRU', language)}</span>,
    },
    {
      key: 'paidMRU',
      header: t('catalog.sales.paidMRU'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.paidMRU, 'MRU', language)}</span>,
    },
    {
      key: 'remainingMRU',
      header: t('catalog.sales.remaining'),
      align: 'end',
      render: (row) => {
        const remaining = Number(row.remainingMRU) || 0;
        return <span className={`mono${remaining > 0 ? ' is-debt' : ''}`}>{formatMoney(remaining, 'MRU', language)}</span>;
      },
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${MOVEMENT_TYPE_CLASS.EXIT}`}>
          {t(`catalog.sales.status_${row.status}`)}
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
            onClick={() => printOneSale(row)}
            aria-label={t('catalog.customers.printSale')}
          >
            <Printer size={15} strokeWidth={1.7} />
          </button>
          {row.status === 'active' && Number(row.remainingMRU) > 0 ? (
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => openPayment(row)}
            >
              <Plus size={13} strokeWidth={2.2} />
              {t('catalog.customers.collectPayment')}
            </button>
          ) : null}
          <button
            type="button"
            className="icon-btn icon-btn--bare icon-btn--danger"
            onClick={() => setDeleteSaleTarget(row)}
            aria-label={t('catalog.actions.delete')}
          >
            <Trash2 size={15} strokeWidth={1.7} />
          </button>
        </div>
      ),
    },
  ];

  const paymentColumns = [
    {
      key: 'date',
      header: t('catalog.sales.paymentDate'),
      render: (row) => <span className="mono cell-sub">{String(row.date ?? '').slice(0, 10)}</span>,
    },
    {
      key: 'sale',
      header: t('catalog.sales.number'),
      render: (row) => <span className="mono">{saleNumberById.get(String(row.sale)) ?? '—'}</span>,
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
      key: 'note',
      header: t('catalog.sales.paymentNote'),
      render: (row) => <span className="cell-sub">{row.note || '—'}</span>,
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
  ];

  const historyReceiptColumns = [
    {
      key: 'saleNumber',
      header: t('catalog.sales.number'),
      render: (row) => row.saleNumber,
    },
    {
      key: 'date',
      header: t('catalog.sales.date'),
      render: (row) => String(row.date ?? '').slice(0, 10),
    },
    {
      key: 'totalMRU',
      header: t('catalog.sales.total'),
      align: 'end',
      render: (row) => formatMoney(row.totalMRU, 'MRU', language),
    },
    {
      key: 'paidMRU',
      header: t('catalog.sales.paidMRU'),
      align: 'end',
      render: (row) => formatMoney(row.paidMRU, 'MRU', language),
    },
    {
      key: 'remainingMRU',
      header: t('catalog.sales.remaining'),
      align: 'end',
      render: (row) => formatMoney(row.remainingMRU, 'MRU', language),
    },
  ];

  const saleReceiptColumns = [
    {
      key: 'product',
      header: t('catalog.sales.product'),
      render: (row) => row.product?.nameFr ?? '—',
    },
    {
      key: 'unit',
      header: t('catalog.movements.unit'),
      render: (row) => row.unit?.code ?? '—',
    },
    {
      key: 'qty',
      header: t('catalog.sales.qty'),
      align: 'end',
      render: (row) => formatNumber(row.qty, language),
    },
    {
      key: 'unitPriceMRU',
      header: t('catalog.sales.unitPriceMRU'),
      align: 'end',
      render: (row) => formatMoney(row.unitPriceMRU, 'MRU', language),
    },
    {
      key: 'lineTotal',
      header: t('catalog.sales.lineTotal'),
      align: 'end',
      render: (row) => formatMoney(Number(row.qty) * Number(row.unitPriceMRU), 'MRU', language),
    },
  ];

  const periodLabel = from || to ? `${from || '…'} → ${to || '…'}` : t('catalog.movements.allDates');

  return (
    <>
      <Link to="/customers" className="link-back">
        <ArrowLeft size={15} strokeWidth={1.9} />
        {t('catalog.customers.back')}
      </Link>

      {customer ? (
        <PageHeader
          meta={t('pages.customers.meta')}
          title={customer.name}
          subtitle={[customer.phone, customer.address].filter(Boolean).join(' · ') || undefined}
          actions={
            <div className="header-actions">
              <button
                type="button"
                className="btn btn--sm"
                onClick={printHistory}
                disabled={!sales.length}
              >
                <Printer size={14} strokeWidth={1.8} />
                {t('catalog.customers.printHistory')}
              </button>
              <button type="button" className="btn btn--sm btn--primary" onClick={openNewSale}>
                <ArrowUpFromLine size={14} strokeWidth={1.9} />
                {t('catalog.customers.newSale')}
              </button>
            </div>
          }
        />
      ) : statementQuery.isError ? (
        <p className="form__error">{statementQuery.error.message}</p>
      ) : (
        <p className="table-state">{t('catalog.loading')}</p>
      )}

      {customer ? (
        <div className="summary">
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.customers.totalSales')}</div>
            <div className="summary__value mono">{formatMoney(totals?.totalMRU ?? 0, 'MRU', language)}</div>
          </div>
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.customers.totalPaid')}</div>
            <div className="summary__value mono">{formatMoney(totals?.paidMRU ?? 0, 'MRU', language)}</div>
          </div>
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.customers.debt')}</div>
            <div className={`summary__value mono${(totals?.debtMRU ?? 0) > 0 ? ' is-debt' : ''}`}>
              {formatMoney(totals?.debtMRU ?? 0, 'MRU', language)}
            </div>
          </div>
          <div className="summary__cell">
            <div className="summary__label">{t('catalog.customers.salesCount')}</div>
            <div className="summary__value mono">{formatNumber(totals?.sales ?? 0, language)}</div>
          </div>
        </div>
      ) : null}

      <div className="toolbar">
        <span className="toolbar__label">{t('catalog.customers.historyRange')}</span>
        <DateRangeFilter from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        <span className="toolbar__count">
          {statement ? t('catalog.count', { count: sales.length }) : '—'}
        </span>
      </div>

      <section className="detail__section">
        <h3 className="section__title">{t('catalog.customers.salesHistory')}</h3>
        <DataTable
          columns={salesColumns}
          rows={sales}
          empty={statementQuery.isPending ? t('catalog.loading') : t('catalog.customers.noSales')}
        />
      </section>

      <section className="detail__section">
        <h3 className="section__title">{t('catalog.customers.paymentHistory')}</h3>
        <DataTable
          columns={paymentColumns}
          rows={payments}
          empty={statementQuery.isPending ? t('catalog.loading') : t('catalog.sales.paymentsEmpty')}
        />
      </section>

      <Modal
        open={Boolean(saleDraft)}
        size="lg"
        title={t('catalog.customers.newSale')}
        subtitle={customer ? customer.name : undefined}
        onClose={closeNewSale}
        footer={
          <>
            <button type="button" className="btn" onClick={closeNewSale} disabled={createSale.isPending}>
              {t('catalog.actions.cancel')}
            </button>
            <button
              type="submit"
              form="customer-sale-form"
              className="btn btn--primary"
              disabled={createSale.isPending || !saleDraft || !draftIsComplete(saleDraft)}
            >
              {createSale.isPending ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        <form id="customer-sale-form" onSubmit={submitSale}>
          {createSale.error ? <p className="form__error">{createSale.error.message}</p> : null}
          {saleDraft ? (
            <MovementForm
              draft={saleDraft}
              setDraft={setSaleDraft}
              warehouses={warehouses}
              products={products}
              customers={customers}
              lockClassification
            />
          ) : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(paymentDraft)}
        title={t('catalog.customers.collectPayment')}
        subtitle={paymentDraft?.saleNumber}
        onClose={() => setPaymentDraft(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setPaymentDraft(null)} disabled={addPayment.isPending}>
              {t('catalog.actions.cancel')}
            </button>
            <button type="submit" form="customer-payment-form" className="btn btn--primary" disabled={addPayment.isPending}>
              {addPayment.isPending ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {paymentDraft ? (
          <form id="customer-payment-form" className="form" onSubmit={submitPayment}>
            {addPayment.error ? <p className="form__error">{addPayment.error.message}</p> : null}
            <div className="form-grid">
              <Field label={t('catalog.sales.paymentDate')}>
                <TextInput
                  type="date"
                  value={paymentDraft.date}
                  onChange={(event) => setPaymentDraft((prev) => ({ ...prev, date: event.target.value }))}
                />
              </Field>
              <Field label={t('catalog.sales.method')}>
                <Select
                  value={paymentDraft.method}
                  onChange={(event) => setPaymentDraft((prev) => ({ ...prev, method: event.target.value }))}
                >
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
                  onChange={(event) => setPaymentDraft((prev) => ({ ...prev, amountMRU: event.target.value }))}
                  required
                  autoFocus
                />
              </Field>
            </div>
            {paymentDraft.method === 'product' ? (
              <Field label={t('catalog.sales.productNote')} hint={t('catalog.sales.productNoteHint')}>
                <TextInput
                  value={paymentDraft.note}
                  onChange={(event) => setPaymentDraft((prev) => ({ ...prev, note: event.target.value }))}
                  required
                />
              </Field>
            ) : (
              <Field label={t('catalog.sales.paymentNote')}>
                <TextInput
                  value={paymentDraft.note}
                  onChange={(event) => setPaymentDraft((prev) => ({ ...prev, note: event.target.value }))}
                />
              </Field>
            )}
          </form>
        ) : null}
      </Modal>

      {customer && !printSale ? (
        <Receipt
          kind={t('catalog.customers.statementKind')}
          number={periodLabel}
          meta={[
            { label: t('catalog.sales.customer'), value: customer.name },
            { label: t('catalog.customers.phone'), value: customer.phone || '—' },
            { label: t('catalog.customers.debt'), value: formatMoney(totals?.debtMRU ?? 0, 'MRU', language) },
          ]}
          columns={historyReceiptColumns}
          rows={sales}
          total={{
            label: t('catalog.customers.debt'),
            value: formatMoney(totals?.debtMRU ?? 0, 'MRU', language),
          }}
        />
      ) : null}

      {customer && printSale ? (
        <Receipt
          kind={t('catalog.customers.saleKind')}
          number={printSale.saleNumber}
          meta={[
            { label: t('catalog.sales.customer'), value: customer.name },
            { label: t('catalog.sales.date'), value: String(printSale.date ?? '').slice(0, 10) },
            { label: t('catalog.sales.warehouse'), value: printSale.warehouse?.nameFr ?? '—' },
            { label: t('catalog.sales.paidMRU'), value: formatMoney(printSale.paidMRU, 'MRU', language) },
            { label: t('catalog.sales.remaining'), value: formatMoney(printSale.remainingMRU, 'MRU', language) },
          ]}
          columns={saleReceiptColumns}
          rows={printSale.items ?? []}
          total={{
            label: t('catalog.sales.total'),
            value: formatMoney(printSale.totalMRU, 'MRU', language),
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteSaleTarget)}
        busy={removeSale.isPending}
        title={t('catalog.sales.deleteTitle')}
        message={t('catalog.sales.deleteMessage')}
        onConfirm={confirmDeleteSale}
        onCancel={() => setDeleteSaleTarget(null)}
      />
    </>
  );
}
