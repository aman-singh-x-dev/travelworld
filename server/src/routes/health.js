import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { Tour } from '../models/Tour.js';

const router = Router();

router.get('/', async (_req, res) => {
  const db = getDbStatus();
  let toursCount = 0;

  if (db.connected) {
    try {
      toursCount = await Tour.countDocuments();
    } catch {
      toursCount = 0;
    }
  }

  return res.status(db.connected ? 200 : 503).json({
    status: db.connected ? 'ok' : 'degraded',
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    db,
    storage: {
      provider: 'mongodb-atlas',
      maxUploadMb: 8,
    },
    toursCount,
  });
});

export default router;
