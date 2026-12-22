import { AsyncLocalStorage } from 'node:async_hooks';

// Carries the authenticated actor across the async call chain of a request so
// services can attribute audit entries without threading the user through every
// signature (single-user app, §5.13).
const storage = new AsyncLocalStorage();

export function runWithActor(actorId, callback) {
  return storage.run({ actorId: actorId ?? null }, callback);
}

export function getActorId() {
  return storage.getStore()?.actorId ?? null;
}
