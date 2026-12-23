import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import bookingsRoutes from './routes/bookings.js';
import healthRoutes from './routes/health.js';
import mediaRoutes from './routes/media.js';
import reviewsRoutes from './routes/reviews.js';
import toursRoutes from './routes/tours.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDuplicateMessage(err) {
  const keys = Object.keys(err.keyPattern || {});
  const msg = String(err.message || '');
  if (keys.includes('email') || msg.includes('email')) {
    return 'Email already registered';
  }
  if (
    (keys.includes('tour') && keys.includes('user')) ||
    msg.includes('tour_1_user_1')
  ) {
    return 'You have already reviewed this tour';
  }
  return 'A record with that value already exists';
}

export function createApp({
  clientDistPath = path.resolve(__dirname, '../../client/dist'),
  isDbReady = () => mongoose.connection.readyState === 1,
} = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes);

  const dbReadyGuard = (_req, res, next) => {
    if (!isDbReady()) {
      const msg =
        'Database is not connected yet. Check .env MONGO_URI or /api/health.';
      return res.status(503).json({ error: msg, message: msg });
    }
    return next();
  };

  app.use('/api/media', dbReadyGuard, mediaRoutes);
  app.use('/api/auth', dbReadyGuard, authRoutes);
  app.use('/api/tours', dbReadyGuard, toursRoutes);
  app.use('/api/bookings', dbReadyGuard, bookingsRoutes);
  app.use('/api/admin', dbReadyGuard, adminRoutes);
  app.use('/api/reviews', dbReadyGuard);
  app.use('/api', reviewsRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  const indexHtmlPath = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      return res.sendFile(indexHtmlPath);
    });
  }

  // Global error handler mapping Multer, Mongoose, and validation errors to clean JSON.
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError || err.name === 'InvalidUploadError') {
      return res
        .status(400)
        .json({ error: 'Image must be JPG, PNG, or WebP under 8 MB' });
    }

    if (err.code === 11000) {
      return res.status(409).json({ error: resolveDuplicateMessage(err) });
    }

    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid resource ID' });
    }

    if (err.name === 'ValidationError') {
      const details = Object.values(err.errors || {})
        .map((e) => e.message)
        .join(', ');
      return res.status(400).json({ error: details || 'Validation failed' });
    }

    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request payload too large' });
    }

    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON body' });
    }

    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }

    console.error('[Server Error]', err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
