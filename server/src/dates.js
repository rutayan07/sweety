export function todayInTimeZone(
  timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata',
) {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}

export function isValidDateString(value) {
  if (typeof value !== 'string') {
    return false;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function addDays(dateString, days) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day + days);

  return [
    String(date.getUTCFullYear()).padStart(4, '0'),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

export function dailyRange(date) {
  return { from: date, to: date };
}

export function monthToDateRange(today) {
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export function previousMonthRange(today) {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;
  const lastDay = new Date(Date.UTC(previousYear, previousMonth, 0)).getUTCDate();

  return {
    from: `${String(previousYear).padStart(4, '0')}-${String(previousMonth).padStart(2, '0')}-01`,
    to: `${String(previousYear).padStart(4, '0')}-${String(previousMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}
