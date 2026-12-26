import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';

import { api } from '../lib/api.js';
import { useResourceList, useResourceMutations } from '../lib/useResource.js';
import { formatMoney, formatNumber } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput, Textarea } from '../components/ui/Field.jsx';

const EMPTY = { name: '', phone: '', address: '', notes: '', status: 'active' };

export default function Customers() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';

  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const { data: customers, isPending } = useResourceList('customers', { search });
  const { data: balances } = useQuery({
    queryKey: ['customers', 'balances'],
    queryFn: () => api.get('/customers/balances'),
    select: (data) => data.items ?? [],
  });
  const { create, update, remove } = useResourceMutations('customers');

  const mutationError = create.error ?? update.error;
  const saving = create.isPending || update.isPending;

  const balanceById = new Map((balances ?? []).map((balance) => [balance.customerId, balance]));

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

  const bind = (key) => (event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }));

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

  const confirmDelete = async () => {
    await remove.mutateAsync(toDelete.id);
    setToDelete(null);
  };

  const columns = [
    {
      key: 'name',
      header: t('catalog.customers.name'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.name}</span>
          {row.phone ? <span className="cell-sub mono">{row.phone}</span> : null}
        </div>
      ),
    },
    { key: 'address', header: t('catalog.customers.address') },
    {
      key: 'sales',
      header: t('catalog.customers.salesCount'),
      align: 'end',
      render: (row) => {
        const balance = balanceById.get(row.id);
        return <span className="mono">{balance ? formatNumber(balance.sales, language) : '—'}</span>;
      },
    },
    {
      key: 'debt',
      header: t('catalog.customers.debt'),
      align: 'end',
      render: (row) => {
        const balance = balanceById.get(row.id);
        const debt = balance ? Number(balance.debtMRU) || 0 : 0;
        return (
          <span className={`mono${debt > 0 ? ' is-debt' : ''}`}>
            {balance ? formatMoney(debt, 'MRU', language) : '—'}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge${row.status === 'active' ? ' badge--ok' : ''}`}>
          {t(`catalog.status.${row.status}`)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => (
        <div className="row-actions">
          <Link
            className="icon-btn icon-btn--bare"
            to={`/customers/${row.id}`}
            aria-label={t('catalog.customers.open')}
          >
            <Eye size={15} strokeWidth={1.7} />
          </Link>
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
    <>
      <PageHeader
        meta={t('pages.customers.meta')}
        title={t('pages.customers.title')}
        subtitle={t('pages.customers.subtitle')}
        actions={
          <button type="button" className="btn btn--primary" onClick={openNew}>
            <Plus size={15} strokeWidth={2.2} />
            {t('catalog.customers.new')}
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
        <span className="toolbar__count">
          {customers ? t('catalog.count', { count: customers.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={customers ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(draft)}
        title={draft?.id ? t('catalog.customers.edit') : t('catalog.customers.new')}
        onClose={closeEditor}
        footer={
          <>
            <button type="button" className="btn" onClick={closeEditor} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button type="submit" form="customer-form" className="btn btn--primary" disabled={saving}>
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {draft ? (
          <form id="customer-form" className="form" onSubmit={submit}>
            {mutationError ? <p className="form__error">{mutationError.message}</p> : null}

            <Field label={t('catalog.customers.name')}>
              <TextInput value={draft.name} onChange={bind('name')} required autoFocus />
            </Field>

            <div className="form-grid">
              <Field label={t('catalog.customers.phone')}>
                <TextInput value={draft.phone} onChange={bind('phone')} inputMode="tel" />
              </Field>
              <Field label={t('catalog.customers.address')}>
                <TextInput value={draft.address} onChange={bind('address')} />
              </Field>
            </div>

            <Field label={t('catalog.customers.notes')}>
              <Textarea value={draft.notes} onChange={bind('notes')} />
            </Field>

            <Field label={t('catalog.status.label')}>
              <Select value={draft.status} onChange={bind('status')}>
                <option value="active">{t('catalog.status.active')}</option>
                <option value="archived">{t('catalog.status.archived')}</option>
              </Select>
            </Field>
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
