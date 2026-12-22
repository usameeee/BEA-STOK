import { auditService } from '../services/audit.service.js';

export function createAuditController() {
  return {
    async list(req, res, next) {
      try {
        const items = await auditService.list({
          entity: req.query.entity,
          action: req.query.action,
          limit: req.query.limit,
          from: req.query.from,
          to: req.query.to,
        });
        res.json({ items: items.map((item) => item.toJSON()) });
      } catch (error) {
        next(error);
      }
    },
  };
}
