import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { Review } from '../models/Review.js';
import { Tour } from '../models/Tour.js';
import {
  deleteMediaSafely,
  saveUploadedMedia,
  validateHttpsUrl,
} from '../utils/media.js';

const router = Router();

/**
 * Recalculates a tour's aggregate ratingAvg and reviewsCount from the Review collection,
 * explicitly resetting both to 0 when the last review is deleted.
 */
export async function recalculateTourRating(tourId) {
  const objectId =
    tourId instanceof mongoose.Types.ObjectId
      ? tourId
      : new mongoose.Types.ObjectId(tourId);

  const stats = await Review.aggregate([
    { $match: { tour: objectId } },
    {
      $group: {
        _id: '$tour',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const ratingAvg =
    stats.length > 0 && Number.isFinite(stats[0].avg)
      ? Math.round(stats[0].avg * 10) / 10
      : 0;
  const reviewsCount = stats.length > 0 ? stats[0].count : 0;

  await Tour.findByIdAndUpdate(objectId, { ratingAvg, reviewsCount });
  return { ratingAvg, reviewsCount };
}

router.post(
  '/tours/:tourId/reviews',
  requireAuth,
  uploadSingle('photo'),
  async (req, res, next) => {
    let savedMediaId = null;
    try {
      const { tourId } = req.params;
      if (!mongoose.isValidObjectId(tourId)) {
        return res.status(400).json({ error: 'Invalid tour ID' });
      }

      const tour = await Tour.findById(tourId);
      if (!tour) {
        return res.status(404).json({ error: 'Tour not found' });
      }

      const rating = Number(req.body.rating);
      const comment = String(req.body.comment || '').trim();

      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res
          .status(400)
          .json({ error: 'Rating must be a whole number between 1 and 5' });
      }
      if (!comment) {
        return res.status(400).json({ error: 'Review comment is required' });
      }

      let photoUrl = '';
      let photoMediaId = null;
      if (req.file) {
        const saved = await saveUploadedMedia(req.file);
        savedMediaId = saved.mediaId;
        photoUrl = saved.url;
        photoMediaId = saved.mediaId;
      } else if (req.body.photoUrl) {
        photoUrl = validateHttpsUrl(req.body.photoUrl, 'Photo URL');
      }

      const review = await Review.create({
        tour: tour._id,
        user: req.user._id,
        rating,
        comment,
        photoUrl,
        photoMediaId,
      });

      const tourRating = await recalculateTourRating(tour._id);
      await review.populate('user', 'name avatarUrl');

      return res.status(201).json({ review, tourRating });
    } catch (err) {
      if (savedMediaId) {
        await deleteMediaSafely(savedMediaId);
      }
      return next(err);
    }
  }
);

router.delete('/reviews/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid review ID' });
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    const isOwner = String(review.user) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Only the review author or an admin can delete this review' });
    }

    await Review.findByIdAndDelete(review._id);
    if (review.photoMediaId) {
      await deleteMediaSafely(review.photoMediaId);
    }

    const tourRating = await recalculateTourRating(review.tour);
    return res.json({
      message: 'Review deleted',
      id: String(review._id),
      tourRating,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/reviews/:id/photo', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid review ID' });
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    const isOwner = String(review.user) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Only the review author or an admin can edit this photo' });
    }

    const oldMediaId = review.photoMediaId;
    review.photoUrl = '';
    review.photoMediaId = null;
    await review.save();
    await review.populate('user', 'name avatarUrl');

    if (oldMediaId) {
      await deleteMediaSafely(oldMediaId);
    }

    return res.json({ review });
  } catch (err) {
    return next(err);
  }
});

export default router;
