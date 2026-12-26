import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

import {
  AUDIT_ACTIONS,
  DOCUMENT_PREFIXES,
  DOCUMENT_STATUS,
  MOVEMENT_SOURCES,
  MOVEMENT_TYPES,
  RECORD_STATUS,
  WAREHOUSE_TYPES,
} from '../config/constants.js';
import { Product } from '../models/Product.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { Unit } from '../models/Unit.js';
import { Warehouse } from '../models/Warehouse.js';
import { dateRangeFilter } from '../utils/dateRange.js';
import { httpError } from '../utils/httpError.js';
import { auditService } from './audit.service.js';
import { toNumber } from './currency.service.js';
import { nextDocumentNumber } from './numbering.service.js';
import { saleService } from './sale.service.js';
import { stockService } from './stock.service.js';

// Container arrivals are the only system-generated bons. Every other Bon —
// a sortie bound for a warehouse or a sale, an entrée coming from a warehouse
// or a purchase — is created by hand through the Bon form (§5.10, §9).
const SYSTEM_SOURCES = [MOVEMENT_SOURCES.purchaseArrival];

// Bare bons (no linked document) can be edited; transfers and sales are
// cancelled then recreated so their pairs stay consistent.
const EDITABLE_SOURCES = [MOVEMENT_SOURCES.adjustment, MOVEMENT_SOURCES.return];

const DETAIL_POPULATE = [
  'warehouse',
  'counterpartyWarehouse',
  'order',
  'sale',
  'container',
  'items.product',
  'items.unit',
];

const LIST_POPULATE = [
  'warehouse',
  'counterpartyWarehouse',
  'order',
  'items.product',
  'items.unit',
];

function prefixFor(type) {
  return type === MOVEMENT_TYPES.entry ? DOCUMENT_PREFIXES.entry : DOCUMENT_PREFIXES.exit;
}

// Arriving goods land in the receiving warehouse (grand dépôt by default, §9.1).
async function resolveReceivingWarehouse() {
  return (
    (await Warehouse.findOne({
      isDefaultReceiving: true,
      status: RECORD_STATUS.active,
    })) ||
    (await Warehouse.findOne({
      type: WAREHOUSE_TYPES.main,
      status: RECORD_STATUS.active,
    }))
  );
}

function assertNotSystemSource(source) {
  if (SYSTEM_SOURCES.includes(source)) {
    throw httpError(400, 'System movements cannot be created manually');
  }
}

// Every line carries its own day so one Bon can total several days at once (§9).
function normalizeItems(items, fallbackDate) {
  return (items ?? []).map((item) => ({
    product: item.product,
    unit: item.unit,
    quantity: item.quantity,
    date: item.date ? new Date(item.date) : fallbackDate,
    unitPriceMRU: item.unitPriceMRU ?? 0,
  }));
}

async function populate(movement) {
  await movement.populate(DETAIL_POPULATE);
  return movement;
}

export const movementService = {
  async list({ search, type, source, warehouse, from, to } = {}) {
    const filter = {};
    if (type) filter.type = type;
    if (source) filter.source = source;
    if (warehouse) filter.warehouse = warehouse;

    const range = dateRangeFilter(from, to);
    if (range) filter.date = range;

    const term = typeof search === 'string' ? search.trim() : '';
    if (term) {
      filter.$or = [
        { documentNumber: { $regex: term, $options: 'i' } },
        { note: { $regex: term, $options: 'i' } },
      ];
    }

    return StockMovement.find(filter)
      .populate(LIST_POPULATE)
      .sort({ date: -1, createdAt: -1 })
      .exec();
  },

  // Aggregates entry/exit quantities per product over an optional date range,
  // using each line's own day so several days can be totalled at once (§9).
  async summary({ from, to, warehouse } = {}) {
    const match = { status: DOCUMENT_STATUS.active };
    if (warehouse) match.warehouse = new mongoose.Types.ObjectId(warehouse);

    const range = dateRangeFilter(from, to);
    const pipeline = [{ $match: match }, { $unwind: '$items' }];

    if (range) {
      pipeline.push({
        $match: {
          $expr: {
            $and: [
              { $gte: [{ $ifNull: ['$items.date', '$date'] }, range.$gte] },
              { $lte: [{ $ifNull: ['$items.date', '$date'] }, range.$lte] },
            ],
          },
        },
      });
    }

    pipeline.push(
      {
        $group: {
          _id: { product: '$items.product', unit: '$items.unit' },
          entry: {
            $sum: { $cond: [{ $eq: ['$type', MOVEMENT_TYPES.entry] }, '$items.quantity', 0] },
          },
          exit: {
            $sum: { $cond: [{ $eq: ['$type', MOVEMENT_TYPES.exit] }, '$items.quantity', 0] },
          },
        },
      },
      { $sort: { entry: -1, exit: -1 } },
    );

    const grouped = await StockMovement.aggregate(pipeline).exec();

    const [products, units] = await Promise.all([
      Product.find({ _id: { $in: grouped.map((row) => row._id.product) } }).exec(),
      Unit.find({ _id: { $in: grouped.map((row) => row._id.unit) } }).exec(),
    ]);

    const productById = new Map(products.map((product) => [product.id, product]));
    const unitById = new Map(units.map((unit) => [unit.id, unit]));

    const items = grouped.map((row) => {
      const product = productById.get(String(row._id.product));
      const unit = unitById.get(String(row._id.unit));
      const entry = toNumber(row.entry);
      const exit = toNumber(row.exit);

      return {
        id: `${row._id.product}-${row._id.unit}`,
        product: product
          ? { id: product.id, nameFr: product.nameFr, nameAr: product.nameAr, sku: product.sku }
          : null,
        unit: unit ? { id: unit.id, code: unit.code } : null,
        entry,
        exit,
        balance: entry - exit,
      };
    });

    const totals = items.reduce(
      (acc, item) => ({ entry: acc.entry + item.entry, exit: acc.exit + item.exit }),
      { entry: 0, exit: 0 },
    );
    totals.balance = totals.entry - totals.exit;

    return { items, totals };
  },

  // Detailed entry / exit ledger over an optional date range: every line with
  // its own day, the document it belongs to and its direction (§9). Used by the
  // "liste détaillée des entrées / sorties" so an operator can hand a shop the
  // full in/out list for a given period, product by product.
  async ledger({ from, to, warehouse, type } = {}) {
    const match = { status: DOCUMENT_STATUS.active };
    if (warehouse) match.warehouse = new mongoose.Types.ObjectId(warehouse);
    if (type) match.type = type;

    const range = dateRangeFilter(from, to);
    const pipeline = [{ $match: match }, { $unwind: '$items' }];

    if (range) {
      pipeline.push({
        $match: {
          $expr: {
            $and: [
              { $gte: [{ $ifNull: ['$items.date', '$date'] }, range.$gte] },
              { $lte: [{ $ifNull: ['$items.date', '$date'] }, range.$lte] },
            ],
          },
        },
      });
    }

    pipeline.push(
      { $sort: { 'items.product': 1, 'items.date': 1, _id: 1 } },
      {
        $project: {
          _id: 0,
          documentNumber: 1,
          type: 1,
          source: 1,
          date: { $ifNull: ['$items.date', '$date'] },
          product: '$items.product',
          unit: '$items.unit',
          quantity: '$items.quantity',
        },
      },
    );

    const rows = await StockMovement.aggregate(pipeline).exec();

    const [products, units] = await Promise.all([
      Product.find({ _id: { $in: [...new Set(rows.map((row) => String(row.product)))] } }).exec(),
      Unit.find({ _id: { $in: [...new Set(rows.map((row) => String(row.unit)))] } }).exec(),
    ]);

    const productById = new Map(products.map((product) => [product.id, product]));
    const unitById = new Map(units.map((unit) => [unit.id, unit]));

    return rows.map((row, index) => {
      const product = productById.get(String(row.product));
      const unit = unitById.get(String(row.unit));
      return {
        id: `${row.documentNumber}-${index}`,
        documentNumber: row.documentNumber,
        type: row.type,
        source: row.source,
        date: row.date,
        quantity: toNumber(row.quantity),
        product: product
          ? { id: product.id, nameFr: product.nameFr, nameAr: product.nameAr, sku: product.sku }
          : null,
        unit: unit ? { id: unit.id, code: unit.code } : null,
      };
    });
  },

  async getById(id) {
    const movement = await StockMovement.findById(id).populate(DETAIL_POPULATE).exec();
    if (!movement) throw httpError(404, 'Movement not found');
    return movement;
  },

  // Single entry point for hand-written bons. The destination (for a sortie)
  // or the origin (for an entrée) decides which sub-flow runs.
  async createManual(data) {
    assertNotSystemSource(data.source);

    const date = data.date ? new Date(data.date) : new Date();
    const items = normalizeItems(data.items, date);

    if (data.source === MOVEMENT_SOURCES.sale) return this.createSaleBon(data, items, date);
    if (data.source === MOVEMENT_SOURCES.transfer) return this.createTransferBon(data, items, date);
    if (data.source === MOVEMENT_SOURCES.purchase) return this.createPurchaseBon(data, items, date);
    return this.createSimpleBon(data, items, date);
  },

  // An adjustment or a return — a bare Bon with no linked document.
  async createSimpleBon(data, items, date) {
    if (data.type === MOVEMENT_TYPES.exit) {
      await stockService.assertStockAvailable(data.warehouse, items);
    }

    const movement = await StockMovement.create({
      documentNumber: await nextDocumentNumber(prefixFor(data.type)),
      type: data.type,
      source: data.source,
      warehouse: data.warehouse,
      items,
      date,
      dateEnd: data.dateEnd ? new Date(data.dateEnd) : null,
      note: data.note ?? '',
      status: DOCUMENT_STATUS.active,
    });

    await stockService.applyMovement(movement, 1);
    await populate(movement);
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.create, after: movement });
    return movement;
  },

  // A sortie bound for another warehouse (or an entrée coming from one) is a
  // transfer: two mirrored bons sharing a transferGroupId (§10).
  async createTransferBon(data, items, date) {
    const counterparty = data.counterpartyWarehouse;
    if (!counterparty) throw httpError(400, 'A transfer needs a counterpart warehouse');

    const from = data.type === MOVEMENT_TYPES.exit ? data.warehouse : counterparty;
    const to = data.type === MOVEMENT_TYPES.exit ? counterparty : data.warehouse;
    if (String(from) === String(to)) {
      throw httpError(400, 'Source and destination warehouses must differ');
    }

    await stockService.assertStockAvailable(from, items);

    const transferGroupId = randomUUID();
    const note = data.note ?? '';
    const common = {
      source: MOVEMENT_SOURCES.transfer,
      transferGroupId,
      items,
      date,
      dateEnd: data.dateEnd ? new Date(data.dateEnd) : null,
      note,
      status: DOCUMENT_STATUS.active,
    };

    const exit = await StockMovement.create({
      ...common,
      documentNumber: await nextDocumentNumber(prefixFor(MOVEMENT_TYPES.exit)),
      type: MOVEMENT_TYPES.exit,
      warehouse: from,
      counterpartyWarehouse: to,
    });

    const entry = await StockMovement.create({
      ...common,
      documentNumber: await nextDocumentNumber(prefixFor(MOVEMENT_TYPES.entry)),
      type: MOVEMENT_TYPES.entry,
      warehouse: to,
      counterpartyWarehouse: from,
    });

    exit.linkedMovement = entry._id;
    entry.linkedMovement = exit._id;
    await exit.save();
    await entry.save();

    await stockService.applyMovement(exit, 1);
    await stockService.applyMovement(entry, 1);

    const created = data.type === MOVEMENT_TYPES.exit ? exit : entry;
    await populate(created);
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.create, after: created });
    return created;
  },

  // An entrée coming from a purchase, optionally attached to an existing order.
  async createPurchaseBon(data, items, date) {
    let order = null;
    if (data.order) {
      order = await PurchaseOrder.findById(data.order).exec();
      if (!order) throw httpError(404, 'Order not found');
    }

    const movement = await StockMovement.create({
      documentNumber: await nextDocumentNumber(prefixFor(MOVEMENT_TYPES.entry)),
      type: MOVEMENT_TYPES.entry,
      source: MOVEMENT_SOURCES.purchase,
      warehouse: data.warehouse,
      order: order?._id ?? null,
      items,
      date,
      dateEnd: data.dateEnd ? new Date(data.dateEnd) : null,
      note: data.note ?? (order?.orderNumber ?? ''),
      status: DOCUMENT_STATUS.active,
    });

    await stockService.applyMovement(movement, 1);
    await populate(movement);
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.create, after: movement });
    return movement;
  },

  // A sortie bound for a sale: the full sale procedure runs, records the sale,
  // posts the matching EXIT bon and optionally collects a first instalment (§11).
  async createSaleBon(data, items, date) {
    const sale = await saleService.create({
      warehouse: data.warehouse,
      customer: data.customer,
      date,
      items: items.map((item) => ({
        product: item.product,
        unit: item.unit,
        qty: item.quantity,
        unitPriceMRU: item.unitPriceMRU,
        date: item.date,
      })),
      payment: data.payment,
    });

    const movement = await StockMovement.findById(sale.movement?._id ?? sale.movement)
      .populate(DETAIL_POPULATE)
      .exec();

    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.create, after: movement });
    return movement;
  },

  async updateManual(id, data) {
    const movement = await StockMovement.findById(id);
    if (!movement) throw httpError(404, 'Movement not found');
    if (SYSTEM_SOURCES.includes(movement.source)) {
      throw httpError(409, 'System movements cannot be edited');
    }
    if (!EDITABLE_SOURCES.includes(movement.source)) {
      throw httpError(409, 'Transfers and sales must be cancelled and recreated');
    }
    if (movement.status === DOCUMENT_STATUS.cancelled) {
      throw httpError(409, 'Cancelled movements cannot be edited');
    }

    const before = movement.toJSON();

    // Undo the previous stock effect before applying the edited one.
    await stockService.applyMovement(movement, -1);

    if (data.items !== undefined) {
      movement.items = normalizeItems(data.items, data.date ? new Date(data.date) : movement.date);
    }
    if (data.date !== undefined) movement.date = data.date;
    if (data.dateEnd !== undefined) {
      movement.dateEnd = data.dateEnd ? new Date(data.dateEnd) : null;
    }
    if (data.note !== undefined) movement.note = data.note;

    if (movement.type === MOVEMENT_TYPES.exit) {
      await stockService.assertStockAvailable(movement.warehouse, movement.items);
    }

    await movement.save();
    await stockService.applyMovement(movement, 1);
    await populate(movement);
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.update, before, after: movement });
    return movement;
  },

  async cancel(id) {
    const movement = await StockMovement.findById(id);
    if (!movement) throw httpError(404, 'Movement not found');
    if (SYSTEM_SOURCES.includes(movement.source)) {
      throw httpError(409, 'System movements cannot be cancelled');
    }
    if (movement.status === DOCUMENT_STATUS.cancelled) return populate(movement);

    // A sale-typed sortie is reversed through its sale so the pair stays in sync.
    if (movement.source === MOVEMENT_SOURCES.sale && movement.sale) {
      await saleService.cancel(movement.sale);
      return populate(await StockMovement.findById(id));
    }

    const before = movement.toJSON();

    // A transfer is a pair of bons and must be reversed together (§12.6).
    if (movement.source === MOVEMENT_SOURCES.transfer && movement.transferGroupId) {
      return this.cancelTransferGroup(movement.transferGroupId, before);
    }

    await stockService.applyMovement(movement, -1);
    movement.status = DOCUMENT_STATUS.cancelled;
    await movement.save();
    await populate(movement);
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.cancel, before, after: movement });
    return movement;
  },

  async cancelTransferGroup(transferGroupId, before) {
    const movements = await StockMovement.find({ transferGroupId }).exec();
    const active = movements.filter((movement) => movement.status === DOCUMENT_STATUS.active);

    if (!active.length) {
      const existing = movements[0];
      return populate(existing);
    }

    const entry = active.find((movement) => movement.type === MOVEMENT_TYPES.entry);
    const exit = active.find((movement) => movement.type === MOVEMENT_TYPES.exit);

    // Undo the ENTRY (destination) before the EXIT (source).
    if (entry) await stockService.applyMovement(entry, -1);
    if (exit) await stockService.applyMovement(exit, -1);

    await Promise.all(
      active.map((movement) => {
        movement.status = DOCUMENT_STATUS.cancelled;
        return movement.save();
      }),
    );

    const result = movements.find((movement) => movement.type === before?.type) ?? movements[0];
    await populate(result);
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.cancel, before, after: result });
    return result;
  },

  async remove(id) {
    const movement = await StockMovement.findById(id);
    if (!movement) throw httpError(404, 'Movement not found');

    const before = movement.toJSON();

    // A sale-typed sortie owns a Sale and its payments: delete them together
    // so nothing is left orphaned and the stock is returned (§11).
    if (movement.source === MOVEMENT_SOURCES.sale && movement.sale) {
      await saleService.remove(movement.sale);
      await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.delete, before });
      return;
    }

    // A transfer is a pair of mirrored bons and is removed as a whole (§12.6).
    if (movement.source === MOVEMENT_SOURCES.transfer && movement.transferGroupId) {
      const group = await StockMovement.find({ transferGroupId: movement.transferGroupId }).exec();
      // Undo the ENTRY (destination) before the EXIT (source), like a cancel.
      const ordered = [...group].sort((a, b) =>
        a.type === MOVEMENT_TYPES.entry ? -1 : b.type === MOVEMENT_TYPES.entry ? 1 : 0,
      );
      for (const doc of ordered) {
        // eslint-disable-next-line no-await-in-loop
        if (doc.status === DOCUMENT_STATUS.active) await stockService.applyMovement(doc, -1);
      }
      await StockMovement.deleteMany({ transferGroupId: movement.transferGroupId });
      await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.delete, before });
      return;
    }

    // Any other bon — including a system arrival: reverse its stock effect
    // while it is still active, then drop the document.
    if (movement.status === DOCUMENT_STATUS.active) {
      await stockService.applyMovement(movement, -1);
    }
    await movement.deleteOne();
    await auditService.record({ entity: 'StockMovement', action: AUDIT_ACTIONS.delete, before });
  },

  // Creates or extends the automatic Bon d'entrée for each newly arrived
  // container line (§9.2). Only the delta over the previous qtyArrived is
  // posted, and the movement is keyed by containerItemId for idempotency.
  async recordContainerArrival(container, previousArrived) {
    const warehouse = await resolveReceivingWarehouse();
    if (!warehouse) return;

    const arrivals = container.items
      .map((item, index) => ({
        item,
        delta: toNumber(item.qtyArrived) - (previousArrived[index] ?? 0),
      }))
      .filter((entry) => entry.delta > 0);

    for (const { item, delta } of arrivals) {
      const existing = await StockMovement.findOne({
        source: MOVEMENT_SOURCES.purchaseArrival,
        containerItemId: item._id,
        status: DOCUMENT_STATUS.active,
      });

      if (existing) {
        const line = existing.items.find(
          (entry) => entry.product.toString() === item.product.toString(),
        );
        if (line) {
          line.quantity = toNumber(line.quantity) + delta;
        } else {
          existing.items.push({
            product: item.product,
            unit: item.unit,
            quantity: delta,
            date: new Date(),
          });
        }
        await existing.save();
        await stockService.applyMovement(
          {
            type: MOVEMENT_TYPES.entry,
            warehouse: existing.warehouse,
            items: [{ product: item.product, quantity: delta }],
          },
          1,
        );
        continue;
      }

      const documentNumber = await nextDocumentNumber(prefixFor(MOVEMENT_TYPES.entry));
      const movement = await StockMovement.create({
        documentNumber,
        type: MOVEMENT_TYPES.entry,
        source: MOVEMENT_SOURCES.purchaseArrival,
        warehouse: warehouse._id,
        container: container._id,
        containerItemId: item._id,
        items: [{ product: item.product, unit: item.unit, quantity: delta, date: new Date() }],
        date: new Date(),
        note: container.containerNumber,
        status: DOCUMENT_STATUS.active,
      });
      await stockService.applyMovement(movement, 1);
    }
  },
};
