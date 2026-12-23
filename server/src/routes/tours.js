import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { Review } from '../models/Review.js';
import { TOUR_CATEGORIES, TOUR_REGIONS, Tour } from '../models/Tour.js';
import {
  getConfirmedGuestsForDate,
  parseFutureTravelDate,
} from '../utils/availability.js';
import {
  deleteMediaSafely,
  escapeRegex,
  extractMediaIdsFromUrls,
  saveUploadedMedia,
  validateHttpsUrl,
  validateMediaOrHttpsUrl,
} from '../utils/media.js';

const router = Router();

function parseJsonField(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      const err = new Error('Invalid JSON format for list field');
      err.status = 400;
      throw err;
    }
  }
  return fallback;
}

function buildSort(sortKey) {
  switch (sortKey) {
    case 'rating':
      return { ratingAvg: -1, reviewsCount: -1, createdAt: -1 };
    case 'price_asc':
      return { pricePerPerson: 1, createdAt: -1 };
    case 'price_desc':
      return { pricePerPerson: -1, createdAt: -1 };
    case 'duration':
      return { durationDays: 1, createdAt: -1 };
    default:
      return { featured: -1, createdAt: -1 };
  }
}

function createValidationError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function parseTourFields(body, { partial = false } = {}) {
  const payload = {};
  const has = (key) => body[key] !== undefined;

  if (!partial || has('title')) {
    payload.title = String(body.title || '').trim();
    if (!payload.title) throw createValidationError('Title is required');
  }
  if (!partial || has('destination')) {
    payload.destination = String(body.destination || '').trim();
    if (!payload.destination) {
      throw createValidationError('Destination is required');
    }
  }
  if (!partial || has('summary')) {
    payload.summary = String(body.summary || '').trim();
    if (!payload.summary) throw createValidationError('Summary is required');
  }
  if (!partial || has('description')) {
    payload.description = String(body.description || '').trim();
    if (!payload.description) {
      throw createValidationError('Description is required');
    }
  }
  if (!partial || has('category')) {
    const category = String(body.category || '').trim();
    if (!TOUR_CATEGORIES.includes(category)) {
      throw createValidationError('Invalid tour category');
    }
    payload.category = category;
  }
  if (has('region')) {
    const region = String(body.region || '').trim();
    if (region && !TOUR_REGIONS.includes(region)) {
      throw createValidationError('Invalid tour region');
    }
    payload.region = region;
  }
  if (has('bestSeason')) {
    payload.bestSeason = String(body.bestSeason || '').trim().slice(0, 80);
  }
  if (has('startingPoint')) {
    payload.startingPoint = String(body.startingPoint || '').trim().slice(0, 120);
  }
  if (!partial || has('pricePerPerson')) {
    const pricePerPerson = Number(body.pricePerPerson);
    if (!Number.isFinite(pricePerPerson) || pricePerPerson < 0) {
      throw createValidationError(
        'Price per person must be a valid non-negative number'
      );
    }
    payload.pricePerPerson = pricePerPerson;
  }
  if (!partial || has('durationDays')) {
    const durationDays = Number(body.durationDays);
    if (!Number.isInteger(durationDays) || durationDays < 1) {
      throw createValidationError(
        'Duration must be a positive whole number of days'
      );
    }
    payload.durationDays = durationDays;
  }
  if (!partial || has('maxGroupSize')) {
    const maxGroupSize = Number(body.maxGroupSize);
    if (!Number.isInteger(maxGroupSize) || maxGroupSize < 1) {
      throw createValidationError(
        'Max group size must be a positive whole number'
      );
    }
    payload.maxGroupSize = maxGroupSize;
  }
  if (!partial || has('featured')) {
    payload.featured = body.featured === true || body.featured === 'true';
  }
  if (!partial || has('highlights')) {
    payload.highlights = parseJsonField(body.highlights, [])
      .map((item) => String(item).trim())
      .filter(Boolean);
  }
  if (has('inclusions')) {
    payload.inclusions = parseJsonField(body.inclusions, [])
      .map((item) => String(item).trim())
      .filter(Boolean);
  }
  if (has('galleryUrls')) {
    const rawGallery = parseJsonField(body.galleryUrls, []);
    payload.galleryUrls = rawGallery
      .map((u) => validateMediaOrHttpsUrl(u, 'Gallery image URL'))
      .filter(Boolean);
    payload.galleryMediaIds = extractMediaIdsFromUrls(payload.galleryUrls);
  }
  if (!partial || has('itinerary')) {
    const rawItinerary = parseJsonField(body.itinerary, []);
    payload.itinerary = rawItinerary.map((item, idx) => ({
      day: Number(item.day) || idx + 1,
      title: String(item.title || '').trim(),
      details: String(item.details || '').trim(),
    }));
  }

  return payload;
}

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const region = String(req.query.region || '').trim();
    const duration = String(req.query.duration || '').trim();
    const maxPriceRaw = req.query.maxPrice;
    const featured = req.query.featured;

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: regex }, { destination: regex }, { region: regex }];
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (region && region !== 'All') {
      filter.region = region;
    }

    if (duration === '1-4d') {
      filter.durationDays = { $gte: 1, $lte: 4 };
    } else if (duration === '5-6d') {
      filter.durationDays = { $gte: 5, $lte: 6 };
    } else if (duration === '7+d') {
      filter.durationDays = { $gte: 7 };
    }

    if (maxPriceRaw !== undefined && maxPriceRaw !== '') {
      const maxPrice = Number(maxPriceRaw);
      if (Number.isFinite(maxPrice) && maxPrice > 0) {
        filter.pricePerPerson = { $lte: maxPrice };
      }
    }

    if (featured === 'true') {
      filter.featured = true;
    }

    const tours = await Tour.find(filter).sort(buildSort(req.query.sort));
    return res.json({ tours });
  } catch (err) {
    return next(err);
  }
});

// Placed before /:id so 'summary' is never parsed as an ObjectId.
router.get('/summary', async (_req, res, next) => {
  try {
    const [totalTours, regionRows, categoryRows] = await Promise.all([
      Tour.countDocuments(),
      Tour.aggregate([
        { $match: { region: { $ne: '' } } },
        { $group: { _id: '$region', count: { $sum: 1 } } },
      ]),
      Tour.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    ]);

    const regionMap = new Map(regionRows.map((r) => [r._id, r.count]));
    const categoryMap = new Map(categoryRows.map((c) => [c._id, c.count]));

    return res.json({
      totalTours,
      regions: TOUR_REGIONS.map((region) => ({
        region,
        count: regionMap.get(region) || 0,
      })),
      categories: TOUR_CATEGORIES.map((category) => ({
        category,
        count: categoryMap.get(category) || 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/availability', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tour ID' });
    }

    const tour = await Tour.findById(req.params.id).select('maxGroupSize');
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const rawDate = String(req.query.date || '').trim();
    if (!rawDate) {
      return res.json({
        maxGroupSize: tour.maxGroupSize,
        bookedGuests: 0,
        remainingSeats: tour.maxGroupSize,
      });
    }

    const parsedDate = parseFutureTravelDate(rawDate);
    if (!parsedDate) {
      return res.status(400).json({ error: 'Valid travel date is required' });
    }
    if (parsedDate.past) {
      return res
        .status(400)
        .json({ error: 'Travel date cannot be in the past' });
    }

    const bookedGuests = await getConfirmedGuestsForDate(
      tour._id,
      parsedDate.date
    );
    const remainingSeats = Math.max(0, tour.maxGroupSize - bookedGuests);

    return res.json({
      maxGroupSize: tour.maxGroupSize,
      bookedGuests,
      remainingSeats,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tour ID' });
    }

    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const relatedCriteria = [{ category: tour.category }];
    if (tour.region) {
      relatedCriteria.push({ region: tour.region });
    }

    const [reviews, relatedTours] = await Promise.all([
      Review.find({ tour: tour._id })
        .populate('user', 'name avatarUrl')
        .sort({ createdAt: -1 }),
      Tour.find({
        _id: { $ne: tour._id },
        $or: relatedCriteria,
      })
        .sort({ ratingAvg: -1, reviewsCount: -1 })
        .limit(3),
    ]);

    return res.json({ tour, reviews, relatedTours });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/',
  requireAuth,
  requireAdmin,
  uploadSingle('coverImage'),
  async (req, res, next) => {
    let savedMediaId = null;
    try {
      const payload = parseTourFields(req.body, { partial: false });

      let coverImageUrl = '';
      let coverImageMediaId = null;
      if (req.file) {
        const saved = await saveUploadedMedia(req.file);
        savedMediaId = saved.mediaId;
        coverImageUrl = saved.url;
        coverImageMediaId = saved.mediaId;
      } else if (req.body.coverImageUrl) {
        coverImageUrl = validateHttpsUrl(
          req.body.coverImageUrl,
          'Cover image URL'
        );
      }

      const tour = await Tour.create({
        ...payload,
        coverImageUrl,
        coverImageMediaId,
      });

      return res.status(201).json({ tour });
    } catch (err) {
      if (savedMediaId) {
        await deleteMediaSafely(savedMediaId);
      }
      return next(err);
    }
  }
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  uploadSingle('coverImage'),
  async (req, res, next) => {
    let savedMediaId = null;
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid tour ID' });
      }

      const existing = await Tour.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: 'Tour not found' });
      }

      const updates = parseTourFields(req.body, { partial: true });
      let oldMediaToDelete = null;

      if (req.file) {
        const saved = await saveUploadedMedia(req.file);
        savedMediaId = saved.mediaId;
        updates.coverImageUrl = saved.url;
        updates.coverImageMediaId = saved.mediaId;
        if (existing.coverImageMediaId) {
          oldMediaToDelete = existing.coverImageMediaId;
        }
      } else if (req.body.coverImageUrl !== undefined) {
        const nextUrl = String(req.body.coverImageUrl || '').trim();
        if (nextUrl !== existing.coverImageUrl) {
          updates.coverImageUrl = nextUrl
            ? validateHttpsUrl(nextUrl, 'Cover image URL')
            : '';
          updates.coverImageMediaId = null;
          if (existing.coverImageMediaId) {
            oldMediaToDelete = existing.coverImageMediaId;
          }
        }
      }

      const removedGalleryIds = [];
      if (updates.galleryMediaIds) {
        const nextSet = new Set(updates.galleryMediaIds.map(String));
        for (const prevId of existing.galleryMediaIds || []) {
          if (!nextSet.has(String(prevId))) {
            removedGalleryIds.push(prevId);
          }
        }
      }

      const tour = await Tour.findByIdAndUpdate(
        existing._id,
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (oldMediaToDelete) {
        await deleteMediaSafely(oldMediaToDelete);
      }
      for (const galleryId of removedGalleryIds) {
        await deleteMediaSafely(galleryId);
      }

      return res.json({ tour });
    } catch (err) {
      if (savedMediaId) {
        await deleteMediaSafely(savedMediaId);
      }
      return next(err);
    }
  }
);

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tour ID' });
    }

    const tour = await Tour.findByIdAndDelete(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.coverImageMediaId) {
      await deleteMediaSafely(tour.coverImageMediaId);
    }
    for (const galleryId of tour.galleryMediaIds || []) {
      await deleteMediaSafely(galleryId);
    }

    // Clean up orphaned reviews and their uploaded media while keeping bookings intact via tourSnapshot.
    const reviews = await Review.find({ tour: tour._id }).select('photoMediaId');
    for (const review of reviews) {
      if (review.photoMediaId) {
        await deleteMediaSafely(review.photoMediaId);
      }
    }
    await Review.deleteMany({ tour: tour._id });

    return res.json({ message: 'Tour deleted', id: String(tour._id) });
  } catch (err) {
    return next(err);
  }
});

export default router;
