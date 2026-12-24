export const APP_TIMEZONE =
  import.meta.env.VITE_APP_TIMEZONE || 'Asia/Kolkata';

export function todayString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
  }).format(new Date());
}

function parseDateString(value) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function formatDateLong(value) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateString(value));
}

export function formatDateMedium(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateString(value));
}

export function formatDayMonth(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(parseDateString(value));
}
