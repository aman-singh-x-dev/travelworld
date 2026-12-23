import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { Booking } from '../models/Booking.js';
import { Media } from '../models/Media.js';
import { Review } from '../models/Review.js';
import { Tour } from '../models/Tour.js';
import { User } from '../models/User.js';
import { sanitizeUser } from './auth.js';

const router = Router();
const ATLAS_M0_LIMIT_MB = 512;

router.use(requireAuth, requireAdmin);

router.get('/stats', async (_req, res, next) => {
  try {
    const [
      totalTours,
      featuredTours,
      bookingGroups,
      slotRows,
      mediaRows,
      recentBookings,
    ] = await Promise.all([
      Tour.countDocuments(),
      Tour.countDocuments({ featured: true }),
      Booking.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            revenue: { $sum: '$totalPrice' },
          },
        },
      ]),
      Booking.aggregate([
        { $match: { status: 'confirmed' } },
        {
          $group: {
            _id: { tour: '$tour', travelDate: '$travelDate' },
            bookedGuests: { $sum: '$guests' },
          },
        },
        {
          $lookup: {
            from: 'tours',
            localField: '_id.tour',
            foreignField: '_id',
            as: 'tourDoc',
          },
        },
        {
          $project: {
            bookedGuests: 1,
            maxGroupSize: {
              $ifNull: [{ $arrayElemAt: ['$tourDoc.maxGroupSize', 0] }, 0],
            },
          },
        },
      ]),
      Media.aggregate([
        {
          $group: {
            _id: null,
            totalBytes: { $sum: '$size' },
            count: { $sum: 1 },
          },
        },
      ]),
      Booking.find({})
        .populate('user', 'name email')
        .populate('tour', 'title destination')
        .sort({ createdAt: -1 })
        .limit(8),
    ]);

    const countsByStatus = new Map(
      bookingGroups.map((row) => [row._id, { count: row.count, revenue: row.revenue }])
    );
    const confirmed = countsByStatus.get('confirmed') || { count: 0, revenue: 0 };
    const completed = countsByStatus.get('completed') || { count: 0, revenue: 0 };
    const cancelled = countsByStatus.get('cancelled') || { count: 0, revenue: 0 };

    const confirmedRevenue = (confirmed.revenue || 0) + (completed.revenue || 0);

    let totalBookedSeats = 0;
    let totalSlotCapacity = 0;
    for (const slot of slotRows) {
      totalBookedSeats += Number(slot.bookedGuests) || 0;
      totalSlotCapacity += Number(slot.maxGroupSize) || 0;
    }
    const seatOccupancyPct =
      totalSlotCapacity > 0
        ? Math.min(100, Math.round((totalBookedSeats / totalSlotCapacity) * 100))
        : 0;

    const mediaBytes = mediaRows[0]?.totalBytes || 0;
    const mediaCount = mediaRows[0]?.count || 0;
    const mediaMb = Number((mediaBytes / (1024 * 1024)).toFixed(2));

    let dbStorageMb = 0;
    let dbDataMb = 0;
    try {
      if (mongoose.connection.db && typeof mongoose.connection.db.stats === 'function') {
        const stats = await mongoose.connection.db.stats();
        dbStorageMb = Number(((stats.storageSize || 0) / (1024 * 1024)).toFixed(2));
        dbDataMb = Number(((stats.dataSize || 0) / (1024 * 1024)).toFixed(2));
      }
    } catch {
      dbStorageMb = 0;
      dbDataMb = 0;
    }

    return res.json({
      revenueInr: confirmedRevenue,
      bookings: {
        confirmed: confirmed.count,
        completed: completed.count,
        cancelled: cancelled.count,
        total: confirmed.count + completed.count + cancelled.count,
      },
      seatOccupancyPct,
      tours: {
        total: totalTours,
        featured: featuredTours,
      },
      storage: {
        mediaCount,
        mediaBytes,
        mediaMb,
        atlasQuotaMb: ATLAS_M0_LIMIT_MB,
        dbStorageMb,
        dbDataMb,
      },
      recentBookings,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const [users, bookingCounts] = await Promise.all([
      User.find({}).select('-passwordHash').sort({ createdAt: -1 }),
      Booking.aggregate([
        { $group: { _id: '$user', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(
      bookingCounts.map((row) => [String(row._id), row.count])
    );

    return res.json({
      users: users.map((user) => ({
        ...sanitizeUser(user),
        bookingsCount: countMap.get(String(user._id)) || 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const role = String(req.body.role || '').trim();
    if (role !== 'user' && role !== 'admin') {
      return res.status(400).json({ error: 'Role must be user or admin' });
    }

    if (String(req.params.id) === String(req.user._id)) {
      return res
        .status(400)
        .json({ error: 'You cannot change your own role' });
    }

    const target = await User.findById(req.params.id).select('-passwordHash');
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (target.role === 'admin' && role === 'user') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res
          .status(400)
          .json({ error: 'Cannot demote the last remaining admin' });
      }
    }

    target.role = role;
    await target.save();

    return res.json({ user: sanitizeUser(target) });
  } catch (err) {
    return next(err);
  }
});

router.get('/reviews', async (_req, res, next) => {
  try {
    const reviews = await Review.find({})
      .populate('user', 'name email avatarUrl')
      .populate('tour', 'title destination')
      .sort({ createdAt: -1 });
    return res.json({ reviews });
  } catch (err) {
    return next(err);
  }
});

export default router;
