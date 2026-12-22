import mongoose from 'mongoose';

const { Decimal128, ObjectId } = mongoose.Types;

// Recursively exposes `id`, hides `_id`, and unwraps Decimal128 to plain numbers —
// including values nested inside sub-documents and arrays (e.g. order items).
function unwrap(value) {
  if (value instanceof Decimal128) {
    return Number(value.toString());
  }

  if (Array.isArray(value)) {
    return value.map(unwrap);
  }

  if (
    value &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !(value instanceof ObjectId) &&
    !Buffer.isBuffer(value)
  ) {
    if (value._id !== undefined) {
      value.id = value._id.toString();
      delete value._id;
    }

    for (const [key, nested] of Object.entries(value)) {
      value[key] = unwrap(nested);
    }
    return value;
  }

  return value;
}

// Shared JSON shape applied to every schema.
export function applySerializer(schema) {
  schema.set('toJSON', {
    versionKey: false,
    transform: (doc, ret) => unwrap(ret),
  });
}
