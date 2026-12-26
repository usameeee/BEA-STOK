import { DOCUMENT_STATUS, PAYMENT_STATUS } from '../config/constants.js';
import { Customer } from '../models/Customer.js';
import { Sale } from '../models/Sale.js';
import { SalePayment } from '../models/SalePayment.js';
import { httpError } from '../utils/httpError.js';
import { round, toNumber } from './currency.service.js';
import { createCrudService } from './crud.service.js';

const SALE_POPULATE = ['warehouse', 'items.product', 'items.unit'];

// Customers are a plain reference collection, plus a derived account statement
// (§13): the debt is always read from the customer's active sales so the figure
// can never drift from the underlying documents.
export const customerService = {
  ...createCrudService(Customer, {
    searchFields: ['name', 'phone', 'address'],
    sort: { name: 1 },
  }),

  // Sales, payments and live balances for a single customer.
  async statement(id, { from, to } = {}) {
    const customer = await Customer.findById(id);
    if (!customer) throw httpError(404, 'Customer not found');

    const saleFilter = { customer: id };
    const range = {};
    if (from) {
      const start = new Date(from);
      if (!Number.isNaN(start.getTime())) range.$gte = start;
    }
    if (to) {
      const end = new Date(to);
      if (!Number.isNaN(end.getTime())) {
        if (typeof to === 'string' && to.length <= 10) end.setUTCHours(23, 59, 59, 999);
        range.$lte = end;
      }
    }
    if (Object.keys(range).length) saleFilter.date = range;

    const sales = await Sale.find(saleFilter)
      .populate(SALE_POPULATE)
      .sort({ date: -1, createdAt: -1 })
      .exec();

    const saleIds = sales.map((sale) => sale._id);
    const payments = await SalePayment.find({ sale: { $in: saleIds }, status: PAYMENT_STATUS.active })
      .sort({ date: 1, createdAt: 1 })
      .exec();

    const active = sales.filter((sale) => sale.status === DOCUMENT_STATUS.active);
    const totals = active.reduce(
      (acc, sale) => ({
        totalMRU: acc.totalMRU + toNumber(sale.totalMRU),
        paidMRU: acc.paidMRU + toNumber(sale.paidMRU),
        debtMRU: acc.debtMRU + toNumber(sale.remainingMRU),
      }),
      { totalMRU: 0, paidMRU: 0, debtMRU: 0 },
    );

    return {
      customer,
      sales,
      payments,
      totals: {
        sales: active.length,
        totalMRU: round(totals.totalMRU),
        paidMRU: round(totals.paidMRU),
        debtMRU: round(totals.debtMRU),
      },
    };
  },

  // Balances for every customer, used by the list page (debt column).
  async balances() {
    const rows = await Sale.aggregate([
      { $match: { status: DOCUMENT_STATUS.active, customer: { $ne: null } } },
      {
        $group: {
          _id: '$customer',
          totalMRU: { $sum: '$totalMRU' },
          paidMRU: { $sum: '$paidMRU' },
          debtMRU: { $sum: '$remainingMRU' },
          sales: { $sum: 1 },
        },
      },
    ]);

    return rows.map((row) => ({
      customerId: String(row._id),
      totalMRU: round(toNumber(row.totalMRU)),
      paidMRU: round(toNumber(row.paidMRU)),
      debtMRU: round(toNumber(row.debtMRU)),
      sales: row.sales,
    }));
  },
};
