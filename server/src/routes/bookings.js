import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { Booking, generateBookingCode } from '../models/Booking.js';
import { Tour } from '../models/Tour.js';
import {
  getConfirmedGuestsForDate,
  parseFutureTravelDate,
} from '../utils/availability.js';

const router = Router();
const VALID_BOOKING_STATUSES = ['confirmed', 'completed', 'cancelled'];

export { parseFutureTravelDate };

router.get('/', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const bookings = await Booking.find({})
      .populate('user', 'name email phone')
      .populate(
        'tour',
        'title destination coverImageUrl durationDays pricePerPerson startingPoint'
      )
      .sort({ createdAt: -1 });
    return res.json({ bookings });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate(
        'tour',
        'title destination coverImageUrl durationDays pricePerPerson startingPoint'
      )
      .sort({ createdAt: -1 });
    return res.json({ bookings });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { tourId, travelDate, guests } = req.body;
    const contactPhone = String(req.body.contactPhone || '').trim().slice(0, 25);
    const specialRequests = String(req.body.specialRequests || '')
      .trim()
      .slice(0, 400);

    if (!mongoose.isValidObjectId(tourId)) {
      return res.status(400).json({ error: 'Invalid tour ID' });
    }

    const parsedDate = parseFutureTravelDate(travelDate);
    if (!parsedDate) {
      return res.status(400).json({ error: 'Valid travel date is required' });
    }
    if (parsedDate.past) {
      return res
        .status(400)
        .json({ error: 'Travel date cannot be in the past' });
    }

    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      return res
        .status(400)
        .json({ error: 'Guests must be a whole number of at least 1' });
    }

    const tour = await Tour.findById(tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (guestCount > tour.maxGroupSize) {
      return res.status(400).json({
        error: `Group size cannot exceed maximum of ${tour.maxGroupSize} guests`,
      });
    }

    // Prevent the same user from booking the same tour on the same date twice.
    const existingBooking = await Booking.exists({
      user: req.user._id,
      tour: tour._id,
      travelDate: parsedDate.date,
      status: 'confirmed',
    });
    if (existingBooking) {
      return res.status(409).json({
        error: 'You already have a confirmed booking for this tour on this date',
      });
    }

    // Enforce aggregate capacity across all confirmed bookings for this date.
    const bookedGuests = await getConfirmedGuestsForDate(
      tour._id,
      parsedDate.date
    );
    if (bookedGuests + guestCount > tour.maxGroupSize) {
      const remaining = Math.max(0, tour.maxGroupSize - bookedGuests);
      return res.status(409).json({
        error: `Only ${remaining} spot(s) remaining for this date`,
      });
    }

    const tourSnapshot = {
      title: tour.title,
      destination: tour.destination,
      coverImageUrl: tour.coverImageUrl || '',
      durationDays: tour.durationDays,
      pricePerPerson: tour.pricePerPerson,
      startingPoint: tour.startingPoint || '',
    };
    const totalPrice = tour.pricePerPerson * guestCount;

    let booking;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        booking = await Booking.create({
          bookingCode: generateBookingCode(),
          user: req.user._id,
          tour: tour._id,
          tourSnapshot,
          travelDate: parsedDate.date,
          guests: guestCount,
          totalPrice,
          contactPhone,
          specialRequests,
          status: 'confirmed',
        });
        break;
      } catch (err) {
        if (err.code === 11000 && err.keyPattern?.bookingCode && attempt < 2) {
          continue;
        }
        throw err;
      }
    }

    return res.status(201).json({ booking });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid booking ID' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (String(booking.user) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ error: 'You can only cancel your own bookings' });
    }

    if (booking.status !== 'confirmed') {
      return res.status(400).json({
        error: 'Completed or cancelled bookings cannot be cancelled',
      });
    }

    const dateCheck = parseFutureTravelDate(
      booking.travelDate instanceof Date
        ? booking.travelDate.toISOString()
        : booking.travelDate
    );
    if (dateCheck?.past) {
      return res
        .status(400)
        .json({ error: 'Past departures cannot be cancelled' });
    }

    booking.status = 'cancelled';
    await booking.save();
    await booking.populate(
      'tour',
      'title destination coverImageUrl durationDays pricePerPerson startingPoint'
    );

    return res.json({ booking });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id/status',
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid booking ID' });
      }

      const status = String(req.body.status || '').trim();
      if (!VALID_BOOKING_STATUSES.includes(status)) {
        return res.status(400).json({
          error: 'Status must be confirmed, completed, or cancelled',
        });
      }

      const booking = await Booking.findById(req.params.id);
      if (!booking) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      booking.status = status;
      await booking.save();
      await booking.populate('user', 'name email phone');
      await booking.populate(
        'tour',
        'title destination coverImageUrl durationDays pricePerPerson startingPoint'
      );

      return res.json({ booking });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
