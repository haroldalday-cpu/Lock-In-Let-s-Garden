// Calendar-day helpers. Every "which day" value in this app is a 'YYYY-MM-DD' string.
// The math uses UTC internally, so the computer's own time zone can never shift a date.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUtc(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date) {
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar date in 'YYYY-MM-DD' form (rejects '2026-02-30'). */
export function isDateString(value) {
  return typeof value === 'string' && DATE_RE.test(value) && fromUtc(toUtc(value)) === value;
}

export function addDays(dateStr, days) {
  const date = toUtc(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/** Whole days from a to b (positive when b is later). */
export function diffDays(a, b) {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday (same numbering as JavaScript's getDay()). */
export function weekday(dateStr) {
  return toUtc(dateStr).getUTCDay();
}

/** The Monday of the week containing dateStr (weeks run Monday–Sunday). */
export function weekStart(dateStr) {
  return addDays(dateStr, -((weekday(dateStr) + 6) % 7));
}

/** The Monday after the week containing dateStr. */
export function nextMonday(dateStr) {
  return addDays(weekStart(dateStr), 7);
}

/** Every date from `from` to `to`, inclusive. */
export function dateRange(from, to) {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

/**
 * The app's current day: the calendar date in `timeZone` at (now − deadline).
 * A deadline of '02:00' means 01:30 on the 23rd still counts as the 22nd.
 */
export function localDate(now, timeZone, deadline = '00:00') {
  const [hours, minutes] = deadline.split(':').map(Number);
  const shifted = new Date(now.getTime() - (hours * 60 + minutes) * 60_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(shifted);
}
