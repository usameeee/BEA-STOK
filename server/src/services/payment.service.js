import { AUDIT_ACTIONS, ORDER_STATUS } from '../config/constants.js';
import { Payment } from '../models/Payment.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { httpError } from '../utils/httpError.js';
import { auditService } from './audit.service.js';
import { recomputeOrderTotals, round, toNumber } from './currency.service.js';

async function reloadOrder(orderId) {
  const order = await PurchaseOrder.findById(orderId);
  if (order) await recomputeOrderTotals(order);
  return order;
}

export const paymentService = {
  async create(orderId, data) {
    const order = await PurchaseOrder.findById(orderId);
    if (!order) throw httpError(404, 'Order not found');
    if (order.status === ORDER_STATUS.cancelled) {
      throw httpError(409, 'Cannot add a payment to a cancelled order');
    }

    const payment = await Payment.create({
      order: order._id,
      date: data.date ?? new Date(),
      amountCNY: data.amountCNY,
      amountMRU: data.amountMRU,
      rate: round(toNumber(data.amountMRU) / toNumber(data.amountCNY), 4),
      method: data.method,
      note: data.note ?? '',
    });

    await reloadOrder(order._id);
    await auditService.record({ entity: 'Payment', action: AUDIT_ACTIONS.create, after: payment });
    return payment;
  },

  async update(id, data) {
    const payment = await Payment.findById(id);
    if (!payment) throw httpError(404, 'Payment not found');

    const before = payment.toJSON();

    if (data.date !== undefined) payment.date = data.date;
    if (data.amountCNY !== undefined) payment.amountCNY = data.amountCNY;
    if (data.amountMRU !== undefined) payment.amountMRU = data.amountMRU;
    if (data.method !== undefined) payment.method = data.method;
    if (data.note !== undefined) payment.note = data.note;
    if (data.status !== undefined) payment.status = data.status;

    payment.rate = round(toNumber(payment.amountMRU) / toNumber(payment.amountCNY), 4);
    await payment.save();

    await reloadOrder(payment.order);
    await auditService.record({ entity: 'Payment', action: AUDIT_ACTIONS.update, before, after: payment });
    return payment;
  },

  async remove(id) {
    const payment = await Payment.findById(id);
    if (!payment) throw httpError(404, 'Payment not found');

    const before = payment.toJSON();
    const orderId = payment.order;
    await payment.deleteOne();
    await reloadOrder(orderId);
    await auditService.record({ entity: 'Payment', action: AUDIT_ACTIONS.delete, before });
  },
};
