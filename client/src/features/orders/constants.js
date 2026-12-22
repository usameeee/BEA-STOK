export const PAYMENT_METHODS = ['cash', 'bank', 'transfer'];

export const ORDER_STATUS_CLASS = {
  draft: '',
  ordered: 'badge--warn',
  partially_received: 'badge--warn',
  received: 'badge--ok',
  cancelled: 'badge--danger',
};

export const PAYMENT_STATUS_CLASS = {
  active: 'badge--ok',
  cancelled: 'badge--danger',
};
