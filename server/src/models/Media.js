import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema({
  data: {
    type: Buffer,
    required: true,
  },
  contentType: {
    type: String,
    required: true,
    enum: ['image/jpeg', 'image/png', 'image/webp'],
  },
  size: {
    type: Number,
    required: true,
    max: 8 * 1024 * 1024,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Media = mongoose.model('Media', mediaSchema);
