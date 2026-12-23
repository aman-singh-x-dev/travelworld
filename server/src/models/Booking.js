import crypto from 'node:crypto';
import mongoose from 'mongoose';

const tourSnapshotSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    destination: { type: String, required: true },
    coverImageUrl: { type: String, default: '' },
    durationDays: { type: Number, required: true },
    pricePerPerson: { type: Number, required: true },
    startingPoint: { type: String, default: '' },
  },
  { _id: false }
);

export function generateBookingCode() {
  return `TW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

const bookingSchema = new mongoose.Schema({
  bookingCode: {
    type: String,
    required: true,
    unique: true,
    default: generateBookingCode,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  tour: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tour',
    required: true,
  },
  tourSnapshot: {
    type: tourSnapshotSchema,
    required: true,
  },
  travelDate: {
    type: Date,
    required: true,
  },
  guests: {
    type: Number,
    required: true,
    min: 1,
  },
  totalPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  contactPhone: {
    type: String,
    default: '',
    trim: true,
    maxlength: 25,
  },
  specialRequests: {
    type: String,
    default: '',
    trim: true,
    maxlength: 400,
  },
  status: {
    type: String,
    enum: ['confirmed', 'completed', 'cancelled'],
    default: 'confirmed',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Booking = mongoose.model('Booking', bookingSchema);
