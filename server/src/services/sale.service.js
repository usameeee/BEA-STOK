import {
  AUDIT_ACTIONS,
  DOCUMENT_PREFIXES,
  DOCUMENT_STATUS,
  MOVEMENT_SOURCES,
  MOVEMENT_TYPES,
  PAYMENT_STATUS,
} from '../config/constants.js';
import { Sale } from '../models/Sale.js';
import { SalePayment } from '../models/SalePayment.js';
import { StockMovement } from '../models/StockMovement.js';
import { httpError } from '../utils/httpError.js';
import { auditService } from './audit.service.js';
import { round, toNumber } from './currency.service.js';
import { nextDocumentNumber } from './numbering.service.js';
import { stockService } from './stock.service.js';

const DETAIL_POPULATE = ['warehouse', 'customer', 'items.product', 'items.unit', 'movement'];

function computeTotal(items) {
  return (items ?? []).reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unitPriceMRU) || 0),
    0,
  );
}

// Single source of truth for the sale → customer payments → balance chain.
// Called after every payment mutation and after sale edits.
export async function recomputeSaleTotals(sale) {
  const payments = await SalePayment.find({ sale: sale._id, status: PAYMENT_STATUS.active });

  const paid = round(payments.reduce((sum, payment) => sum + toNumber(payment.amountMRU), 0));

  sale.paidMRU = paid;
  sale.remainingMRU = round(toNumber(sale.totalMRU) - paid);

  await sale.save();
  return sale;
}

// Maps sale lines to the movement/Bon line shape, keeping each line's own day.
function toMovementItems(items, fallbackDate) {
  return (items ?? []).map((item) => ({
    product: item.product,
    unit: item.unit,
    quantity: item.qty,
    date: item.date ?? fallbackDate,
    unitPriceMRU: item.unitPriceMRU ?? 0,
  }));
}

function toStockCheck(items) {
  return (items ?? []).map((item) => ({ product: item.product, quantity: item.qty }));
}

async function populate(sale) {
  await sale.populate(DETAIL_POPULATE);
  return sale;
}

export const saleService = {
  async getById(id) {
    const sale = await Sale.findById(id).populate(DETAIL_POPULATE).exec();
    if (!sale) throw httpError(404, 'Sale not found');

    const payments = await SalePayment.find({ sale: sale._id })
      .sort({ date: 1, createdAt: 1 })
      .exec();
    return { sale, payments };
  },

  // Records the sale and posts the matching EXIT bon, which is the Bon de
  // sortie the user created (§11.2). An optional first instalment may be
  // collected at the same time (§11.3).
  async create(data) {
    await stockService.assertStockAvailable(data.warehouse, toStockCheck(data.items));

    const date = data.date ?? new Date();
    const saleNumber = await nextDocumentNumber(DOCUMENT_PREFIXES.sale);

    const sale = new Sale({
      saleNumber,
      date,
      warehouse: data.warehouse,
      customer: data.customer ?? null,
      items: data.items.map((item) => ({
        product: item.product,
        unit: item.unit,
        qty: item.qty,
        unitPriceMRU: item.unitPriceMRU ?? 0,
        date: item.date ?? date,
      })),
      totalMRU: computeTotal(data.items),
      status: DOCUMENT_STATUS.active,
    });

    const movement = await StockMovement.create({
      documentNumber: await nextDocumentNumber(DOCUMENT_PREFIXES.exit),
      type: MOVEMENT_TYPES.exit,
      source: MOVEMENT_SOURCES.sale,
      warehouse: data.warehouse,
      sale: sale._id,
      items: toMovementItems(sale.items, date),
      date,
      note: sale.saleNumber,
      status: DOCUMENT_STATUS.active,
    });

    await stockService.applyMovement(movement, 1);

    sale.movement = movement._id;

    if (data.payment && toNumber(data.payment.amountMRU) > 0) {
      await SalePayment.create({
        sale: sale._id,
        date,
        amountMRU: data.payment.amountMRU,
        method: data.payment.method,
        note: data.payment.note ?? '',
      });
    }

    await recomputeSaleTotals(sale);

    const created = await populate(sale);
    await auditService.record({ entity: 'Sale', action: AUDIT_ACTIONS.create, after: created });
    return created;
  },

  // Cancellation reverses the EXIT bon and returns stock to the warehouse (§11.4).
  async cancel(id) {
    const sale = await Sale.findById(id);
    if (!sale) throw httpError(404, 'Sale not found');
    if (sale.status === DOCUMENT_STATUS.cancelled) return populate(sale);

    const before = sale.toJSON();

    if (sale.movement) {
      const movement = await StockMovement.findById(sale.movement);
      if (movement && movement.status === DOCUMENT_STATUS.active) {
        await stockService.applyMovement(movement, -1);
        movement.status = DOCUMENT_STATUS.cancelled;
        await movement.save();
      }
    }

    sale.status = DOCUMENT_STATUS.cancelled;
    await sale.save();

    const cancelled = await populate(sale);
    await auditService.record({ entity: 'Sale', action: AUDIT_ACTIONS.cancel, before, after: cancelled });
    return cancelled;
  },

  // Deletes a sale and everything attached to it: its EXIT bon is reversed
  // (returning stock to the warehouse) and removed, its customer payments are
  // dropped, then the sale itself goes.
  async remove(id) {
    const sale = await Sale.findById(id);
    if (!sale) throw httpError(404, 'Sale not found');

    const before = sale.toJSON();

    if (sale.movement) {
      const movement = await StockMovement.findById(sale.movement);
      if (movement) {
        if (movement.status === DOCUMENT_STATUS.active) {
          await stockService.applyMovement(movement, -1);
        }
        await movement.deleteOne();
      }
    }

    await SalePayment.deleteMany({ sale: sale._id });
    await sale.deleteOne();
    await auditService.record({ entity: 'Sale', action: AUDIT_ACTIONS.delete, before });
  },
};
