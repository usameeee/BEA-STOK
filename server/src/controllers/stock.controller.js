import { stockService } from '../services/stock.service.js';

export function createStockController() {
  return {
    async list(req, res, next) {
      try {
        const items = await stockService.list({
          warehouseId: req.query.warehouse,
          search: req.query.search,
        });
        res.json({ items: items.map((item) => item.toJSON()) });
      } catch (error) {
        next(error);
      }
    },

    async byWarehouse(req, res, next) {
      try {
        const items = await stockService.list({ warehouseId: req.params.warehouseId });
        res.json({ items: items.map((item) => item.toJSON()) });
      } catch (error) {
        next(error);
      }
    },

    async recompute(req, res, next) {
      try {
        const count = await stockService.recompute();
        res.json({ recomputed: count });
      } catch (error) {
        next(error);
      }
    },
  };
}
