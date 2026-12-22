import mongoose from 'mongoose';
import { ORDER_STATUS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

const orderItemSchema = new mongoose.Schema({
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
  qtyOrdered: {
    type: Number,
    required: true,
    min: 0,
  },
  qtyReceived: {
    type: Number,
    default: 0,
    min: 0,
  },
  unitPriceCNY: {
    type: mongoose.Schema.Types.Decimal128,
    default: 0,
  },
});

const purchaseOrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },
    container: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Container',
      default: null,
    },
    orderDate: {
      type: Date,
      default: Date.now,
    },
    items: {
      type: [orderItemSchema],
      default: [],
    },
    // Derived totals — recomputed from items + active payments.
    totalCNY: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    paidCNY: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    paidMRU: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    averageRate: {
      type: Number,
      default: 0,
    },
    remainingCNY: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.draft,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true },
);

purchaseOrderSchema.index({ supplier: 1 });
purchaseOrderSchema.index({ orderDate: -1 });

applySerializer(purchaseOrderSchema);

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
