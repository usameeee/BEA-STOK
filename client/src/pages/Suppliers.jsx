import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';

import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput, Textarea } from '../components/ui/Field.jsx';
import { useResourceList, useResourceMutations } from '../lib/useResource.js';

const EMPTY = {
  name: '',
  country: 'China',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
  status: 'active',
};

export default function Suppliers() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const { data: suppliers, isPending } = useResourceList('suppliers', { search });
  const { create, update, remove } = useResourceMutations('suppliers');

  const mutationError = create.error ?? update.error;
  const saving = create.isPending || update.isPending;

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
      header: t('catalog.suppliers.name'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.name}</span>
          {row.country ? <span className="cell-sub">{row.country}</span> : null}
        </div>
      ),
    },
    { key: 'contactPerson', header: t('catalog.suppliers.contactPerson') },
    { key: 'phone', header: t('catalog.suppliers.phone') },
    { key: 'email', header: t('catalog.suppliers.email') },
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
        meta={t('pages.suppliers.meta')}
        title={t('pages.suppliers.title')}
        subtitle={t('pages.suppliers.subtitle')}
        actions={
          <button type="button" className="btn btn--primary" onClick={openNew}>
            <Plus size={15} strokeWidth={2.2} />
            {t('catalog.suppliers.new')}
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
          {suppliers ? t('catalog.count', { count: suppliers.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={suppliers ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(draft)}
        title={draft?.id ? t('catalog.suppliers.edit') : t('catalog.suppliers.new')}
        onClose={closeEditor}
        footer={
          <>
            <button type="button" className="btn" onClick={closeEditor} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button type="submit" form="supplier-form" className="btn btn--primary" disabled={saving}>
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {draft ? (
          <form id="supplier-form" className="form" onSubmit={submit}>
            {mutationError ? <p className="form__error">{mutationError.message}</p> : null}

            <Field label={t('catalog.suppliers.name')}>
              <TextInput value={draft.name} onChange={bind('name')} required autoFocus />
            </Field>

            <div className="form-grid">
              <Field label={t('catalog.suppliers.country')}>
                <TextInput value={draft.country} onChange={bind('country')} />
              </Field>
              <Field label={t('catalog.suppliers.contactPerson')}>
                <TextInput value={draft.contactPerson} onChange={bind('contactPerson')} />
              </Field>
              <Field label={t('catalog.suppliers.phone')}>
                <TextInput value={draft.phone} onChange={bind('phone')} inputMode="tel" />
              </Field>
              <Field label={t('catalog.suppliers.email')}>
                <TextInput value={draft.email} onChange={bind('email')} type="email" />
              </Field>
            </div>

            <Field label={t('catalog.suppliers.address')}>
              <TextInput value={draft.address} onChange={bind('address')} />
            </Field>

            <Field label={t('catalog.suppliers.notes')}>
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
