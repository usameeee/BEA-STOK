// Minimal external toast store.
//
// A module-level event bus so any code — React components, the global
// QueryClient / MutationCache handlers, plain async helpers — can raise a
// notification without needing React context.

let nextId = 0;
let items = [];
const listeners = new Set();

// Drop an identical toast raised twice within this window so a
// double-triggered operation never floods the screen with duplicates.
const DEDUPE_WINDOW = 1500;
const lastSeen = new Map();

const AUTO_DISMISS = { success: 4000, info: 4000, error: 6500 };

function emit() {
  for (const listener of listeners) listener(items);
}

function push(message, variant) {
  if (!message) return undefined;

  const key = `${variant}:${message}`;
  const now = Date.now();
  if (now - (lastSeen.get(key) ?? 0) < DEDUPE_WINDOW) return undefined;
  lastSeen.set(key, now);

  const id = (nextId += 1);
  items = [...items, { id, message: String(message), variant }];
  emit();

  setTimeout(() => dismiss(id), AUTO_DISMISS[variant] ?? 4000);
  return id;
}

function dismiss(id) {
  items = items.filter((item) => item.id !== id);
  emit();
}

export const toast = {
  success: (message) => push(message, 'success'),
  error: (message) => push(message, 'error'),
  info: (message) => push(message, 'info'),
  dismiss,
};

export function subscribeToasts(listener) {
  listeners.add(listener);
  listener(items);
  return () => listeners.delete(listener);
}
