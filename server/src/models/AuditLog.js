import mongoose from 'mongoose';
import { AUDIT_ACTIONS } from '../config/constants.js';
import { applySerializer } from './serializer.js';

const auditLogSchema = new mongoose.Schema(
  {
    entity: {
      type: String,
      required: true,
      index: true,
    },
    // String so it can hold both ObjectId hex values and transfer group UUIDs.
    entityId: {
      type: String,
      default: null,
      index: true,
    },
    // Human-readable label of the affected record, derived automatically at
    // write time so the journal never shows a raw ObjectId (§5.13).
    description: {
      type: String,
      default: '',
    },
    action: {
      type: String,
      enum: Object.values(AUDIT_ACTIONS),
      required: true,
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: { createdAt: 'at', updatedAt: false } },
);

auditLogSchema.index({ at: -1 });

applySerializer(auditLogSchema);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
