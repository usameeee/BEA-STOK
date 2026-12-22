import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

// A partial customer payment recorded against a sale (§5.11). A sale can be
// settled in several instalments; the sale keeps paidMRU/remainingMRU in sync.
const salePaymentSchema = new mongoose.Schema(
  {
    sale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
      required: true,
      index: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    amountMRU: {
      type: Number,
      required: true,
      min: 0,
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

applySerializer(salePaymentSchema);

export const SalePayment = mongoose.model('SalePayment', salePaymentSchema);
