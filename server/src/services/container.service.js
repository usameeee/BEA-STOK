import {
  AUDIT_ACTIONS,
  CONTAINER_ITEM_STATUS,
  CONTAINER_STATUS,
  DOCUMENT_PREFIXES,
  DOCUMENT_STATUS,
} from '../config/constants.js';
import { Container } from '../models/Container.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { httpError } from '../utils/httpError.js';
import { dateRangeFilter } from '../utils/dateRange.js';
import { auditService } from './audit.service.js';
import { deriveReceiptStatus, recomputeOrderTotals, toNumber } from './currency.service.js';
import { movementService } from './movement.service.js';
import { nextDocumentNumber } from './numbering.service.js';
import { stockService } from './stock.service.js';

const DETAIL_POPULATE = ['items.order', 'items.product', 'items.unit'];

// Container status is derived from its line statuses (§8).
// Closed / cancelled are terminal states and are preserved as-is.
export function deriveContainerStatus(container) {
  if (
    container.status === CONTAINER_STATUS.closed ||
    container.status === CONTAINER_STATUS.cancelled
  ) {
    return container.status;
  }

  const items = container.items ?? [];
  if (items.length === 0) return CONTAINER_STATUS.preparing;

  const fullyArrived = items.filter(
    (item) =>
      item.status === CONTAINER_ITEM_STATUS.arrived ||
      (toNumber(item.qty) > 0 && toNumber(item.qtyArrived) >= toNumber(item.qty)),
  ).length;
  if (fullyArrived === items.length) return CONTAINER_STATUS.arrived;

  // Any line with a recorded quantity (even partial) means the container is
  // no longer simply in transit.
  const anyArrived = items.some((item) => toNumber(item.qtyArrived) > 0);
  if (anyArrived) return CONTAINER_STATUS.partiallyArrived;

  const moving = items.some(
    (item) =>
      item.status === CONTAINER_ITEM_STATUS.loaded ||
      item.status === CONTAINER_ITEM_STATUS.shipped,
  );
  return moving ? CONTAINER_STATUS.inTransit : CONTAINER_STATUS.preparing;
}

// Keeps PurchaseOrder.container in sync with the orders referenced by the lines.
async function syncOrderLinks(container) {
  const orderIds = [...new Set(container.items.map((item) => item.order.toString()))];

  await PurchaseOrder.updateMany(
    { _id: { $in: orderIds } },
    { $set: { container: container._id } },
  );
  await PurchaseOrder.updateMany(
    { container: container._id, _id: { $nin: orderIds } },
    { $set: { container: null } },
  );
}

// Posts newly arrived quantities onto the linked purchase orders (§8.5).
// Only the delta over the previous qtyArrived is added, so repeated
// partial-arrival calls never double count.
async function postArrivalsToOrders(container, previousArrived) {
  const incrementsByOrder = new Map();

  container.items.forEach((item, index) => {
    const delta = toNumber(item.qtyArrived) - (previousArrived[index] ?? 0);
    if (delta <= 0) return;

    const orderId = item.order.toString();
    if (!incrementsByOrder.has(orderId)) incrementsByOrder.set(orderId, []);
    incrementsByOrder.get(orderId).push({
      product: item.product.toString(),
      unit: item.unit.toString(),
      qty: delta,
    });
  });

  for (const [orderId, increments] of incrementsByOrder) {
    const order = await PurchaseOrder.findById(orderId);
    if (!order) continue;

    increments.forEach((increment) => {
      const line = order.items.find(
        (entry) =>
          entry.product.toString() === increment.product &&
          entry.unit.toString() === increment.unit,
      );
      if (line) line.qtyReceived = toNumber(line.qtyReceived) + increment.qty;
    });

    order.status = deriveReceiptStatus(order);
    await order.save();
    await recomputeOrderTotals(order);
  }
}

async function populate(container) {
  await container.populate(DETAIL_POPULATE);
  return container;
}

export const containerService = {
  async list({ search, from, to } = {}) {
    const filter = {};
    const term = typeof search === 'string' ? search.trim() : '';

    const range = dateRangeFilter(from, to);
    if (range) filter.departureDate = range;

    if (term) {
      filter.$or = [
        { containerNumber: { $regex: term, $options: 'i' } },
        { notes: { $regex: term, $options: 'i' } },
      ];
    }

    return Container.find(filter)
      .populate('items.order')
      .sort({ createdAt: -1 })
      .exec();
  },

  async getById(id) {
    const container = await Container.findById(id).populate(DETAIL_POPULATE).exec();
    if (!container) throw httpError(404, 'Container not found');
    return container;
  },

  async create(data) {
    const containerNumber = await nextDocumentNumber(DOCUMENT_PREFIXES.container);

    const container = new Container({
      containerNumber,
      type: data.type,
      departureDate: data.departureDate ?? null,
      arrivalDate: data.arrivalDate ?? null,
      items: data.items ?? [],
      shippingCostCNY: data.shippingCostCNY ?? 0,
      shippingCostMRU: data.shippingCostMRU ?? 0,
      notes: data.notes ?? '',
      status: CONTAINER_STATUS.preparing,
    });

    container.status = deriveContainerStatus(container);
    await container.save();
    await syncOrderLinks(container);
    await populate(container);
    await auditService.record({ entity: 'Container', action: AUDIT_ACTIONS.create, after: container });
    return container;
  },

  async update(id, data) {
    const container = await Container.findById(id);
    if (!container) throw httpError(404, 'Container not found');
    if (container.status === CONTAINER_STATUS.cancelled) {
      throw httpError(409, 'Cancelled containers cannot be edited');
    }
    if (container.status === CONTAINER_STATUS.closed) {
      throw httpError(409, 'Closed containers cannot be edited');
    }

    const before = container.toJSON();

    if (data.type !== undefined) container.type = data.type;
    if (data.departureDate !== undefined) container.departureDate = data.departureDate;
    if (data.arrivalDate !== undefined) container.arrivalDate = data.arrivalDate;
    if (data.shippingCostCNY !== undefined) container.shippingCostCNY = data.shippingCostCNY;
    if (data.shippingCostMRU !== undefined) container.shippingCostMRU = data.shippingCostMRU;
    if (data.notes !== undefined) container.notes = data.notes;
    if (data.items !== undefined) container.items = data.items;

    container.status = deriveContainerStatus(container);
    await container.save();
    await syncOrderLinks(container);
    await populate(container);
    await auditService.record({ entity: 'Container', action: AUDIT_ACTIONS.update, before, after: container });
    return container;
  },

  async arrive(id, data = {}) {
    const container = await Container.findById(id);
    if (!container) throw httpError(404, 'Container not found');
    if (container.status === CONTAINER_STATUS.cancelled) {
      throw httpError(409, 'Cancelled containers cannot receive arrivals');
    }
    if (container.status === CONTAINER_STATUS.closed) {
      throw httpError(409, 'Closed containers cannot receive arrivals');
    }

    const before = container.toJSON();
    const previousArrived = container.items.map((item) => toNumber(item.qtyArrived));
    const requested = Array.isArray(data.items) ? data.items : [];

    if (requested.length === 0) {
      // No explicit lines → record a full arrival of every line.
      container.items.forEach((item) => {
        item.qtyArrived = toNumber(item.qty);
        item.status = CONTAINER_ITEM_STATUS.arrived;
      });
    } else {
      const byId = new Map(container.items.map((item) => [item._id.toString(), item]));

      requested.forEach((entry) => {
        const item = byId.get(String(entry.item));
        if (!item) throw httpError(400, 'Container item not found');

        const ordered = toNumber(item.qty);
        const qty = Math.min(toNumber(entry.qtyArrived), ordered);
        item.qtyArrived = qty;
        item.status =
          ordered > 0 && qty >= ordered
            ? CONTAINER_ITEM_STATUS.arrived
            : CONTAINER_ITEM_STATUS.shipped;
      });
    }

    container.status = deriveContainerStatus(container);
    if (!container.arrivalDate) container.arrivalDate = new Date();
    await container.save();

    await postArrivalsToOrders(container, previousArrived);
    // Arriving lines also post an automatic Bon d'entrée to the receiving
    // warehouse (§9.2), keeping StockItem in sync with the goods received.
    await movementService.recordContainerArrival(container, previousArrived);
    await populate(container);
    await auditService.record({ entity: 'Container', action: AUDIT_ACTIONS.update, before, after: container });
    return container;
  },

  async close(id) {
    const container = await Container.findById(id);
    if (!container) throw httpError(404, 'Container not found');
    if (container.status === CONTAINER_STATUS.cancelled) {
      throw httpError(409, 'Cancelled containers cannot be closed');
    }
    if (container.status !== CONTAINER_STATUS.arrived) {
      throw httpError(409, 'Only fully arrived containers can be closed');
    }

    const before = container.toJSON();
    container.status = CONTAINER_STATUS.closed;
    await container.save();
    await populate(container);
    await auditService.record({ entity: 'Container', action: AUDIT_ACTIONS.update, before, after: container });
    return container;
  },

  async cancel(id) {
    const container = await Container.findById(id);
    if (!container) throw httpError(404, 'Container not found');
    if (container.status === CONTAINER_STATUS.cancelled) return container;
    if (container.status === CONTAINER_STATUS.closed) {
      throw httpError(409, 'Closed containers cannot be cancelled');
    }

    // Arrival already pushed stock onto orders, so cancellation is blocked (§8.7).
    const hasArrived = container.items.some(
      (item) =>
        toNumber(item.qtyArrived) > 0 || item.status === CONTAINER_ITEM_STATUS.arrived,
    );
    if (hasArrived) {
      throw httpError(409, 'Containers with arrived lines cannot be cancelled');
    }

    const before = container.toJSON();
    container.status = CONTAINER_STATUS.cancelled;
    await container.save();
    await populate(container);
    await auditService.record({ entity: 'Container', action: AUDIT_ACTIONS.cancel, before, after: container });
    return container;
  },

  async remove(id) {
    const container = await Container.findById(id);
    if (!container) throw httpError(404, 'Container not found');

    const before = container.toJSON();

    // Remove the arrival bons this container generated, returning their stock.
    const movements = await StockMovement.find({ container: container._id }).exec();
    for (const movement of movements) {
      // eslint-disable-next-line no-await-in-loop
      if (movement.status === DOCUMENT_STATUS.active) {
        // eslint-disable-next-line no-await-in-loop
        await stockService.applyMovement(movement, -1);
      }
      // eslint-disable-next-line no-await-in-loop
      await movement.deleteOne();
    }

    // Detach the orders that were planned inside this container.
    await PurchaseOrder.updateMany(
      { container: container._id },
      { $set: { container: null } },
    );
    await container.deleteOne();
    await auditService.record({ entity: 'Container', action: AUDIT_ACTIONS.delete, before });
  },
};
