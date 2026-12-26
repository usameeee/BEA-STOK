import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Eye, Pencil, Plus, Printer, Search, Trash2 } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceList } from '../lib/useResource.js';
import { formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { DateRangeFilter } from '../components/ui/DateRangeFilter.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Receipt } from '../components/print/Receipt.jsx';
import {
  EDITABLE_SOURCES,
  MOVEMENT_STATUS_CLASS,
  MOVEMENT_TYPES,
  MOVEMENT_TYPE_CLASS,
  SYSTEM_SOURCES,
} from '../features/movements/constants.js';
import { MovementDetail } from '../features/movements/MovementDetail.jsx';
import {
  MovementForm,
  draftIsComplete,
  draftToPayload,
  movementToDraft,
  newMovementDraft,
} from '../features/movements/MovementForm.jsx';

// A Bon shows either its single day or the period it totals (§9).
function formatPeriod(date, dateEnd) {
  const start = String(date ?? '').slice(0, 10);
  const end = String(dateEnd ?? '').slice(0, 10);
  if (!start) return '—';
  return end && end !== start ? `${start} → ${end}` : start;
}

export default function Movements() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';
  const queryClient = useQueryClient();

  const [mode, setMode] = useState('list');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [formDraft, setFormDraft] = useState(null);
  const [viewId, setViewId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: movements, isPending } = useResourceList('movements', {
    search,
    type: typeFilter,
    warehouse: warehouseFilter,
    from,
    to,
  });
  const { data: warehouses } = useResourceList('warehouses');
  const { data: products } = useResourceList('products');
  const { data: orders } = useResourceList('orders');
  const { data: customers } = useResourceList('customers');

  // Per-product entry/exit totals over the selected period (§9).
  const summaryParams = Object.fromEntries(
    Object.entries({ from, to, warehouse: warehouseFilter }).filter(([, value]) => value),
  );
  const summarySearch = new URLSearchParams(summaryParams).toString();

  const summaryQuery = useQuery({
    queryKey: ['movements', 'summary', summaryParams],
    queryFn: () => api.get(`/movements/summary${summarySearch ? `?${summarySearch}` : ''}`),
    enabled: mode === 'summary',
  });

  // Line-by-line entry/exit ledger over the selected period (§9): every line
  // with its own day, so an operator can hand a shop the full in/out list.
  const ledgerParams = Object.fromEntries(
    Object.entries({ from, to, warehouse: warehouseFilter, type: typeFilter }).filter(([, value]) => value),
  );
  const ledgerSearch = new URLSearchParams(ledgerParams).toString();

  const ledgerQuery = useQuery({
    queryKey: ['movements', 'ledger', ledgerParams],
    queryFn: () => api.get(`/movements/ledger${ledgerSearch ? `?${ledgerSearch}` : ''}`),
    enabled: mode === 'ledger',
  });

  const summaryItems = summaryQuery.data?.items ?? [];
  const ledgerItems = ledgerQuery.data?.items ?? [];
  const summaryTotals = summaryQuery.data?.totals;
  const warehouseName = (warehouses ?? []).find((warehouse) => warehouse.id === warehouseFilter)?.nameFr;
  const periodLabel =
    from || to
      ? `${from || '…'} → ${to || '…'}`
      : t('catalog.movements.allDates');

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['movements'] });
    // Every movement changes the derived stock levels.
    queryClient.invalidateQueries({ queryKey: ['stock'] });
  };

  const createMovement = useMutation({
    mutationFn: (body) => api.post('/movements', body),
    meta: { successMessage: t('catalog.toast.movementCreated') },
    onSuccess: invalidate,
  });
  const updateMovement = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/movements/${id}`, body),
    meta: { successMessage: t('catalog.toast.movementUpdated') },
    onSuccess: invalidate,
  });
  const cancelMovement = useMutation({
    mutationFn: (id) => api.post(`/movements/${id}/cancel`),
    meta: { successMessage: t('catalog.toast.movementCancelled') },
    onSuccess: invalidate,
  });
  const removeMovement = useMutation({
    mutationFn: (id) => api.delete(`/movements/${id}`),
    meta: { successMessage: t('catalog.toast.movementDeleted') },
    onSuccess: invalidate,
  });

  const saving = createMovement.isPending || updateMovement.isPending;
  const mutationError = createMovement.error ?? updateMovement.error;

  const editing = Boolean(formDraft?.id);

  const openNew = () => {
    createMovement.reset();
    updateMovement.reset();
    setFormDraft(newMovementDraft());
  };

  const openEdit = (row) => {
    createMovement.reset();
    updateMovement.reset();
    setFormDraft(movementToDraft(row));
  };

  const closeForm = () => {
    createMovement.reset();
    updateMovement.reset();
    setFormDraft(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = draftToPayload(formDraft);
    if (formDraft.id) {
      await updateMovement.mutateAsync({ id: formDraft.id, ...payload });
    } else {
      await createMovement.mutateAsync(payload);
    }
    closeForm();
  };

  const confirmCancel = async () => {
    await cancelMovement.mutateAsync(cancelTarget.id);
    setCancelTarget(null);
  };

  const confirmDelete = async () => {
    await removeMovement.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const columns = [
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
      key: 'warehouse',
      header: t('catalog.movements.warehouse'),
      render: (row) => <span className="cell-sub">{row.warehouse?.nameFr ?? '—'}</span>,
    },
    {
      key: 'date',
      header: t('catalog.movements.date'),
      render: (row) => <span className="mono cell-sub">{formatPeriod(row.date, row.dateEnd)}</span>,
    },
    {
      key: 'quantity',
      header: t('catalog.movements.quantity'),
      align: 'end',
      render: (row) => (
        <span className="mono">
          {formatNumber((row.items ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0), language)}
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
        const editable = EDITABLE_SOURCES.includes(row.source);
        const active = row.status === 'active';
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
            {editable && active ? (
              <button
                type="button"
                className="icon-btn icon-btn--bare"
                onClick={() => openEdit(row)}
                aria-label={t('catalog.actions.edit')}
              >
                <Pencil size={15} strokeWidth={1.7} />
              </button>
            ) : null}
            {!system && active ? (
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

  const summaryColumns = [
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
      key: 'entry',
      header: t('catalog.movements.colEntry'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.entry, language)}</span>,
    },
    {
      key: 'exit',
      header: t('catalog.movements.colExit'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.exit, language)}</span>,
    },
    {
      key: 'balance',
      header: t('catalog.movements.colBalance'),
      align: 'end',
      render: (row) => <span className="mono">{formatNumber(row.balance, language)}</span>,
    },
  ];

  const ledgerColumns = [
    {
      key: 'date',
      header: t('catalog.movements.lineDate'),
      render: (row) => <span className="mono cell-sub">{String(row.date ?? '').slice(0, 10)}</span>,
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
      key: 'documentNumber',
      header: t('catalog.movements.number'),
      render: (row) => <span className="mono">{row.documentNumber}</span>,
    },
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
  ];

  return (
    <>
      <PageHeader
        meta={t('pages.movements.meta')}
        title={t('pages.movements.title')}
        subtitle={t('pages.movements.subtitle')}
        actions={
          mode === 'list' ? (
            <button type="button" className="btn btn--primary" onClick={openNew}>
              <Plus size={15} strokeWidth={2.2} />
              {t('catalog.movements.new')}
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => window.print()}
              disabled={
                mode === 'summary'
                  ? !summaryQuery.data || summaryItems.length === 0
                  : !ledgerQuery.data || ledgerItems.length === 0
              }
            >
              <Printer size={15} strokeWidth={1.8} />
              {mode === 'summary' ? t('catalog.movements.printSummary') : t('catalog.movements.printLedger')}
            </button>
          )
        }
      />

      <div className="toolbar">
        <div className="segmented" role="group">
          <button
            type="button"
            className={mode === 'list' ? 'is-active' : undefined}
            onClick={() => setMode('list')}
          >
            {t('catalog.movements.viewList')}
          </button>
          <button
            type="button"
            className={mode === 'summary' ? 'is-active' : undefined}
            onClick={() => setMode('summary')}
          >
            {t('catalog.movements.viewSummary')}
          </button>
          <button
            type="button"
            className={mode === 'ledger' ? 'is-active' : undefined}
            onClick={() => setMode('ledger')}
          >
            {t('catalog.movements.viewLedger')}
          </button>
        </div>

        {mode === 'list' ? (
          <div className="search">
            <Search size={15} strokeWidth={1.7} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('catalog.searchPlaceholder')}
            />
          </div>
        ) : null}

        {mode !== 'summary' ? (
          <select
            className="field__input field__input--select toolbar__select"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="">{t('catalog.movements.allTypes')}</option>
            {MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`catalog.movements.type_${type}`)}
              </option>
            ))}
          </select>
        ) : null}

        <DateRangeFilter from={from} to={to} onFromChange={setFrom} onToChange={setTo} />

        <select
          className="field__input field__input--select toolbar__select"
          value={warehouseFilter}
          onChange={(event) => setWarehouseFilter(event.target.value)}
        >
          <option value="">{t('catalog.stock.allWarehouses')}</option>
          {(warehouses ?? []).map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.nameFr}
            </option>
          ))}
        </select>
        <span className="toolbar__count">
          {mode === 'list'
            ? movements
              ? t('catalog.count', { count: movements.length })
              : '—'
            : mode === 'summary'
              ? summaryQuery.data
                ? t('catalog.count', { count: summaryItems.length })
                : '—'
              : ledgerQuery.data
                ? t('catalog.count', { count: ledgerItems.length })
                : '—'}
        </span>
      </div>

      {mode === 'list' ? (
        <DataTable
          columns={columns}
          rows={movements ?? []}
          empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
        />
      ) : mode === 'summary' ? (
        <DataTable
          columns={summaryColumns}
          rows={summaryItems}
          empty={summaryQuery.isPending ? t('catalog.loading') : t('catalog.movements.summaryEmpty')}
          footer={
            summaryTotals ? (
              <tr>
                <td>{t('catalog.movements.summaryTotal')}</td>
                <td />
                <td className="is-end mono">{formatNumber(summaryTotals.entry, language)}</td>
                <td className="is-end mono">{formatNumber(summaryTotals.exit, language)}</td>
                <td className="is-end mono">{formatNumber(summaryTotals.balance, language)}</td>
              </tr>
            ) : null
          }
        />
      ) : (
        <DataTable
          columns={ledgerColumns}
          rows={ledgerItems}
          empty={ledgerQuery.isPending ? t('catalog.loading') : t('catalog.movements.ledgerEmpty')}
        />
      )}

      <Modal
        open={Boolean(formDraft)}
        size="lg"
        title={editing ? t('catalog.movements.edit') : t('catalog.movements.new')}
        subtitle={editing ? t('catalog.movements.editHint') : t('catalog.movements.requiredHint')}
        onClose={closeForm}
        footer={
          <>
            <button type="button" className="btn" onClick={closeForm} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button
              type="submit"
              form="movement-form"
              className="btn btn--primary"
              disabled={saving || !formDraft || !draftIsComplete(formDraft)}
            >
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        <form id="movement-form" className="form" onSubmit={submit}>
          {mutationError ? <p className="form__error">{mutationError.message}</p> : null}
          {formDraft ? (
            <MovementForm
              draft={formDraft}
              setDraft={setFormDraft}
              warehouses={warehouses}
              products={products}
              orders={orders}
              customers={customers}
              editing={editing}
            />
          ) : null}
        </form>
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

      {mode === 'summary' ? (
        <Receipt
          kind={t('catalog.movements.summaryKind')}
          meta={[
            {
              label: t('catalog.movements.warehouse'),
              value: warehouseName ?? t('catalog.stock.allWarehouses'),
            },
            { label: t('catalog.movements.period'), value: periodLabel },
          ]}
          columns={[
            {
              key: 'product',
              header: t('catalog.movements.product'),
              render: (row) => row.product?.nameFr ?? '—',
            },
            {
              key: 'unit',
              header: t('catalog.movements.unit'),
              render: (row) => row.unit?.code ?? '—',
            },
            {
              key: 'entry',
              header: t('catalog.movements.colEntry'),
              align: 'end',
              render: (row) => formatNumber(row.entry, language),
            },
            {
              key: 'exit',
              header: t('catalog.movements.colExit'),
              align: 'end',
              render: (row) => formatNumber(row.exit, language),
            },
            {
              key: 'balance',
              header: t('catalog.movements.colBalance'),
              align: 'end',
              render: (row) => formatNumber(row.balance, language),
            },
          ]}
          rows={summaryItems}
          total={
            summaryTotals
              ? {
                  label: t('catalog.movements.summaryTotal'),
                  value: `↑ ${formatNumber(summaryTotals.entry, language)}  ↓ ${formatNumber(summaryTotals.exit, language)}`,
                }
              : undefined
          }
        />
      ) : null}

      {mode === 'ledger' ? (
        <Receipt
          kind={t('catalog.movements.ledgerKind')}
          meta={[
            {
              label: t('catalog.movements.warehouse'),
              value: warehouseName ?? t('catalog.stock.allWarehouses'),
            },
            { label: t('catalog.movements.period'), value: periodLabel },
          ]}
          columns={[
            {
              key: 'date',
              header: t('catalog.movements.lineDate'),
              render: (row) => String(row.date ?? '').slice(0, 10),
            },
            {
              key: 'type',
              header: t('catalog.movements.type'),
              render: (row) => t(`catalog.movements.type_${row.type}`),
            },
            {
              key: 'documentNumber',
              header: t('catalog.movements.number'),
              render: (row) => row.documentNumber,
            },
            {
              key: 'product',
              header: t('catalog.movements.product'),
              render: (row) => row.product?.nameFr ?? '—',
            },
            {
              key: 'unit',
              header: t('catalog.movements.unit'),
              render: (row) => row.unit?.code ?? '—',
            },
            {
              key: 'quantity',
              header: t('catalog.movements.quantity'),
              align: 'end',
              render: (row) => formatNumber(row.quantity, language),
            },
          ]}
          rows={ledgerItems}
        />
      ) : null}
    </>
  );
}
