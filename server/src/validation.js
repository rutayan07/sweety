import { isValidDateString, todayInTimeZone } from './dates.js';

export const SLOTS = ['fasting', 'after_breakfast', 'after_lunch', 'after_dinner'];

export function validateDateValue(rawDate, today) {
  const date = typeof rawDate === 'string' ? rawDate.trim() : rawDate;

  if (!isValidDateString(date)) {
    return { date: null, error: 'Enter a valid date' };
  }
  if (date > today) {
    return { date: null, error: 'Date cannot be in the future' };
  }
  return { date, error: null };
}

export function validateReadingInput(input, today = todayInTimeZone()) {
  const body = input ?? {};
  const errors = {};

  let value = null;
  const rawValue = body.value;
  const isBlank =
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === 'string' && rawValue.trim() === '');

  if (isBlank) {
    errors.value = 'Value is required';
  } else {
    let candidate = Number.NaN;
    if (typeof rawValue === 'number') {
      candidate = rawValue;
    } else if (
      typeof rawValue === 'string' &&
      /^[+-]?\d+$/.test(rawValue.trim())
    ) {
      candidate = Number(rawValue.trim());
    }

    if (!Number.isInteger(candidate)) {
      errors.value = 'Value must be a whole number';
    } else if (candidate < 40 || candidate > 600) {
      errors.value = 'Value must be between 40 and 600 mg/dl';
    } else {
      value = candidate;
    }
  }

  const { date, error: dateError } = validateDateValue(body.date, today);
  if (dateError) {
    errors.date = dateError;
  }

  const slot = typeof body.slot === 'string' ? body.slot.trim() : body.slot;
  if (!SLOTS.includes(slot)) {
    errors.slot = 'Choose a valid time slot';
  }

  return { errors, date, slot, value };
}
