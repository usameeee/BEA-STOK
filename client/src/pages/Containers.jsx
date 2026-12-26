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
import { CONTAINER_STATUS_CLASS } from '../features/containers/constants.js';
import { ContainerDetail } from '../features/containers/ContainerDetail.jsx';
import {
  ContainerForm,
  containerToDraft,
  draftIsComplete,
  draftToPayload,
  newContainerDraft,
} from '../features/containers/ContainerForm.jsx';

export default function Containers() {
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

  const { data: containers, isPending } = useResourceList('containers', { search, from, to });
  const { data: orders } = useResourceList('orders');
  const { data: units } = useResourceList('units');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['containers'] });

  const createContainer = useMutation({
    mutationFn: (body) => api.post('/containers', body),
    meta: { successMessage: t('catalog.toast.containerCreated') },
    onSuccess: invalidate,
  });
  const updateContainer = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/containers/${id}`, body),
    meta: { successMessage: t('catalog.toast.containerUpdated') },
    onSuccess: invalidate,
  });
  const cancelContainer = useMutation({
    mutationFn: (id) => api.post(`/containers/${id}/cancel`),
    meta: { successMessage: t('catalog.toast.containerCancelled') },
    onSuccess: invalidate,
  });
  const removeContainer = useMutation({
    mutationFn: (id) => api.delete(`/containers/${id}`),
    meta: { successMessage: t('catalog.toast.containerDeleted') },
    onSuccess: invalidate,
  });

  const saving = createContainer.isPending || updateContainer.isPending;
  const mutationError = createContainer.error ?? updateContainer.error;

  const openNew = () => {
    createContainer.reset();
    updateContainer.reset();
    setFormDraft(newContainerDraft());
  };

  const openEdit = (row) => {
    createContainer.reset();
    updateContainer.reset();
    setFormDraft(containerToDraft(row));
  };

  const closeForm = () => {
    createContainer.reset();
    updateContainer.reset();
    setFormDraft(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = draftToPayload(formDraft);
    if (formDraft.id) {
      await updateContainer.mutateAsync({ id: formDraft.id, ...payload });
    } else {
      await createContainer.mutateAsync(payload);
    }
    closeForm();
  };

  const confirmCancel = async () => {
    await cancelContainer.mutateAsync(cancelTarget.id);
    setCancelTarget(null);
  };

  const confirmDelete = async () => {
    await removeContainer.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const columns = [
    {
      key: 'containerNumber',
      header: t('catalog.containers.number'),
      render: (row) => <span className="mono">{row.containerNumber}</span>,
    },
    {
      key: 'type',
      header: t('catalog.containers.type'),
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-primary">{t(`catalog.containers.type_${row.type}`)}</span>
          <span className="cell-sub mono">{String(row.departureDate ?? '').slice(0, 10)}</span>
        </div>
      ),
    },
    {
      key: 'content',
      header: t('catalog.containers.content'),
      align: 'end',
      render: (row) => (
        <span className="mono">
          {formatNumber((row.items ?? []).reduce((sum, item) => sum + (Number(item.qty) || 0), 0), language)}
        </span>
      ),
    },
    {
      key: 'shippingCost',
      header: t('catalog.containers.shipping'),
      align: 'end',
      render: (row) => <span className="mono">{formatMoney(row.shippingCostCNY, 'CNY', language)}</span>,
    },
    {
      key: 'status',
      header: t('catalog.status.label'),
      render: (row) => (
        <span className={`badge ${CONTAINER_STATUS_CLASS[row.status] ?? ''}`}>
          {t(`catalog.containers.status_${row.status}`)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => {
        const terminal = row.status === 'closed' || row.status === 'cancelled';
        const hasArrived = (row.items ?? []).some((item) => Number(item.qtyArrived) > 0);
        return (
          <div className="row-actions">
            <button
              type="button"
              className="icon-btn icon-btn--bare"
              onClick={() => setViewId(row.id)}
              aria-label={t('catalog.containers.view')}
            >
              <Eye size={15} strokeWidth={1.7} />
            </button>
            {!terminal ? (
              <button
                type="button"
                className="icon-btn icon-btn--bare"
                onClick={() => openEdit(row)}
                aria-label={t('catalog.actions.edit')}
              >
                <Pencil size={15} strokeWidth={1.7} />
              </button>
            ) : null}
            {!terminal && !hasArrived ? (
              <button
                type="button"
                className="icon-btn icon-btn--bare icon-btn--danger"
                onClick={() => setCancelTarget(row)}
                aria-label={t('catalog.containers.cancelContainer')}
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

  return (
    <>
      <PageHeader
        meta={t('pages.containers.meta')}
        title={t('pages.containers.title')}
        subtitle={t('pages.containers.subtitle')}
        actions={
          <button type="button" className="btn btn--primary" onClick={openNew}>
            <Plus size={15} strokeWidth={2.2} />
            {t('catalog.containers.new')}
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
          {containers ? t('catalog.count', { count: containers.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={containers ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />

      <Modal
        open={Boolean(formDraft)}
        size="lg"
        title={formDraft?.id ? t('catalog.containers.edit') : t('catalog.containers.new')}
        subtitle={t('catalog.containers.requiredHint')}
        onClose={closeForm}
        footer={
          <>
            <button type="button" className="btn" onClick={closeForm} disabled={saving}>
              {t('catalog.actions.cancel')}
            </button>
            <button
              type="submit"
              form="container-form"
              className="btn btn--primary"
              disabled={saving || !formDraft || !draftIsComplete(formDraft)}
            >
              {saving ? t('catalog.actions.saving') : t('catalog.actions.save')}
            </button>
          </>
        }
      >
        <form id="container-form" className="form" onSubmit={submit}>
          {mutationError ? <p className="form__error">{mutationError.message}</p> : null}
          {formDraft ? (
            <ContainerForm
              draft={formDraft}
              setDraft={setFormDraft}
              orders={orders}
              units={units}
            />
          ) : null}
        </form>
      </Modal>

      <ContainerDetail containerId={viewId} onClose={() => setViewId(null)} language={language} />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        busy={cancelContainer.isPending}
        title={t('catalog.containers.cancelTitle')}
        message={t('catalog.containers.cancelMessage')}
        confirmLabel={t('catalog.containers.cancelContainer')}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        busy={removeContainer.isPending}
        title={t('catalog.containers.deleteTitle')}
        message={t('catalog.containers.deleteMessage')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
