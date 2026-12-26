// Domain constants shared across modules.

export const CURRENCIES = {
  CNY: 'CNY',
  MRU: 'MRU',
};

export const DOCUMENT_PREFIXES = {
  order: 'CMD',
  container: 'CNT',
  entry: 'BE',
  exit: 'BS',
  sale: 'VTE',
  transfer: 'TRF',
};

export const WAREHOUSE_TYPES = {
  main: 'main',
  sales: 'sales',
};

export const MOVEMENT_TYPES = {
  entry: 'ENTRY',
  exit: 'EXIT',
};

export const MOVEMENT_SOURCES = {
  purchaseArrival: 'purchase_arrival',
  purchase: 'purchase',
  transfer: 'transfer',
  sale: 'sale',
  adjustment: 'adjustment',
  return: 'return',
};

export const DOCUMENT_STATUS = {
  draft: 'draft',
  active: 'active',
  cancelled: 'cancelled',
};

export const RECORD_STATUS = {
  active: 'active',
  archived: 'archived',
};

export const ORDER_STATUS = {
  draft: 'draft',
  ordered: 'ordered',
  partiallyReceived: 'partially_received',
  received: 'received',
  cancelled: 'cancelled',
};

export const PAYMENT_METHODS = {
  cash: 'cash',
  bank: 'bank',
  transfer: 'transfer',
  bankily: 'bankily',
  masrivi: 'masrivi',
  sedad: 'sedad',
  click: 'click',
  // Settling a debt in goods: the customer is a merchant who takes the goods
  // and resells them without them ever entering our stock, so the received
  // product's name is captured in the payment note.
  product: 'product',
};

export const PAYMENT_STATUS = {
  active: 'active',
  cancelled: 'cancelled',
};

export const CONTAINER_TYPES = {
  twentyFeet: '20ft',
  fortyFeet: '40ft',
  lcl: 'LCL',
};

export const CONTAINER_STATUS = {
  preparing: 'preparing',
  inTransit: 'in_transit',
  partiallyArrived: 'partially_arrived',
  arrived: 'arrived',
  closed: 'closed',
  cancelled: 'cancelled',
};

export const CONTAINER_ITEM_STATUS = {
  pending: 'pending',
  loaded: 'loaded',
  shipped: 'shipped',
  arrived: 'arrived',
};

export const AUDIT_ACTIONS = {
  create: 'create',
  update: 'update',
  cancel: 'cancel',
  delete: 'delete',
  restore: 'restore',
};
