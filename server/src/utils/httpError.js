// Lightweight error factory carrying an HTTP status.
export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
