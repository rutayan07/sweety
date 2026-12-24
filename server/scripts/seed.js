import bcrypt from 'bcrypt';
import { pool } from '../src/db.js';
import { addDays, previousMonthRange, todayInTimeZone } from '../src/dates.js';

const DEMO_EMAIL = 'demo@sweety.app';
const DEMO_PASSWORD = 'Demo@1234';
const SLOTS = ['fasting', 'after_breakfast', 'after_lunch', 'after_dinner'];
const SLOT_BASES = {
  fasting: 92,
  after_breakfast: 132,
  after_lunch: 146,
  after_dinner: 134,
};
const SLOT_STEPS = {
  fasting: 3,
  after_breakfast: 7,
  after_lunch: 5,
  after_dinner: 4,
};

function valueFor(date, slot) {
  const dayNumber = Number(date.slice(8, 10));
  const monthNumber = Number(date.slice(5, 7));
  const offset = (dayNumber * SLOT_STEPS[slot] + monthNumber * 3) % 16;
  return SLOT_BASES[slot] + (offset - 6);
}

function dateInMonth(monthStart, day) {
  return `${monthStart.slice(0, 8)}${String(day).padStart(2, '0')}`;
}

function buildReadings(today) {
  const entries = [];
  const previous = previousMonthRange(today);
  const previousLastDay = Number(previous.to.slice(8, 10));

  // A spread of days across last month.
  const previousDays = new Set([1, 5, 9, 13, 17, 21, 25, previousLastDay]);
  for (const day of [...previousDays].sort((a, b) => a - b)) {
    if (day > previousLastDay) continue;
    const date = dateInMonth(previous.from, day);
    for (const slot of SLOTS) {
      entries.push({ date, slot, value: valueFor(date, slot) });
    }
  }

  // Several days this month up to yesterday, then two slots today.
  const todayDay = Number(today.slice(8, 10));
  const currentMonthDays = new Set();
  for (let day = 1; day < todayDay; day += 3) {
    currentMonthDays.add(day);
  }
  if (todayDay > 1) {
    const yesterday = addDays(today, -1);
    currentMonthDays.add(Number(yesterday.slice(8, 10)));
  }

  for (const day of [...currentMonthDays].sort((a, b) => a - b)) {
    const date = dateInMonth(today, day);
    for (const slot of SLOTS) {
      entries.push({ date, slot, value: valueFor(date, slot) });
    }
  }

  // Leave after_lunch and after_dinner free today for the reviewer.
  for (const slot of ['fasting', 'after_breakfast']) {
    entries.push({ date: today, slot, value: valueFor(today, slot) });
  }

  return entries;
}

const today = todayInTimeZone();
const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
const client = await pool.connect();

try {
  await client.query('BEGIN');

  const userResult = await client.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email)
     DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    ['Demo User', DEMO_EMAIL, passwordHash],
  );
  const userId = userResult.rows[0].id;

  const readings = buildReadings(today);
  for (const reading of readings) {
    await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot)
       DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [userId, reading.date, reading.slot, reading.value],
    );
  }

  await client.query('COMMIT');

  console.log(
    `Seeded ${DEMO_EMAIL} / ${DEMO_PASSWORD} with ${readings.length} readings ` +
      `(through ${today}; after_lunch and after_dinner left free today).`,
  );
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
