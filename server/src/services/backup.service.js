import { httpError } from '../utils/httpError.js';
import { AuditLog } from '../models/AuditLog.js';
import { Container } from '../models/Container.js';
import { Counter } from '../models/Counter.js';
import { Payment } from '../models/Payment.js';
import { Product } from '../models/Product.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Sale } from '../models/Sale.js';
import { SalePayment } from '../models/SalePayment.js';
import { StockItem } from '../models/StockItem.js';
import { StockMovement } from '../models/StockMovement.js';
import { Supplier } from '../models/Supplier.js';
import { Unit } from '../models/Unit.js';
import { Warehouse } from '../models/Warehouse.js';

// Business collections covered by a backup (§17). The User collection is
// intentionally excluded so credential hashes never leave the database.
const COLLECTIONS = {
  units: Unit,
  suppliers: Supplier,
  products: Product,
  warehouses: Warehouse,
  orders: PurchaseOrder,
  payments: Payment,
  containers: Container,
  stockItems: StockItem,
  stockMovements: StockMovement,
  sales: Sale,
  salePayments: SalePayment,
  counters: Counter,
  auditLogs: AuditLog,
};

export const backupService = {
  // Full dump of all business collections as plain JSON documents.
  async exportAll() {
    const entries = await Promise.all(
      Object.entries(COLLECTIONS).map(async ([key, Model]) => [key, await Model.find({}).lean()]),
    );

    return {
      app: 'bea-stok',
      version: 1,
      exportedAt: new Date().toISOString(),
      collections: Object.fromEntries(entries),
    };
  },

  // Restores a backup by upserting every document by its _id. Documents that
  // are absent from the file are left untouched (non-destructive merge).
  async importAll(payload) {
    if (!payload || typeof payload !== 'object' || typeof payload.collections !== 'object') {
      throw httpError(400, 'Invalid backup file.');
    }

    const summary = {};

    for (const [key, Model] of Object.entries(COLLECTIONS)) {
      const docs = payload.collections[key];
      if (!Array.isArray(docs) || docs.length === 0) {
        summary[key] = 0;
        continue;
      }

      const operations = docs
        .filter((doc) => doc && doc._id)
        .map((doc) => {
          const { _id, ...body } = doc;
          return { replaceOne: { filter: { _id }, replacement: body, upsert: true } };
        });

      if (operations.length === 0) {
        summary[key] = 0;
        continue;
      }

      const result = await Model.bulkWrite(operations, { ordered: false });
      summary[key] = result.upsertedCount + result.modifiedCount;
    }

    return { importedAt: new Date().toISOString(), summary };
  },
};
