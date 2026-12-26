// Movement (Bon) presentation constants shared by the list and detail views.
export const MOVEMENT_TYPES = ['ENTRY', 'EXIT'];

// A Bon is created by hand. Its source tells where it goes (sortie) or where
// it comes from (entrée): another warehouse (transfer), a sale or a purchase.
// Adjustments and returns stay as bare bons (§9.3).
export const SOURCES_BY_TYPE = {
  ENTRY: ['transfer', 'purchase', 'adjustment', 'return'],
  EXIT: ['transfer', 'sale', 'adjustment', 'return'],
};

// Container arrivals are the only system-generated bons and cannot be
// cancelled or deleted by hand.
export const SYSTEM_SOURCES = ['purchase_arrival'];

// Bare bons can be edited; transfers and sales are cancelled then recreated so
// their paired documents stay consistent.
export const EDITABLE_SOURCES = ['adjustment', 'return'];

export const MOVEMENT_TYPE_CLASS = {
  ENTRY: 'badge--ok',
  EXIT: 'badge--danger',
};

export const MOVEMENT_STATUS_CLASS = {
  active: 'badge--ok',
  cancelled: 'badge--danger',
};

// Customer-payment helpers reused by the sale section of a Bon de sortie.
// Mobile-money operators (bankily, masrivi, sedad, click) plus a `product`
// settlement where a merchant customer pays in goods taken outside our stock.
export const PAYMENT_METHODS = [
  'cash',
  'bank',
  'transfer',
  'bankily',
  'masrivi',
  'sedad',
  'click',
  'product',
];

export const PAYMENT_STATUS_CLASS = {
  active: 'badge--ok',
  cancelled: 'badge--danger',
};
