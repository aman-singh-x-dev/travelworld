import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: 80,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  avatarUrl: {
    type: String,
    default: '',
    trim: true,
  },
  avatarMediaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Media',
    default: null,
  },
  phone: {
    type: String,
    default: '',
    trim: true,
    maxlength: 25,
  },
  homeCity: {
    type: String,
    default: '',
    trim: true,
    maxlength: 80,
  },
  savedTours: {
    type: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tour',
      },
    ],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const User = mongoose.model('User', userSchema);
