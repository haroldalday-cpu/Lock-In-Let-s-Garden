// Display helpers. Dates arrive from the server as 'YYYY-MM-DD' (already in Manila time),
// so they're formatted as UTC here to avoid the browser's time zone shifting them.

function toUtc(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

const formatters = {
  long: new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }),
  short: new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }),
  month: new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' }),
};

export const longDate = (s) => formatters.long.format(toUtc(s));
export const shortDate = (s) => formatters.short.format(toUtc(s));
export const monthName = (s) => formatters.month.format(toUtc(s));

export function addDays(dateStr, days) {
  const d = toUtc(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing dateStr. */
export function weekStart(dateStr) {
  const day = toUtc(dateStr).getUTCDay();
  return addDays(dateStr, -((day + 6) % 7));
}

export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Display order for weekday pickers: Monday first. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function frequencyText(task) {
  if (task.frequency === 'daily') return 'Every day';
  if (task.frequency === 'times_per_week') return `${task.timesPerWeek}× a week`;
  const days = WEEKDAY_ORDER.filter((d) => task.weekdays?.includes(d));
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays';
  return days.map((d) => WEEKDAY_NAMES[d]).join(', ');
}

export function targetText(task) {
  if (task.type === 'binary') return 'Done / not done';
  return `${task.targetValue} ${task.type === 'duration' ? 'min' : task.unit}`;
}
