import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth, signToken } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { Tour } from '../models/Tour.js';
import { User } from '../models/User.js';
import {
  deleteMediaSafely,
  saveUploadedMedia,
  validateHttpsUrl,
} from '../utils/media.js';

const router = Router();

export function sanitizeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl || '',
    phone: user.phone || '',
    homeCity: user.homeCity || '',
    savedTours: Array.isArray(user.savedTours)
      ? user.savedTours.map((id) => String(id))
      : [],
    createdAt: user.createdAt,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters' });
    }
    if (
      req.body.confirmPassword !== undefined &&
      String(req.body.confirmPassword) !== password
    ) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Hardcode role to 'user' so public registration can never escalate privileges.
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'user',
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').trim().slice(0, 25);
    const homeCity = String(req.body.homeCity || '').trim().slice(0, 80);

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { name, phone, homeCity },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ error: 'Current password and new password are required' });
    }
    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ error: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({ error: 'Session is no longer valid' });
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ message: 'Password updated successfully' });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/avatar',
  requireAuth,
  uploadSingle('avatar'),
  async (req, res, next) => {
    let savedMediaId = null;
    try {
      const previousMediaId = req.user.avatarMediaId;
      let nextAvatarUrl = '';
      let nextAvatarMediaId = null;

      if (req.file) {
        const saved = await saveUploadedMedia(req.file);
        savedMediaId = saved.mediaId;
        nextAvatarUrl = saved.url;
        nextAvatarMediaId = saved.mediaId;
      } else if (req.body.avatarUrl) {
        nextAvatarUrl = validateHttpsUrl(req.body.avatarUrl, 'Avatar URL');
      } else {
        return res.status(400).json({
          error: 'Provide an image file or an https:// avatarUrl',
        });
      }

      const updated = await User.findByIdAndUpdate(
        req.user._id,
        {
          avatarUrl: nextAvatarUrl,
          avatarMediaId: nextAvatarMediaId,
        },
        { new: true }
      ).select('-passwordHash');

      if (previousMediaId) {
        await deleteMediaSafely(previousMediaId);
      }

      return res.json({ user: sanitizeUser(updated) });
    } catch (err) {
      if (savedMediaId) {
        await deleteMediaSafely(savedMediaId);
      }
      return next(err);
    }
  }
);

router.delete('/avatar', requireAuth, async (req, res, next) => {
  try {
    const previousMediaId = req.user.avatarMediaId;
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl: '', avatarMediaId: null },
      { new: true }
    ).select('-passwordHash');

    if (previousMediaId) {
      await deleteMediaSafely(previousMediaId);
    }

    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/saved/:tourId', requireAuth, async (req, res, next) => {
  try {
    const { tourId } = req.params;
    if (!mongoose.isValidObjectId(tourId)) {
      return res.status(400).json({ error: 'Invalid tour ID' });
    }

    const exists = await Tour.exists({ _id: tourId });
    if (!exists) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const current = Array.isArray(req.user.savedTours)
      ? req.user.savedTours.map(String)
      : [];
    const target = String(tourId);
    const nextSaved = current.includes(target)
      ? current.filter((id) => id !== target)
      : [...current, target];

    req.user.savedTours = nextSaved;
    await req.user.save();

    return res.json({
      savedTours: req.user.savedTours.map((id) => String(id)),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
