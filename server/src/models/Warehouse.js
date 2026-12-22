import mongoose from 'mongoose';
import { RECORD_STATUS, WAREHOUSE_TYPES } from '../config/constants.js';
import { applySerializer } from './serializer.js';

const warehouseSchema = new mongoose.Schema(
  {
    nameFr: {
      type: String,
      required: true,
      trim: true,
    },
    nameAr: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: Object.values(WAREHOUSE_TYPES),
      required: true,
    },
    isDefaultReceiving: {
      type: Boolean,
      default: false,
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

applySerializer(warehouseSchema);

export const Warehouse = mongoose.model('Warehouse', warehouseSchema);
