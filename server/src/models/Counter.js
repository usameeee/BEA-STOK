import mongoose from 'mongoose';

// Atomic sequence store backing document numbering (CMD-YYYY-####).
const counterSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    seq: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

export const Counter = mongoose.model('Counter', counterSchema);
