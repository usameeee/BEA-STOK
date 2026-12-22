import { AUDIT_ACTIONS, DOCUMENT_STATUS } from '../config/constants.js';
import { Sale } from '../models/Sale.js';
import { SalePayment } from '../models/SalePayment.js';
import { httpError } from '../utils/httpError.js';
import { auditService } from './audit.service.js';
import { recomputeSaleTotals } from './sale.service.js';

async function reloadSale(saleId) {
  const sale = await Sale.findById(saleId);
  if (sale) await recomputeSaleTotals(sale);
  return sale;
}

export const salePaymentService = {
  async create(saleId, data) {
    const sale = await Sale.findById(saleId);
    if (!sale) throw httpError(404, 'Sale not found');
    if (sale.status === DOCUMENT_STATUS.cancelled) {
      throw httpError(409, 'Cannot add a payment to a cancelled sale');
    }

    const payment = await SalePayment.create({
      sale: sale._id,
      date: data.date ?? new Date(),
      amountMRU: data.amountMRU,
      method: data.method,
      note: data.note ?? '',
    });

    await reloadSale(sale._id);
    await auditService.record({ entity: 'SalePayment', action: AUDIT_ACTIONS.create, after: payment });
    return payment;
  },

  async update(id, data) {
    const payment = await SalePayment.findById(id);
    if (!payment) throw httpError(404, 'Payment not found');

    const before = payment.toJSON();

    if (data.date !== undefined) payment.date = data.date;
    if (data.amountMRU !== undefined) payment.amountMRU = data.amountMRU;
    if (data.method !== undefined) payment.method = data.method;
    if (data.note !== undefined) payment.note = data.note;
    if (data.status !== undefined) payment.status = data.status;

    await payment.save();

    await reloadSale(payment.sale);
    await auditService.record({ entity: 'SalePayment', action: AUDIT_ACTIONS.update, before, after: payment });
    return payment;
  },

  async remove(id) {
    const payment = await SalePayment.findById(id);
    if (!payment) throw httpError(404, 'Payment not found');

    const before = payment.toJSON();
    const saleId = payment.sale;
    await payment.deleteOne();
    await reloadSale(saleId);
    await auditService.record({ entity: 'SalePayment', action: AUDIT_ACTIONS.delete, before });
  },
};
