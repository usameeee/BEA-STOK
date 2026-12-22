import { backupService } from '../services/backup.service.js';

export function createBackupController() {
  return {
    async exportAll(req, res, next) {
      try {
        res.json(await backupService.exportAll());
      } catch (error) {
        next(error);
      }
    },

    async importAll(req, res, next) {
      try {
        res.json(await backupService.importAll(req.body));
      } catch (error) {
        next(error);
      }
    },
  };
}
