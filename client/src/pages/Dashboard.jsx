import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';

import { api } from '../lib/api.js';
import { formatMoney, formatNumber } from '../lib/format.js';
import { NAV_GROUPS } from '../app/navigation.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';

function Kpi({ label, value, hint }) {
  return (
    <div className="kpi">
      <div className="kpi__label">{label}</div>
      <div className="kpi__value">{value}</div>
      {hint ? <div className="kpi__hint">{hint}</div> : null}
    </div>
  );
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';

  const { data: health, isPending, isError, dataUpdatedAt } = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get('/health'),
    refetchInterval: 30_000,
  });

  const { data: kpi } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.get('/dashboard/summary'),
    refetchInterval: 60_000,
  });

  const apiState = isPending ? 'checking' : isError ? 'offline' : 'online';
  const apiBadgeVariant = apiState === 'online' ? 'ok' : apiState === 'offline' ? 'danger' : 'warn';
  const database = health?.database ?? 'unknown';
  const modules = NAV_GROUPS.flatMap((group) => group.items).filter((item) => item.to !== '/dashboard');

  const dash = '—';

  return (
    <>
      <PageHeader
        meta={t('pages.dashboard.meta')}
        title={t('pages.dashboard.title')}
        subtitle={t('pages.dashboard.subtitle')}
      />

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t('catalog.warehouses.title')}</h2>
          <Link to="/warehouses" className="section__link">
            {t('catalog.warehouses.manage')}
            <ArrowRight size={14} strokeWidth={2} />
          </Link>
        </div>
        <div className="warehouse-grid warehouse-grid--compact">
          {(kpi?.warehouses ?? []).map((warehouse) => (
            <Link className="warehouse-card" key={warehouse.id} to={`/warehouses/${warehouse.id}`}>
              <div className="warehouse-card__head">
                <span className="badge">{t(`catalog.warehouses.type_${warehouse.type}`)}</span>
                {warehouse.isDefaultReceiving ? (
                  <span className="badge badge--ok">{t('catalog.warehouses.defaultYes')}</span>
                ) : null}
              </div>
              <div className="warehouse-card__body">
                <h3 className="warehouse-card__name">{warehouse.nameFr}</h3>
                {warehouse.nameAr ? (
                  <span className="warehouse-card__name-ar" dir="rtl">
                    {warehouse.nameAr}
                  </span>
                ) : null}
              </div>
              <div className="warehouse-card__stats">
                <div className="warehouse-card__stat">
                  <span className="warehouse-card__stat-value mono">
                    {formatNumber(warehouse.quantity, language)}
                  </span>
                  <span className="warehouse-card__stat-label">{t('catalog.warehouses.units')}</span>
                </div>
                <div className="warehouse-card__stat">
                  <span className="warehouse-card__stat-value mono">
                    {formatNumber(warehouse.skus, language)}
                  </span>
                  <span className="warehouse-card__stat-label">{t('catalog.warehouses.references')}</span>
                </div>
              </div>
            </Link>
          ))}
          {!kpi?.warehouses?.length ? (
            <p className="table-state">{t('catalog.warehouses.none')}</p>
          ) : null}
        </div>
      </section>

      <div className="kpi-grid">
        <Kpi
          label={t('kpi.salesMonth')}
          value={kpi ? formatMoney(kpi.sales.monthTotalMRU, 'MRU', language) : dash}
          hint={kpi ? t('kpi.salesCount', { count: kpi.sales.monthCount }) : null}
        />
        <Kpi
          label={t('kpi.salesToday')}
          value={kpi ? formatMoney(kpi.sales.todayTotalMRU, 'MRU', language) : dash}
          hint={kpi ? t('kpi.salesCount', { count: kpi.sales.todayCount }) : null}
        />
        <Kpi
          label={t('kpi.openOrders')}
          value={kpi ? formatNumber(kpi.orders.open, language) : dash}
          hint={kpi ? t('kpi.dueLabel', { value: formatMoney(kpi.orders.remainingCNY, 'CNY', language) }) : null}
        />
        <Kpi
          label={t('kpi.containersInTransit')}
          value={kpi ? formatNumber(kpi.containers.inTransit, language) : dash}
          hint={kpi ? t('kpi.ofTotal', { value: formatNumber(kpi.containers.total, language) }) : null}
        />
        <Kpi label={t('kpi.articles')} value={kpi ? formatNumber(kpi.products.count, language) : dash} />
        <Kpi
          label={t('kpi.stockUnits')}
          value={kpi ? formatNumber(kpi.stock.quantity, language) : dash}
          hint={kpi ? t('kpi.refCount', { count: kpi.stock.skus }) : null}
        />
      </div>

      <section className="card section">
        <div className="card__head">
          <span className="card__title">{t('common.systemStatus')}</span>
          <span className={`badge badge--${apiBadgeVariant}`}>{t(`common.apiState.${apiState}`)}</span>
        </div>
        <div className="metrics">
          <div className="metric">
            <div className="metric__label">{t('common.api')}</div>
            <div className="metric__value metric__value--sm">{health?.service ?? '—'}</div>
          </div>
          <div className="metric">
            <div className="metric__label">{t('common.database')}</div>
            <div className="metric__value metric__value--sm">{t(`status.${database}`)}</div>
          </div>
          <div className="metric">
            <div className="metric__label">{t('common.lastChecked')}</div>
            <div className="metric__value metric__value--sm">
              {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : '—'}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <h2 className="section__title">{t('common.modules')}</h2>
        <div className="launcher">
          {modules.map((item) => (
            <Link key={item.to} to={item.to} className="launcher__item">
              <span className="launcher__icon">
                <item.icon size={20} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <span className="launcher__title">{t(item.labelKey)}</span>
              <span className="launcher__meta">{t(`pages.${item.pageKey}.meta`)}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
