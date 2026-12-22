import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';

import { Field, Select, TextInput, Textarea } from '../../components/ui/Field.jsx';
import { formatMoney } from '../../lib/format.js';

const EMPTY_ITEM = { product: '', unit: '', qtyOrdered: '', unitPriceCNY: '' };

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function newOrderDraft() {
  return {
    supplier: '',
    orderDate: today(),
    status: 'ordered',
    notes: '',
    items: [{ ...EMPTY_ITEM }],
  };
}

export function orderToDraft(order) {
  return {
    id: order.id,
    supplier: order.supplier?.id ?? '',
    orderDate: String(order.orderDate ?? '').slice(0, 10) || today(),
    status: order.status === 'draft' ? 'draft' : 'ordered',
    notes: order.notes ?? '',
    items: (order.items ?? []).length
      ? order.items.map((item) => ({
          product: item.product?.id ?? '',
          unit: item.unit?.id ?? '',
          qtyOrdered: item.qtyOrdered ?? '',
          unitPriceCNY: item.unitPriceCNY ?? '',
        }))
      : [{ ...EMPTY_ITEM }],
  };
}

export function draftIsComplete(draft) {
  return (
    Boolean(draft.supplier) &&
    draft.items.some((item) => item.product && item.unit && Number(item.qtyOrdered) > 0)
  );
}

export function draftToPayload(draft) {
  return {
    supplier: draft.supplier,
    orderDate: draft.orderDate || undefined,
    status: draft.status,
    notes: draft.notes,
    items: draft.items
      .filter((item) => item.product && item.unit && Number(item.qtyOrdered) > 0)
      .map((item) => ({
        product: item.product,
        unit: item.unit,
        qtyOrdered: Number(item.qtyOrdered) || 0,
        unitPriceCNY: Number(item.unitPriceCNY) || 0,
      })),
  };
}

export function OrderForm({ draft, setDraft, products, units, suppliers, language }) {
  const { t } = useTranslation();

  const patch = (changes) => setDraft((prev) => ({ ...prev, ...changes }));

  const updateItem = (index, changes) =>
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, position) => (position === index ? { ...item, ...changes } : item)),
    }));

  const onProductChange = (index, productId) => {
    const product = (products ?? []).find((entry) => entry.id === productId);
    updateItem(index, {
      product: productId,
      unit: product?.unit?.id ?? '',
      unitPriceCNY: '',
    });
  };

  const addItem = () => setDraft((prev) => ({ ...prev, items: [...prev.items, { ...EMPTY_ITEM }] }));

  const removeItem = (index) =>
    setDraft((prev) => ({ ...prev, items: prev.items.filter((_, position) => position !== index) }));

  const total = draft.items.reduce(
    (sum, item) => sum + (Number(item.qtyOrdered) || 0) * (Number(item.unitPriceCNY) || 0),
    0,
  );

  return (
    <div className="form">
      <div className="form-grid">
        <Field label={t('catalog.orders.supplier')}>
          <Select value={draft.supplier} onChange={(event) => patch({ supplier: event.target.value })}>
            <option value="">{t('catalog.orders.noSupplier')}</option>
            {(suppliers ?? []).map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('catalog.orders.orderDate')}>
          <TextInput
            type="date"
            value={draft.orderDate}
            onChange={(event) => patch({ orderDate: event.target.value })}
          />
        </Field>
      </div>

      <section className="form-section">
        <div className="form-section__head">
          <span className="form-section__title">{t('catalog.orders.items')}</span>
          <button type="button" className="btn btn--sm" onClick={addItem}>
            <Plus size={14} strokeWidth={2.2} />
            {t('catalog.orders.addItem')}
          </button>
        </div>

        <div className="order-items">
          {draft.items.map((item, index) => (
            <div className="order-item" key={index}>
              <Field label={t('catalog.orders.product')}>
                <Select value={item.product} onChange={(event) => onProductChange(index, event.target.value)}>
                  <option value="">{t('catalog.orders.selectProduct')}</option>
                  {(products ?? []).map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku} · {product.nameFr}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('catalog.orders.unit')}>
                <Select value={item.unit} onChange={(event) => updateItem(index, { unit: event.target.value })}>
                  <option value="">—</option>
                  {(units ?? []).map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.code}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('catalog.orders.qty')}>
                <TextInput
                  inputMode="decimal"
                  value={item.qtyOrdered}
                  onChange={(event) => updateItem(index, { qtyOrdered: event.target.value })}
                />
              </Field>
              <Field label={t('catalog.orders.unitPrice')}>
                <TextInput
                  inputMode="decimal"
                  className="mono"
                  value={item.unitPriceCNY}
                  onChange={(event) => updateItem(index, { unitPriceCNY: event.target.value })}
                />
              </Field>
              <button
                type="button"
                className="icon-btn icon-btn--bare icon-btn--danger order-item__remove"
                onClick={() => removeItem(index)}
                aria-label={t('catalog.orders.removeItem')}
              >
                <Trash2 size={15} strokeWidth={1.7} />
              </button>
            </div>
          ))}
          {!draft.items.length ? <p className="field__hint">{t('catalog.orders.itemsEmpty')}</p> : null}
        </div>

        <div className="order-total-line">
          <span className="order-total-line__label">{t('catalog.orders.orderTotal')}</span>
          <span className="order-total-line__value mono">{formatMoney(total, 'CNY', language)}</span>
        </div>
      </section>

      <Field label={t('catalog.orders.notes')}>
        <Textarea value={draft.notes} onChange={(event) => patch({ notes: event.target.value })} />
      </Field>

      <Field label={t('catalog.status.label')}>
        <Select value={draft.status} onChange={(event) => patch({ status: event.target.value })}>
          <option value="draft">{t('catalog.orders.status_draft')}</option>
          <option value="ordered">{t('catalog.orders.status_ordered')}</option>
        </Select>
      </Field>
    </div>
  );
}
