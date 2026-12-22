export const CONTAINER_TYPES = ['20ft', '40ft', 'LCL'];

export const CONTAINER_STATUS_CLASS = {
  preparing: '',
  in_transit: 'badge--warn',
  partially_arrived: 'badge--warn',
  arrived: 'badge--ok',
  closed: 'badge--ok',
  cancelled: 'badge--danger',
};

export const CONTAINER_ITEM_STATUS_CLASS = {
  pending: '',
  loaded: 'badge--warn',
  shipped: 'badge--warn',
  arrived: 'badge--ok',
};
