import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      required: true,
      index: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    amountCNY: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    amountMRU: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    // rate = amountMRU / amountCNY, captured at payment time.
    rate: {
      type: Number,
      default: 0,
    },
    method: {
      type: String,
      enum: Object.values(PAYMENT_METHODS),
      default: PAYMENT_METHODS.cash,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.active,
      index: true,
    },
  },
  { timestamps: true },
);

applySerializer(paymentSchema);

export const Payment = mongoose.model('Payment', paymentSchema);
