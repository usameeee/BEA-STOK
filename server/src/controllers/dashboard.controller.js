import { dashboardService } from '../services/dashboard.service.js';

export function createDashboardController() {
  return {
    async summary(req, res, next) {
      try {
        res.json(await dashboardService.summary());
      } catch (error) {
        next(error);
      }
    },
  };
}
