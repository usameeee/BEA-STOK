// Audit journal presentation constants (§5.13).
export const AUDIT_ACTIONS = ['create', 'update', 'cancel', 'delete', 'restore'];

export const AUDIT_ACTION_CLASS = {
  create: 'badge--ok',
  update: 'badge--warn',
  cancel: 'badge--danger',
  delete: 'badge--danger',
  restore: 'badge--ok',
};

// Entities that emit audit entries, in display order. Names match the ones
// stored on AuditLog so the entity filter stays aligned with the records.
export const AUDIT_ENTITIES = [
  'PurchaseOrder',
  'Payment',
  'Container',
  'StockMovement',
  'Sale',
  'SalePayment',
];
