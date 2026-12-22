import { Counter } from '../models/Counter.js';

// Produces sequential document numbers like `CMD-2026-0001`.
// The sequence is scoped per prefix and year and incremented atomically.
export async function nextDocumentNumber(prefix) {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;

  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  const sequence = String(counter.seq).padStart(4, '0');
  return `${key}-${sequence}`;
}

// Produces an automatic product SKU like `CHA-0001`, derived from the first
// three letters of the category. Falls back to `ART` when no category is given.
// The sequence is scoped per prefix and incremented atomically.
export async function nextSku(category) {
  const cleaned = String(category ?? '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  const prefix = cleaned.slice(0, 3) || 'ART';
  const key = `SKU-${prefix}`;

  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  const sequence = String(counter.seq).padStart(4, '0');
  return `${prefix}-${sequence}`;
}
