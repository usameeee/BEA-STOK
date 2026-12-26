import mongoose from 'mongoose';
import { DOCUMENT_STATUS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

// A single line of a sale: the item sold, how many, and the unit price in MRU (§5.11).
const saleItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    unit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Unit',
      required: true,
    },
    qty: {
      type: Number,
      required: true,
      min: 0,
    },
    unitPriceMRU: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Day the line was sold; falls back to the sale date when unset (§5.11).
    date: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

// Sale — a point-of-sale record that generates an automatic EXIT bon (§5.11, §11).
const saleSchema = new mongoose.Schema(
  {
    saleNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    warehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    items: {
      type: [saleItemSchema],
      default: [],
    },
    totalMRU: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Derived from active customer payments — kept in sync on every mutation.
    paidMRU: {
      type: Number,
      min: 0,
      default: 0,
    },
    remainingMRU: {
      type: Number,
      default: 0,
    },
    // Automatic EXIT bon generated when the sale is created (§11.2).
    movement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockMovement',
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(DOCUMENT_STATUS),
      default: DOCUMENT_STATUS.active,
    },
  },
  { timestamps: true },
);

saleSchema.index({ warehouse: 1, date: -1 });

applySerializer(saleSchema);

export const Sale = mongoose.model('Sale', saleSchema);
