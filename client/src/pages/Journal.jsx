import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useResourceList } from '../lib/useResource.js';
import { formatDateTime } from '../lib/format.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { DateRangeFilter } from '../components/ui/DateRangeFilter.jsx';
import { AUDIT_ACTIONS, AUDIT_ACTION_CLASS, AUDIT_ENTITIES } from '../features/audit/constants.js';

export default function Journal() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';

  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data: entries, isPending } = useResourceList('audit', {
    entity: entityFilter,
    action: actionFilter,
    limit: 200,
    from,
    to,
  });

  const columns = [
    {
      key: 'at',
      header: t('catalog.journal.at'),
      render: (row) => <span className="mono cell-sub">{formatDateTime(row.at, language)}</span>,
    },
    {
      key: 'entity',
      header: t('catalog.journal.entity'),
      render: (row) => <span className="badge">{t(`catalog.journal.entity_${row.entity}`)}</span>,
    },
    {
      key: 'description',
      header: t('catalog.journal.reference'),
      render: (row) => <span className="mono cell-sub">{row.description || row.entityId || '—'}</span>,
    },
    {
      key: 'action',
      header: t('catalog.journal.action'),
      render: (row) => (
        <span className={`badge ${AUDIT_ACTION_CLASS[row.action] ?? ''}`}>
          {t(`catalog.journal.action_${row.action}`)}
        </span>
      ),
    },
    {
      key: 'user',
      header: t('catalog.journal.user'),
      render: (row) => <span className="cell-sub">{row.user?.displayName || row.user?.username || '—'}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        meta={t('pages.journal.meta')}
        title={t('pages.journal.title')}
        subtitle={t('pages.journal.subtitle')}
      />

      <div className="toolbar">
        <select
          className="field__input field__input--select toolbar__select"
          value={entityFilter}
          onChange={(event) => setEntityFilter(event.target.value)}
        >
          <option value="">{t('catalog.journal.allEntities')}</option>
          {AUDIT_ENTITIES.map((entity) => (
            <option key={entity} value={entity}>
              {t(`catalog.journal.entity_${entity}`)}
            </option>
          ))}
        </select>
        <select
          className="field__input field__input--select toolbar__select"
          value={actionFilter}
          onChange={(event) => setActionFilter(event.target.value)}
        >
          <option value="">{t('catalog.journal.allActions')}</option>
          {AUDIT_ACTIONS.map((action) => (
            <option key={action} value={action}>
              {t(`catalog.journal.action_${action}`)}
            </option>
          ))}
        </select>
        <DateRangeFilter from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        <span className="toolbar__count">
          {entries ? t('catalog.count', { count: entries.length }) : '—'}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={entries ?? []}
        empty={isPending ? t('catalog.loading') : t('catalog.noResults')}
      />
    </>
  );
}
