import mongoose from 'mongoose';
import { applySerializer } from './serializer.js';

// Derived projection of the stock movements (§5.9): one row per
// (warehouse, product). Kept in sync after every movement; can be rebuilt
// from the movements via the recompute endpoint (§12.6).
const stockItemSchema = new mongoose.Schema(
  {
    warehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      default: 0,
    },
    avgCostMRU: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
  },
  { timestamps: true },
);

stockItemSchema.index({ warehouse: 1, product: 1 }, { unique: true });

applySerializer(stockItemSchema);

export const StockItem = mongoose.model('StockItem', stockItemSchema);
