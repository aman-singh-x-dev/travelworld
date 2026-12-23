import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema({
  tour: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tour',
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [1, 'Rating must be between 1 and 5'],
    max: [5, 'Rating must be between 1 and 5'],
  },
  comment: {
    type: String,
    required: [true, 'Review comment is required'],
    trim: true,
    maxlength: 1200,
  },
  photoUrl: {
    type: String,
    default: '',
    trim: true,
  },
  photoMediaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Media',
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

reviewSchema.index({ tour: 1, user: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
