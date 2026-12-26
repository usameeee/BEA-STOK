import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceList } from '../lib/useResource.js';
import { formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';

export default function Stock() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';
  const queryClient = useQueryClient();

  const [warehouse, setWarehouse] = useState('');
  const [search, setSearch] = useState('');

  const { data: warehouses } = useResourceList('warehouses');
  const { data: stock, isPending } = useResourceList('stock', { warehouse, search });

  const recompute = useMutation({
    mutationFn: () => api.post('/stock/recompute'),
    meta: { successMessage: t('catalog.toast.stockRecomputed') },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stock'] }),
  });

  const rows = stock ?? [];
  const maxQty = useMemo(
    () => rows.reduce((max, row) => Math.max(max, Number(row.quantity) || 0), 0),
    [rows],
  );

  const columns = [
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
      key: 'warehouse',
      header: t('catalog.stock.warehouse'),
      render: (row) => <span className="badge">{row.warehouse?.nameFr ?? '—'}</span>,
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
      render: (row) => {
        const value = Number(row.quantity) || 0;
        const width = maxQty > 0 ? Math.max(4, Math.round((value / maxQty) * 100)) : 0;
        return (
          <div className="stock-cell">
            <span className="mono stock-cell__value">{formatNumber(value, language)}</span>
            <span className="stock-cell__meter">
              <span className="stock-cell__bar" style={{ width: `${width}%` }} />
            </span>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        meta={t('pages.stock.meta')}
        title={t('pages.stock.title')}
        subtitle={t('pages.stock.subtitle')}
        actions={
          <button
            type="button"
            className="btn"
            onClick={() => recompute.mutate()}
            disabled={recompute.isPending}
          >
            <RefreshCw size={15} strokeWidth={1.9} />
            {recompute.isPending ? t('catalog.stock.recomputing') : t('catalog.stock.recompute')}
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
        <select
          className="field__input field__input--select toolbar__select"
          value={warehouse}
          onChange={(event) => setWarehouse(event.target.value)}
        >
          <option value="">{t('catalog.stock.allWarehouses')}</option>
          {(warehouses ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.nameFr}
            </option>
          ))}
        </select>
        <span className="toolbar__count">
          {stock ? t('catalog.count', { count: rows.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        empty={isPending ? t('catalog.loading') : t('catalog.stock.empty')}
      />
    </>
  );
}
