import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';

import { Field, Select, TextInput, Textarea } from '../../components/ui/Field.jsx';
import { CONTAINER_TYPES } from './constants.js';

const EMPTY_LINE = { order: '', product: '', unit: '', qty: '' };

function today() {
  return new Date().toISOString().slice(0, 10);
}

function refId(value) {
  return value && typeof value === 'object' ? value.id : value ?? '';
}

export function newContainerDraft() {
  return {
    type: '40ft',
    departureDate: today(),
    arrivalDate: '',
    notes: '',
    shippingCostCNY: '',
    shippingCostMRU: '',
    items: [{ ...EMPTY_LINE }],
  };
}

export function containerToDraft(container) {
  return {
    id: container.id,
    type: container.type ?? '40ft',
    departureDate: String(container.departureDate ?? '').slice(0, 10),
    arrivalDate: String(container.arrivalDate ?? '').slice(0, 10),
    notes: container.notes ?? '',
    shippingCostCNY: container.shippingCostCNY ?? '',
    shippingCostMRU: container.shippingCostMRU ?? '',
    items: (container.items ?? []).length
      ? container.items.map((item) => ({
          order: refId(item.order),
          product: refId(item.product),
          unit: refId(item.unit),
          qty: item.qty ?? '',
        }))
      : [{ ...EMPTY_LINE }],
  };
}

export function draftIsComplete(draft) {
  return draft.items.some(
    (item) => item.order && item.product && item.unit && Number(item.qty) > 0,
  );
}

export function draftToPayload(draft) {
  return {
    type: draft.type,
    departureDate: draft.departureDate || undefined,
    arrivalDate: draft.arrivalDate || undefined,
    notes: draft.notes,
    shippingCostCNY: Number(draft.shippingCostCNY) || 0,
    shippingCostMRU: Number(draft.shippingCostMRU) || 0,
    items: draft.items
      .filter((item) => item.order && item.product && item.unit && Number(item.qty) > 0)
      .map((item) => ({
        order: item.order,
        product: item.product,
        unit: item.unit,
        qty: Number(item.qty) || 0,
      })),
  };
}

export function ContainerForm({ draft, setDraft, orders, units }) {
  const { t } = useTranslation();

  const ordersById = new Map((orders ?? []).map((order) => [order.id, order]));
  const unitsById = new Map((units ?? []).map((unit) => [unit.id, unit]));

  const patch = (changes) => setDraft((prev) => ({ ...prev, ...changes }));

  const updateLine = (index, changes) =>
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, position) => (position === index ? { ...item, ...changes } : item)),
    }));

  // Lines available for a container row come from the selected purchase order.
  const orderLines = (orderId) => ordersById.get(orderId)?.items ?? [];

  const onOrderChange = (index, orderId) =>
    updateLine(index, { order: orderId, product: '', unit: '', qty: '' });

  const onProductChange = (index, orderId, productId) => {
    const line = orderLines(orderId).find((entry) => refId(entry.product) === productId);
    const remaining = line
      ? (Number(line.qtyOrdered) || 0) - (Number(line.qtyReceived) || 0)
      : 0;
    updateLine(index, {
      product: productId,
      unit: refId(line?.unit),
      qty: remaining > 0 ? remaining : '',
    });
  };

  const addLine = () => setDraft((prev) => ({ ...prev, items: [...prev.items, { ...EMPTY_LINE }] }));

  const removeLine = (index) =>
    setDraft((prev) => ({ ...prev, items: prev.items.filter((_, position) => position !== index) }));

  return (
    <div className="form">
      <div className="form-grid">
        <Field label={t('catalog.containers.type')}>
          <Select value={draft.type} onChange={(event) => patch({ type: event.target.value })}>
            {CONTAINER_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`catalog.containers.type_${type}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('catalog.containers.departureDate')}>
          <TextInput
            type="date"
            value={draft.departureDate}
            onChange={(event) => patch({ departureDate: event.target.value })}
          />
        </Field>
        <Field label={t('catalog.containers.arrivalDate')}>
          <TextInput
            type="date"
            value={draft.arrivalDate}
            onChange={(event) => patch({ arrivalDate: event.target.value })}
          />
        </Field>
      </div>

      <section className="form-section">
        <div className="form-section__head">
          <span className="form-section__title">{t('catalog.containers.items')}</span>
          <button type="button" className="btn btn--sm" onClick={addLine}>
            <Plus size={14} strokeWidth={2.2} />
            {t('catalog.containers.addItem')}
          </button>
        </div>

        <div className="container-lines">
          {draft.items.map((item, index) => {
            const lines = orderLines(item.order);
            return (
              <div className="container-line" key={index}>
                <Field label={t('catalog.containers.order')}>
                  <Select value={item.order} onChange={(event) => onOrderChange(index, event.target.value)}>
                    <option value="">{t('catalog.containers.selectOrder')}</option>
                    {(orders ?? []).map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.orderNumber} · {order.supplier?.name ?? '—'}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('catalog.containers.product')}>
                  <Select
                    value={item.product}
                    onChange={(event) => onProductChange(index, item.order, event.target.value)}
                    disabled={!item.order}
                  >
                    <option value="">{t('catalog.containers.selectProduct')}</option>
                    {lines.map((line) => (
                      <option key={refId(line.product)} value={refId(line.product)}>
                        {line.product?.sku ? `${line.product.sku} · ` : ''}
                        {line.product?.nameFr ?? '—'}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('catalog.containers.unit')}>
                  <TextInput
                    value={unitsById.get(item.unit)?.code ?? ''}
                    readOnly
                    className="mono"
                    placeholder="—"
                  />
                </Field>
                <Field label={t('catalog.containers.qty')}>
                  <TextInput
                    inputMode="decimal"
                    className="mono"
                    value={item.qty}
                    onChange={(event) => updateLine(index, { qty: event.target.value })}
                  />
                </Field>
                <button
                  type="button"
                  className="icon-btn icon-btn--bare icon-btn--danger container-line__remove"
                  onClick={() => removeLine(index)}
                  aria-label={t('catalog.containers.removeItem')}
                >
                  <Trash2 size={15} strokeWidth={1.7} />
                </button>
              </div>
            );
          })}
          {!draft.items.length ? (
            <p className="field__hint">{t('catalog.containers.itemsEmpty')}</p>
          ) : null}
        </div>
      </section>

      <div className="form-grid">
        <Field label={t('catalog.containers.shippingCostCNY')}>
          <TextInput
            inputMode="decimal"
            className="mono"
            value={draft.shippingCostCNY}
            onChange={(event) => patch({ shippingCostCNY: event.target.value })}
          />
        </Field>
        <Field label={t('catalog.containers.shippingCostMRU')}>
          <TextInput
            inputMode="decimal"
            className="mono"
            value={draft.shippingCostMRU}
            onChange={(event) => patch({ shippingCostMRU: event.target.value })}
          />
        </Field>
      </div>

      <Field label={t('catalog.containers.notes')}>
        <Textarea value={draft.notes} onChange={(event) => patch({ notes: event.target.value })} />
      </Field>
    </div>
  );
}
