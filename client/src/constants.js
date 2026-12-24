export const SLOT_OPTIONS = [
  {
    value: 'fasting',
    label: 'Fasting',
    hint: 'Before breakfast',
    color: '#e87451',
  },
  {
    value: 'after_breakfast',
    label: 'After breakfast',
    hint: 'Morning check-in',
    color: '#d39a35',
  },
  {
    value: 'after_lunch',
    label: 'After lunch',
    hint: 'Midday check-in',
    color: '#1e6b57',
  },
  {
    value: 'after_dinner',
    label: 'After dinner',
    hint: 'Evening check-in',
    color: '#6d8cae',
  },
];

export const SLOT_BY_VALUE = Object.fromEntries(
  SLOT_OPTIONS.map((slot) => [slot.value, slot]),
);
