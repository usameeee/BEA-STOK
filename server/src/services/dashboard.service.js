import { CONTAINER_STATUS, DOCUMENT_STATUS, ORDER_STATUS, RECORD_STATUS } from '../config/constants.js';
import { Container } from '../models/Container.js';
import { Product } from '../models/Product.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Sale } from '../models/Sale.js';
import { StockItem } from '../models/StockItem.js';
import { Supplier } from '../models/Supplier.js';
import { Warehouse } from '../models/Warehouse.js';

// Containers still on the road (not yet fully arrived / closed).
const IN_TRANSIT = [
  CONTAINER_STATUS.preparing,
  CONTAINER_STATUS.inTransit,
  CONTAINER_STATUS.partiallyArrived,
];

// Orders that still owe goods or money to the supplier.
const OPEN_ORDERS = [ORDER_STATUS.draft, ORDER_STATUS.ordered, ORDER_STATUS.partiallyReceived];

function toNumber(value) {
  if (value == null) return 0;
  return Number(value.toString()) || 0;
}

// Aggregated counters for the dashboard (§17, Étape 8 — indicateurs).
export const dashboardService = {
  async summary() {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      productCount,
      supplierCount,
      openOrderCount,
      orderTotals,
      containerCount,
      transitCount,
      stockTotals,
      monthSales,
      todaySales,
    ] = await Promise.all([
      Product.countDocuments({ status: RECORD_STATUS.active }),
      Supplier.countDocuments({ status: RECORD_STATUS.active }),
      PurchaseOrder.countDocuments({ status: { $in: OPEN_ORDERS } }),
      PurchaseOrder.aggregate([
        { $match: { status: { $in: OPEN_ORDERS } } },
        { $group: { _id: null, remainingCNY: { $sum: '$remainingCNY' } } },
      ]),
      Container.countDocuments({ status: { $ne: CONTAINER_STATUS.cancelled } }),
      Container.countDocuments({ status: { $in: IN_TRANSIT } }),
      StockItem.aggregate([{ $group: { _id: null, quantity: { $sum: '$quantity' }, skus: { $sum: 1 } } }]),
      Sale.aggregate([
        { $match: { status: DOCUMENT_STATUS.active, date: { $gte: monthStart } } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$totalMRU' } } },
      ]),
      Sale.aggregate([
        { $match: { status: DOCUMENT_STATUS.active, date: { $gte: todayStart } } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$totalMRU' } } },
      ]),
    ]);

    // Warehouses are surfaced on the dashboard so stock can be managed from the
    // top of the page: each card carries its live stock totals (§9).
    const [warehouses, stockByWarehouse] = await Promise.all([
      Warehouse.find({ status: RECORD_STATUS.active }).sort({ createdAt: 1 }).exec(),
      StockItem.aggregate([
        { $group: { _id: '$warehouse', quantity: { $sum: '$quantity' }, skus: { $sum: 1 } } },
      ]),
    ]);

    const stockByWarehouseId = new Map(stockByWarehouse.map((row) => [String(row._id), row]));
    const warehouseSummary = warehouses.map((warehouse) => {
      const row = stockByWarehouseId.get(warehouse.id);
      return {
        id: warehouse.id,
        nameFr: warehouse.nameFr,
        nameAr: warehouse.nameAr,
        type: warehouse.type,
        isDefaultReceiving: warehouse.isDefaultReceiving,
        quantity: row?.quantity ?? 0,
        skus: row?.skus ?? 0,
      };
    });

    return {
      products: { count: productCount },
      suppliers: { count: supplierCount },
      orders: {
        open: openOrderCount,
        remainingCNY: toNumber(orderTotals[0]?.remainingCNY),
      },
      containers: { total: containerCount, inTransit: transitCount },
      stock: {
        quantity: stockTotals[0]?.quantity ?? 0,
        skus: stockTotals[0]?.skus ?? 0,
      },
      warehouses: warehouseSummary,
      sales: {
        todayCount: todaySales[0]?.count ?? 0,
        todayTotalMRU: todaySales[0]?.total ?? 0,
        monthCount: monthSales[0]?.count ?? 0,
        monthTotalMRU: monthSales[0]?.total ?? 0,
      },
    };
  },
};
