import { Router } from 'express';
import { buildUploadSignature, isMediaConfigured } from '../services/media.service.js';

const router = Router();

router.get('/signature', (req, res) => {
  if (!isMediaConfigured()) {
    return res.status(503).json({ error: { message: 'Image uploads are not configured' } });
  }

  return res.json(buildUploadSignature({ folder: req.query.folder }));
});

export default router;
