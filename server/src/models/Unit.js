import mongoose from 'mongoose';
import { applySerializer } from './serializer.js';

const unitSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    labelFr: {
      type: String,
      required: true,
      trim: true,
    },
    labelAr: {
      type: String,
      trim: true,
      default: '',
    },
    isDecimal: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

applySerializer(unitSchema);

export const Unit = mongoose.model('Unit', unitSchema);
