import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { Media } from '../models/Media.js';
import { saveUploadedMedia } from '../utils/media.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireAdmin,
  uploadSingle('image'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Image file is required' });
      }
      const saved = await saveUploadedMedia(req.file);
      return res.status(201).json({
        mediaId: String(saved.mediaId),
        url: saved.url,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid media ID' });
    }

    const media = await Media.findById(req.params.id);
    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    res.set('Content-Type', media.contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(media.data);
  } catch (err) {
    return next(err);
  }
});

export default router;
