// Builds an inclusive { $gte, $lte } filter for date queries.
// A date-only upper bound (YYYY-MM-DD) is extended to the end of that day so
// the whole day is included in the range.
export function dateRangeFilter(from, to) {
  const range = {};

  if (from) {
    const start = new Date(from);
    if (!Number.isNaN(start.getTime())) range.$gte = start;
  }

  if (to) {
    const end = new Date(to);
    if (!Number.isNaN(end.getTime())) {
      if (typeof to === 'string' && to.length <= 10) end.setUTCHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }

  return Object.keys(range).length ? range : null;
}
