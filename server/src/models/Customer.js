import mongoose from 'mongoose';
import { RECORD_STATUS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

// Customer — a buyer who can settle purchases on credit (§5.11, §13).
// The debt is never stored here: it is always derived from the customer's
// active sales (totalMRU − paidMRU), so balances can never drift.
const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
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

customerSchema.index({ name: 1 });

applySerializer(customerSchema);

export const Customer = mongoose.model('Customer', customerSchema);
