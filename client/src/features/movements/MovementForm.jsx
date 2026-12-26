import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';

import { Field, Select, TextInput, Textarea } from '../../components/ui/Field.jsx';
import { formatMoney } from '../../lib/format.js';
import { PAYMENT_METHODS, SOURCES_BY_TYPE } from './constants.js';

const EMPTY_LINE = { product: '', unit: '', quantity: '', date: '', unitPriceMRU: '' };

function today() {
  return new Date().toISOString().slice(0, 10);
}

function refId(value) {
  return value && typeof value === 'object' ? value.id : value ?? '';
}

function emptyLine(date) {
  return { ...EMPTY_LINE, date };
}

export function newMovementDraft() {
  const date = today();
  return {
    type: 'EXIT',
    source: 'transfer',
    warehouse: '',
    counterpartyWarehouse: '',
    order: '',
    customer: '',
    payment: { amountMRU: '', method: 'cash' },
    note: '',
    date,
    dateEnd: '',
    items: [emptyLine(date)],
  };
}

export function movementToDraft(movement) {
  const date = String(movement.date ?? '').slice(0, 10) || today();
  return {
    id: movement.id,
    type: movement.type ?? 'ENTRY',
    source: movement.source ?? 'adjustment',
    warehouse: refId(movement.warehouse),
    counterpartyWarehouse: refId(movement.counterpartyWarehouse),
    order: refId(movement.order),
    customer: refId(movement.sale?.customer),
    payment: { amountMRU: '', method: 'cash' },
    note: movement.note ?? '',
    date,
    dateEnd: String(movement.dateEnd ?? '').slice(0, 10),
    items: (movement.items ?? []).length
      ? movement.items.map((item) => ({
          product: refId(item.product),
          unit: refId(item.unit),
          quantity: item.quantity ?? '',
          date: String(item.date ?? '').slice(0, 10) || date,
          unitPriceMRU: item.unitPriceMRU ?? '',
        }))
      : [emptyLine(date)],
  };
}

export function draftIsComplete(draft) {
  const hasLine = draft.items.some((item) => item.product && Number(item.quantity) > 0);
  if (!draft.warehouse || !hasLine) return false;
  if (draft.source === 'transfer') {
    return Boolean(draft.counterpartyWarehouse) && draft.counterpartyWarehouse !== draft.warehouse;
  }
  return true;
}

export function draftToPayload(draft) {
  const items = draft.items
    .filter((item) => item.product && Number(item.quantity) > 0)
    .map((item) => ({
      product: item.product,
      unit: item.unit,
      quantity: Number(item.quantity),
      date: item.date || undefined,
      unitPriceMRU: Number(item.unitPriceMRU) || 0,
    }));

  const payload = {
    type: draft.type,
    source: draft.source,
    warehouse: draft.warehouse,
    note: draft.note.trim(),
    date: draft.date || undefined,
    items,
  };

  // A Bon may total several working days: `date` is the first day, `dateEnd`
  // the last one. Sales keep their own document date, so it is left out.
  if (draft.source !== 'sale') {
    payload.dateEnd = draft.dateEnd || null;
  }

  if (draft.source === 'transfer') {
    payload.counterpartyWarehouse = draft.counterpartyWarehouse;
  }
  if (draft.source === 'purchase' && draft.order) {
    payload.order = draft.order;
  }
  if (draft.source === 'sale') {
    if (draft.customer) payload.customer = draft.customer;
    const amount = Number(draft.payment?.amountMRU) || 0;
    if (amount > 0) {
      payload.payment = { amountMRU: amount, method: draft.payment?.method ?? 'cash' };
    }
  }

  return payload;
}

export function MovementForm({
  draft,
  setDraft,
  warehouses,
  products,
  orders,
  customers,
  editing = false,
  lockWarehouse = false,
  lockClassification = false,
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'fr';

  const productsById = new Map((products ?? []).map((product) => [product.id, product]));
  const isSale = draft.source === 'sale';
  const isTransfer = draft.source === 'transfer';
  const isPurchase = draft.source === 'purchase';

  const patch = (changes) => setDraft((prev) => ({ ...prev, ...changes }));

  const sources = SOURCES_BY_TYPE[draft.type] ?? [];

  const onTypeChange = (type) => {
    const allowed = SOURCES_BY_TYPE[type] ?? [];
    setDraft((prev) => ({
      ...prev,
      type,
      source: allowed.includes(prev.source) ? prev.source : allowed[0],
    }));
  };

  const updateLine = (index, changes) =>
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, position) => (position === index ? { ...item, ...changes } : item)),
    }));

  const onProductChange = (index, productId) => {
    const product = productsById.get(productId);
    updateLine(index, { product: productId, unit: refId(product?.unit), unitPriceMRU: '' });
  };

  const addLine = () => setDraft((prev) => ({ ...prev, items: [...prev.items, emptyLine(prev.date)] }));

  const removeLine = (index) =>
    setDraft((prev) => ({ ...prev, items: prev.items.filter((_, position) => position !== index) }));

  const total = draft.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPriceMRU) || 0),
    0,
  );

  return (
    <div className="form">
      <div className="form-grid">
        {!lockClassification ? (
          <>
            <Field label={t('catalog.movements.type')}>
              <Select value={draft.type} disabled={editing} onChange={(event) => onTypeChange(event.target.value)}>
                {Object.keys(SOURCES_BY_TYPE).map((type) => (
                  <option key={type} value={type}>
                    {t(`catalog.movements.type_${type}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('catalog.movements.source')}>
              <Select
                value={draft.source}
                disabled={editing}
                onChange={(event) => patch({ source: event.target.value })}
              >
                {sources.map((source) => (
                  <option key={source} value={source}>
                    {t(`catalog.movements.source_${source}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : null}
        <Field label={t('catalog.movements.date')}>
          <TextInput
            type="date"
            value={draft.date}
            onChange={(event) => patch({ date: event.target.value })}
          />
        </Field>
        {!isSale ? (
          <Field label={t('catalog.movements.dateEnd')} hint={t('catalog.movements.dateEndHint')}>
            <TextInput
              type="date"
              min={draft.date || undefined}
              value={draft.dateEnd}
              onChange={(event) => patch({ dateEnd: event.target.value })}
            />
          </Field>
        ) : null}
        <Field label={t('catalog.movements.warehouse')}>
          <Select
            value={draft.warehouse}
            disabled={editing || lockWarehouse}
            onChange={(event) => patch({ warehouse: event.target.value })}
          >
            <option value="">{t('catalog.movements.selectWarehouse')}</option>
            {(warehouses ?? []).map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.nameFr}
              </option>
            ))}
          </Select>
        </Field>

        {isTransfer ? (
          <Field
            label={
              draft.type === 'EXIT'
                ? t('catalog.movements.destination')
                : t('catalog.movements.origin')
            }
          >
            <Select
              value={draft.counterpartyWarehouse}
              disabled={editing}
              onChange={(event) => patch({ counterpartyWarehouse: event.target.value })}
            >
              <option value="">{t('catalog.movements.selectCounterparty')}</option>
              {(warehouses ?? [])
                .filter((warehouse) => warehouse.id !== draft.warehouse)
                .map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.nameFr}
                  </option>
                ))}
            </Select>
          </Field>
        ) : null}

        {isPurchase ? (
          <Field label={t('catalog.movements.order')}>
            <Select
              value={draft.order}
              disabled={editing}
              onChange={(event) => patch({ order: event.target.value })}
            >
              <option value="">{t('catalog.movements.selectOrder')}</option>
              {(orders ?? []).map((order) => (
                <option key={order.id} value={order.id}>
                  {order.orderNumber}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        {isSale ? (
          <Field label={t('catalog.sales.customer')}>
            <Select
              value={draft.customer}
              disabled={editing || lockClassification}
              onChange={(event) => patch({ customer: event.target.value })}
            >
              <option value="">{t('catalog.sales.noCustomer')}</option>
              {(customers ?? []).map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>

      {isSale ? (
        <section className="form-section">
          <div className="form-section__head">
            <span className="form-section__title">{t('catalog.movements.firstPayment')}</span>
          </div>
          <div className="form-grid">
            <Field label={t('catalog.sales.amountMRU')}>
              <TextInput
                className="mono"
                inputMode="decimal"
                value={draft.payment?.amountMRU ?? ''}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, payment: { ...prev.payment, amountMRU: event.target.value } }))
                }
              />
            </Field>
            <Field label={t('catalog.sales.method')}>
              <Select
                value={draft.payment?.method ?? 'cash'}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, payment: { ...prev.payment, method: event.target.value } }))
                }
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {t(`catalog.sales.method_${method}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </section>
      ) : null}

      <section className="form-section">
        <div className="form-section__head">
          <span className="form-section__title">{t('catalog.movements.items')}</span>
          <button type="button" className="btn btn--sm" onClick={addLine}>
            <Plus size={14} strokeWidth={2.2} />
            {t('catalog.movements.addItem')}
          </button>
        </div>

        <div className="container-lines">
          {draft.items.map((item, index) => (
            <div
              className={`container-line container-line--bon${isSale ? ' container-line--bon-sale' : ''}`}
              key={index}
            >
              <Field label={t('catalog.movements.product')}>
                <Select value={item.product} onChange={(event) => onProductChange(index, event.target.value)}>
                  <option value="">{t('catalog.movements.selectProduct')}</option>
                  {(products ?? []).map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku ? `${product.sku} · ` : ''}
                      {product.nameFr}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('catalog.movements.unit')}>
                <TextInput
                  value={productsById.get(item.product)?.unit?.code ?? ''}
                  readOnly
                  className="mono"
                  placeholder="—"
                />
              </Field>
              <Field label={t('catalog.movements.quantity')}>
                <TextInput
                  inputMode="decimal"
                  className="mono"
                  value={item.quantity}
                  onChange={(event) => updateLine(index, { quantity: event.target.value })}
                />
              </Field>
              <Field label={t('catalog.movements.lineDate')}>
                <TextInput
                  type="date"
                  value={item.date}
                  onChange={(event) => updateLine(index, { date: event.target.value })}
                />
              </Field>
              {isSale ? (
                <Field label={t('catalog.sales.unitPriceMRU')}>
                  <TextInput
                    inputMode="decimal"
                    className="mono"
                    value={item.unitPriceMRU}
                    onChange={(event) => updateLine(index, { unitPriceMRU: event.target.value })}
                  />
                </Field>
              ) : null}
              <button
                type="button"
                className="icon-btn icon-btn--bare icon-btn--danger container-line__remove"
                onClick={() => removeLine(index)}
                aria-label={t('catalog.movements.removeItem')}
              >
                <Trash2 size={15} strokeWidth={1.7} />
              </button>
            </div>
          ))}
          {!draft.items.length ? (
            <p className="field__hint">{t('catalog.movements.itemsEmpty')}</p>
          ) : null}
        </div>
      </section>

      {isSale ? (
        <div className="form-total">
          <span className="form-total__label">{t('catalog.sales.total')}</span>
          <span className="mono form-total__value">{formatMoney(total, 'MRU', language)}</span>
        </div>
      ) : null}

      <Field label={t('catalog.movements.note')}>
        <Textarea value={draft.note} onChange={(event) => patch({ note: event.target.value })} />
      </Field>
    </div>
  );
}
