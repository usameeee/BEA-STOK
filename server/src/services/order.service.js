import { AUDIT_ACTIONS, DOCUMENT_PREFIXES, DOCUMENT_STATUS, ORDER_STATUS } from '../config/constants.js';
import { Payment } from '../models/Payment.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { httpError } from '../utils/httpError.js';
import { dateRangeFilter } from '../utils/dateRange.js';
import { auditService } from './audit.service.js';
import { deriveReceiptStatus, recomputeOrderTotals } from './currency.service.js';
import { nextDocumentNumber } from './numbering.service.js';
import { stockService } from './stock.service.js';

const DETAIL_POPULATE = ['supplier', 'items.product', 'items.unit'];
const LIST_POPULATE = ['supplier', 'items.product', 'items.unit'];

export const orderService = {
  async list({ search, from, to } = {}) {
    const filter = {};
    const term = typeof search === 'string' ? search.trim() : '';

    const range = dateRangeFilter(from, to);
    if (range) filter.orderDate = range;

    if (term) {
      filter.$or = [
        { orderNumber: { $regex: term, $options: 'i' } },
        { notes: { $regex: term, $options: 'i' } },
      ];
    }

    return PurchaseOrder.find(filter).populate(LIST_POPULATE).sort({ createdAt: -1 }).exec();
  },

  async getById(id) {
    const order = await PurchaseOrder.findById(id).populate(DETAIL_POPULATE).exec();
    if (!order) throw httpError(404, 'Order not found');

    const payments = await Payment.find({ order: order._id }).sort({ date: 1, createdAt: 1 }).exec();
    return { order, payments };
  },

  async create(data) {
    const orderNumber = await nextDocumentNumber(DOCUMENT_PREFIXES.order);

    const order = new PurchaseOrder({
      orderNumber,
      supplier: data.supplier,
      orderDate: data.orderDate ?? new Date(),
      items: data.items ?? [],
      notes: data.notes ?? '',
      status: data.status === ORDER_STATUS.draft ? ORDER_STATUS.draft : ORDER_STATUS.ordered,
    });

    await order.save();
    await recomputeOrderTotals(order);
    await order.populate(DETAIL_POPULATE);
    await auditService.record({ entity: 'PurchaseOrder', action: AUDIT_ACTIONS.create, after: order });
    return order;
  },

  async update(id, data) {
    const order = await PurchaseOrder.findById(id);
    if (!order) throw httpError(404, 'Order not found');
    if (order.status === ORDER_STATUS.cancelled) {
      throw httpError(409, 'Cancelled orders cannot be edited');
    }

    const before = order.toJSON();

    if (data.supplier !== undefined) order.supplier = data.supplier;
    if (data.orderDate !== undefined) order.orderDate = data.orderDate;
    if (data.notes !== undefined) order.notes = data.notes;
    if (data.items !== undefined) order.items = data.items;
    if (data.status !== undefined) {
      order.status = data.status === ORDER_STATUS.draft ? ORDER_STATUS.draft : ORDER_STATUS.ordered;
    }
    order.status = deriveReceiptStatus(order);

    await order.save();
    await recomputeOrderTotals(order);
    await order.populate(DETAIL_POPULATE);
    await auditService.record({ entity: 'PurchaseOrder', action: AUDIT_ACTIONS.update, before, after: order });
    return order;
  },

  async cancel(id) {
    const order = await PurchaseOrder.findById(id);
    if (!order) throw httpError(404, 'Order not found');
    if (order.status === ORDER_STATUS.cancelled) return order;

    const before = order.toJSON();

    // No stock has been posted in this phase; cancellation is free to apply.
    // Payments are a separate financial record and are preserved (default §12.3).
    order.status = ORDER_STATUS.cancelled;
    await order.save();
    await order.populate(DETAIL_POPULATE);
    await auditService.record({ entity: 'PurchaseOrder', action: AUDIT_ACTIONS.cancel, before, after: order });
    return order;
  },

  async remove(id) {
    const order = await PurchaseOrder.findById(id);
    if (!order) throw httpError(404, 'Order not found');

    const before = order.toJSON();

    // Drop the arrival bons this order posted, returning their stock first.
    const movements = await StockMovement.find({ order: order._id }).exec();
    for (const movement of movements) {
      // eslint-disable-next-line no-await-in-loop
      if (movement.status === DOCUMENT_STATUS.active) {
        // eslint-disable-next-line no-await-in-loop
        await stockService.applyMovement(movement, -1);
      }
      // eslint-disable-next-line no-await-in-loop
      await movement.deleteOne();
    }

    // Payments are part of the order and go with it.
    await Payment.deleteMany({ order: order._id });
    await order.deleteOne();
    await auditService.record({ entity: 'PurchaseOrder', action: AUDIT_ACTIONS.delete, before });
  },
};
