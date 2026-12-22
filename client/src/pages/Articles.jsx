import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';

import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../components/ui/Field.jsx';
import { useResourceList, useResourceMutations } from '../lib/useResource.js';
import { uploadImage } from '../lib/cloudinary.js';

const EMPTY = {
  sku: '',
  nameFr: '',
  nameAr: '',
  category: '',
  unit: '',
  supplier: '',
  imageUrl: '',
  imagePublicId: '',
  status: 'active',
};

function toDraft(row) {
  return {
    id: row.id,
    sku: row.sku,
    nameFr: row.nameFr,
    nameAr: row.nameAr ?? '',
    category: row.category ?? '',
    unit: row.unit?.id ?? '',
    supplier: row.supplier?.id ?? '',
    imageUrl: row.imageUrl ?? '',
    imagePublicId: row.imagePublicId ?? '',
    status: row.status,
  };
}

export default function Articles() {
  const { t } = useTranslation();

  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const fileInput = useRef(null);

  const { data: products, isPending } = useResourceList('products', { search });
  const { data: units } = useResourceList('units');
  const { data: suppliers } = useResourceList('suppliers');
  const { create, update, remove } = useResourceMutations('products');

  const mutationError = create.error ?? update.error;
  const saving = create.isPending || update.isPending;

  const openNew = () => {
    create.reset();
    update.reset();
    setUploadError(null);
    setDraft({ ...EMPTY });
  };

  const openEdit = (row) => {
    create.reset();
    update.reset();
    setUploadError(null);
    setDraft(toDraft(row));
  };

  const closeEditor = () => {
    create.reset();
    update.reset();
    setUploadError(null);
    setDraft(null);
  };

  const bind = (key) => (event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }));

  const onFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    try {
      const result = await uploadImage(file);
      setDraft((prev) => ({ ...prev, imageUrl: result.url, imagePublicId: result.publicId }));
    } catch {
      setUploadError(t('catalog.articles.photoError'));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const { id, ...draftFields } = draft;
    const payload = { ...draftFields, supplier: draftFields.supplier || null };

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
      key: 'photo',
      header: '',
      render: (row) =>
        row.imageUrl ? (
          <span className="thumb">
            <img src={row.imageUrl} alt="" loading="lazy" />
          </span>
        ) : (
          <span className="thumb thumb--empty">
            <ImagePlus size={15} strokeWidth={1.5} />
          </span>
        ),
    },
    {
      key: 'sku',
      header: t('catalog.articles.sku'),
      render: (row) => <span className="mono">{row.sku}</span>,
    },
    {
      key: 'name',
      header: t('catalog.articles.nameFr'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{row.nameFr}</span>
          {row.nameAr ? <span className="cell-sub" dir="rtl">{row.nameAr}</span> : null}
        </div>
      ),
    },
    { key: 'category', header: t('catalog.articles.category'), render: (row) => row.category || '—' },
    {
      key: 'unit',
      header: t('catalog.articles.unit'),
      render: (row) => <span className="badge">{row.unit?.code ?? '—'}</span>,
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
        meta={t('pages.articles.meta')}
        title={t('pages.articles.title')}
        subtitle={t('pages.articles.subtitle')}
        actions={
          <button type="button" className="btn btn--primary" onClick={openNew}>
            <Plus size={15} strokeWidth={2.2} />
            {t('catalog.articles.new')}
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
          {products ? t('catalog.count', { count: products.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={products ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(draft)}
        title={draft?.id ? t('catalog.articles.edit') : t('catalog.articles.new')}
        onClose={closeEditor}
        footer={
          <>
            <button type="button" className="btn" onClick={closeEditor} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button type="submit" form="product-form" className="btn btn--primary" disabled={saving || uploading}>
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        {draft ? (
          <form id="product-form" className="form" onSubmit={submit}>
            {mutationError ? <p className="form__error">{mutationError.message}</p> : null}

            <div className="photo-field">
              <span className="photo-field__preview">
                {draft.imageUrl ? (
                  <img src={draft.imageUrl} alt="" />
                ) : (
                  <ImagePlus size={22} strokeWidth={1.4} />
                )}
              </span>
              <div className="photo-field__side">
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={onFileChange}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? t('catalog.articles.photoUploading') : t('catalog.articles.photoUpload')}
                </button>
                {draft.imageUrl ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setDraft((prev) => ({ ...prev, imageUrl: '', imagePublicId: '' }))}
                  >
                    {t('catalog.articles.photoRemove')}
                  </button>
                ) : null}
                {uploadError ? (
                  <span className="field__error">{uploadError}</span>
                ) : (
                  <span className="field__hint">{t('catalog.articles.photoHint')}</span>
                )}
              </div>
            </div>

            <div className="form-grid">
              <Field
                label={t('catalog.articles.sku')}
                hint={draft.id ? undefined : t('catalog.articles.skuHint')}
              >
                <TextInput
                  value={draft.sku}
                  onChange={bind('sku')}
                  className="mono"
                  required={Boolean(draft.id)}
                  autoFocus
                />
              </Field>
              <Field label={t('catalog.articles.category')}>
                <TextInput value={draft.category} onChange={bind('category')} />
              </Field>
              <Field label={t('catalog.articles.nameFr')}>
                <TextInput value={draft.nameFr} onChange={bind('nameFr')} required />
              </Field>
              <Field label={t('catalog.articles.nameAr')}>
                <TextInput value={draft.nameAr} onChange={bind('nameAr')} dir="rtl" />
              </Field>
              <Field label={t('catalog.articles.unit')}>
                <Select value={draft.unit} onChange={bind('unit')} required>
                  <option value="">—</option>
                  {(units ?? []).map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.code} · {unit.labelFr}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('catalog.articles.supplier')}>
                <Select value={draft.supplier} onChange={bind('supplier')}>
                  <option value="">{t('catalog.articles.noSupplier')}</option>
                  {(suppliers ?? []).map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('catalog.status.label')}>
                <Select value={draft.status} onChange={bind('status')}>
                  <option value="active">{t('catalog.status.active')}</option>
                  <option value="archived">{t('catalog.status.archived')}</option>
                </Select>
              </Field>
            </div>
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
