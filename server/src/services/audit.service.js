import { getActorId } from '../context/requestContext.js';
import { AuditLog } from '../models/AuditLog.js';
import { dateRangeFilter } from '../utils/dateRange.js';

// Stores a plain snapshot of a document (or plain value) for the journal.
function snapshot(value) {
  if (!value) return null;
  return typeof value.toJSON === 'function' ? value.toJSON() : { ...value };
}

// Fields that identify a record of each entity in a readable way. The first
// value found is used, so `sku · name` yields a useful label for articles.
const LABEL_FIELDS = {
  PurchaseOrder: ['orderNumber'],
  Sale: ['saleNumber'],
  StockMovement: ['documentNumber'],
  Container: ['containerNumber'],
  Product: ['sku', 'nameFr'],
  Supplier: ['nameFr'],
  Customer: ['name'],
  Warehouse: ['nameFr'],
  Unit: ['code'],
};

// Builds the automatic description stored on every journal entry, so the UI can
// show a meaningful label instead of a raw ObjectId (§5.13).
function describe(entity, source) {
  if (!source) return '';

  const fields = LABEL_FIELDS[entity];
  if (fields) {
    const parts = fields
      .map((field) => source[field])
      .filter((value) => value !== undefined && value !== null && String(value).trim() !== '');
    if (parts.length) return parts.join(' · ');
  }

  if (entity === 'Payment') {
    return [
      source.amountCNY !== undefined && source.amountCNY !== null ? `CNY ${source.amountCNY}` : null,
      source.amountMRU !== undefined && source.amountMRU !== null ? `MRU ${source.amountMRU}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  if (entity === 'SalePayment' && source.amountMRU !== undefined && source.amountMRU !== null) {
    return `MRU ${source.amountMRU}`;
  }

  return '';
}

export const auditService = {
  // Records a mutation on the journal. Failures are logged but never thrown so
  // the business change that already committed is not reported as a failure.
  async record({ entity, action, before = null, after = null }) {
    try {
      const afterSnap = snapshot(after);
      const beforeSnap = snapshot(before);
      const source = afterSnap ?? beforeSnap ?? {};
      const entityId = source.id ?? (source._id ? source._id.toString() : null);

      await AuditLog.create({
        entity,
        entityId,
        description: describe(entity, source),
        action,
        before: beforeSnap,
        after: afterSnap,
        user: getActorId(),
      });
    } catch (error) {
      console.error('[audit] failed to record entry', { entity, action, error: error.message });
    }
  },

  async list({ entity, action, limit, from, to } = {}) {
    const filter = {};
    if (entity) filter.entity = entity;
    if (action) filter.action = action;

    const range = dateRangeFilter(from, to);
    if (range) filter.at = range;

    const cap = Math.min(Math.max(Number(limit) || 100, 1), 500);

    return AuditLog.find(filter)
      .populate({ path: 'user', select: 'username displayName' })
      .sort({ at: -1 })
      .limit(cap)
      .exec();
  },
};
