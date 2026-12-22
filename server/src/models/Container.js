import mongoose from 'mongoose';
import {
  CONTAINER_ITEM_STATUS,
  CONTAINER_STATUS,
  CONTAINER_TYPES,
} from '../config/constants.js';
import { applySerializer } from './serializer.js';

const containerItemSchema = new mongoose.Schema({
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PurchaseOrder',
    required: true,
  },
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
  qtyArrived: {
    type: Number,
    default: 0,
    min: 0,
  },
  status: {
    type: String,
    enum: Object.values(CONTAINER_ITEM_STATUS),
    default: CONTAINER_ITEM_STATUS.pending,
  },
});

const containerSchema = new mongoose.Schema(
  {
    containerNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: Object.values(CONTAINER_TYPES),
      default: CONTAINER_TYPES.lcl,
    },
    departureDate: {
      type: Date,
    },
    arrivalDate: {
      type: Date,
    },
    items: {
      type: [containerItemSchema],
      default: [],
    },
    shippingCostCNY: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    shippingCostMRU: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    status: {
      type: String,
      enum: Object.values(CONTAINER_STATUS),
      default: CONTAINER_STATUS.preparing,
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

containerSchema.index({ status: 1, departureDate: -1 });

applySerializer(containerSchema);

export const Container = mongoose.model('Container', containerSchema);
