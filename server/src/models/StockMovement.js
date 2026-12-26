import mongoose from 'mongoose';
import { DOCUMENT_STATUS, MOVEMENT_SOURCES, MOVEMENT_TYPES } from '../config/constants.js';
import { applySerializer } from './serializer.js';

// A single line of a Bon: the item that moved, how much, and on which day.
// The per-line date lets a single Bon total several days at once (§5.10).
const movementItemSchema = new mongoose.Schema(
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
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    // Day the line was moved; falls back to the document date when unset.
    date: {
      type: Date,
      default: null,
    },
    // Sale price in MRU — only meaningful for lines of a sale-typed Bon.
    unitPriceMRU: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { _id: false },
);

// StockMovement — a Bon d'entrée (ENTRY) or Bon de sortir (EXIT), §5.10.
const stockMovementSchema = new mongoose.Schema(
  {
    documentNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: Object.values(MOVEMENT_TYPES),
      required: true,
    },
    source: {
      type: String,
      enum: Object.values(MOVEMENT_SOURCES),
      required: true,
    },
    warehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
    },
    // The other warehouse of a transfer — the paired Bon carries the mirror (§10).
    counterpartyWarehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      default: null,
    },
    // Purchase order an ENTRY bon is attached to, when it comes from a purchase (§9.2).
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      default: null,
    },
    // Sale an EXIT bon is attached to, when the goods went out through a sale (§11).
    sale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
      default: null,
    },
    // Paired Bon in a warehouse transfer (§10) — used from phase 6 onwards.
    linkedMovement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockMovement',
      default: null,
    },
    transferGroupId: {
      type: String,
      default: '',
    },
    // Traceability for the automatic purchase-arrival entry (§9.2).
    container: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Container',
      default: null,
    },
    containerItemId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    items: {
      type: [movementItemSchema],
      default: [],
    },
    date: {
      type: Date,
      default: Date.now,
    },
    // A Bon can total several working days: `date` is the first day and
    // `dateEnd` the last one. When null, the Bon covers the single `date`.
    dateEnd: {
      type: Date,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(DOCUMENT_STATUS),
      default: DOCUMENT_STATUS.active,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockMovement',
      default: null,
    },
  },
  { timestamps: true },
);

stockMovementSchema.index({ warehouse: 1, date: -1 });
stockMovementSchema.index({ containerItemId: 1 });

applySerializer(stockMovementSchema);

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
