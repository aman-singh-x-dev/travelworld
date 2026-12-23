import mongoose from 'mongoose';

export const TOUR_CATEGORIES = [
  'Alpine',
  'Coastal',
  'Cultural',
  'Desert',
  'Culinary',
  'Wildlife',
  'Heritage',
  'Wellness',
];

export const TOUR_REGIONS = [
  'North & Himalayas',
  'Coast & Islands',
  'Rajasthan & West',
  'South & Backwaters',
  'Heritage & East',
  'Global',
];

const itineraryItemSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    details: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const tourSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Tour title is required'],
    trim: true,
    maxlength: 140,
  },
  destination: {
    type: String,
    required: [true, 'Destination is required'],
    trim: true,
    maxlength: 140,
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: TOUR_CATEGORIES,
  },
  region: {
    type: String,
    enum: ['', ...TOUR_REGIONS],
    default: '',
    trim: true,
  },
  bestSeason: {
    type: String,
    default: '',
    trim: true,
    maxlength: 80,
  },
  startingPoint: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120,
  },
  pricePerPerson: {
    type: Number,
    required: [true, 'Price per person is required'],
    min: [0, 'Price must be non-negative'],
  },
  durationDays: {
    type: Number,
    required: [true, 'Duration is required'],
    min: [1, 'Duration must be at least 1 day'],
  },
  maxGroupSize: {
    type: Number,
    required: [true, 'Max group size is required'],
    min: [1, 'Max group size must be at least 1'],
  },
  summary: {
    type: String,
    required: [true, 'Summary is required'],
    trim: true,
    maxlength: 300,
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
  },
  highlights: {
    type: [String],
    default: [],
  },
  inclusions: {
    type: [String],
    default: [],
  },
  itinerary: {
    type: [itineraryItemSchema],
    default: [],
  },
  featured: {
    type: Boolean,
    default: false,
  },
  coverImageUrl: {
    type: String,
    default: '',
    trim: true,
  },
  coverImageMediaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Media',
    default: null,
  },
  galleryUrls: {
    type: [String],
    default: [],
  },
  galleryMediaIds: {
    type: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Media',
      },
    ],
    default: [],
  },
  ratingAvg: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  reviewsCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Tour = mongoose.model('Tour', tourSchema);
