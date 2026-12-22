import mongoose from 'mongoose';
import { RECORD_STATUS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    country: {
      type: String,
      trim: true,
      default: 'China',
    },
    contactPerson: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(RECORD_STATUS),
      default: RECORD_STATUS.active,
      index: true,
    },
  },
  { timestamps: true },
);

supplierSchema.index({ name: 1 });

applySerializer(supplierSchema);

export const Supplier = mongoose.model('Supplier', supplierSchema);
