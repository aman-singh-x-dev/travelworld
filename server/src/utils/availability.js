import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';

/**
 * Parses a YYYY-MM-DD or ISO date string and ensures it is >= today's UTC date boundary.
 */
export function parseFutureTravelDate(rawDate) {
  const value = String(rawDate || '').trim();
  if (!value) return null;

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  let parsed;
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    parsed = new Date(Date.UTC(year, month, day));
    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }
  } else {
    parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
  }

  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const targetUtc = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate()
  );

  if (targetUtc < todayUtc) {
    return { past: true, date: parsed };
  }
  return { past: false, date: new Date(targetUtc) };
}

/**
 * Sums total guests across all confirmed bookings for a tour on a specific UTC date.
 */
export async function getConfirmedGuestsForDate(tourId, travelDate) {
  const objectId =
    tourId instanceof mongoose.Types.ObjectId
      ? tourId
      : new mongoose.Types.ObjectId(tourId);

  const stats = await Booking.aggregate([
    {
      $match: {
        tour: objectId,
        travelDate,
        status: 'confirmed',
      },
    },
    {
      $group: {
        _id: null,
        totalGuests: { $sum: '$guests' },
      },
    },
  ]);

  return stats.length > 0 ? Number(stats[0].totalGuests) || 0 : 0;
}
