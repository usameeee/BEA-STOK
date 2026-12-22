import { ORDER_STATUS, PAYMENT_STATUS } from '../config/constants.js';
import { Payment } from '../models/Payment.js';

// Reads a stored money value (Decimal128 or number) as a plain number.
export function toNumber(value) {
  if (value == null) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const parsed = Number(value.toString());
  return Number.isFinite(parsed) ? parsed : 0;
}

export function round(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

// Order total is the sum of (qtyOrdered × unitPriceCNY) across all lines.
export function computeOrderTotal(items = []) {
  const total = items.reduce(
    (sum, item) => sum + toNumber(item.qtyOrdered) * toNumber(item.unitPriceCNY),
    0,
  );
  return round(total);
}

// Weighted average rate = Σ paidMRU / Σ paidCNY over active payments.
export function computeAverageRate(paidMRU, paidCNY) {
  if (paidCNY <= 0) return 0;
  return round(paidMRU / paidCNY, 4);
}

// Receipt-derived status (§7.4). Draft/cancelled states are preserved as-is.
export function deriveReceiptStatus(order) {
  if (order.status === ORDER_STATUS.draft || order.status === ORDER_STATUS.cancelled) {
    return order.status;
  }

  const ordered = order.items.reduce((sum, item) => sum + toNumber(item.qtyOrdered), 0);
  const received = order.items.reduce((sum, item) => sum + toNumber(item.qtyReceived), 0);

  if (received <= 0) return ORDER_STATUS.ordered;
  if (received < ordered) return ORDER_STATUS.partiallyReceived;
  return ORDER_STATUS.received;
}

// Single source of truth for the order → payment → rate chain.
// Called after every payment mutation and after order edits.
export async function recomputeOrderTotals(order) {
  const payments = await Payment.find({
    order: order._id,
    status: PAYMENT_STATUS.active,
  });

  const paidCNY = round(payments.reduce((sum, payment) => sum + toNumber(payment.amountCNY), 0));
  const paidMRU = round(payments.reduce((sum, payment) => sum + toNumber(payment.amountMRU), 0));
  const totalCNY = computeOrderTotal(order.items);

  order.totalCNY = totalCNY;
  order.paidCNY = paidCNY;
  order.paidMRU = paidMRU;
  order.averageRate = computeAverageRate(paidMRU, paidCNY);
  order.remainingCNY = round(totalCNY - paidCNY);

  await order.save();
  return order;
}
