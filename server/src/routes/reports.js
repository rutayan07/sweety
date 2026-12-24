import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  dailyRange,
  monthToDateRange,
  previousMonthRange,
  todayInTimeZone,
} from '../dates.js';
import { validateDateValue } from '../validation.js';

const router = Router();

router.use(requireAuth);

const VALID_RANGES = new Set(['daily', 'month_to_date', 'previous_month']);
const SLOT_ORDER = `CASE slot
  WHEN 'fasting' THEN 1
  WHEN 'after_breakfast' THEN 2
  WHEN 'after_lunch' THEN 3
  WHEN 'after_dinner' THEN 4
END`;

router.get('/', async (req, res) => {
  const range = typeof req.query.range === 'string' ? req.query.range : '';
  if (!VALID_RANGES.has(range)) {
    return res.status(400).json({
      errors: { range: 'Choose a valid report range' },
    });
  }

  const today = todayInTimeZone();
  let period;

  if (range === 'daily') {
    const rawDate = req.query.date === undefined ? today : req.query.date;
    if (typeof rawDate !== 'string') {
      return res.status(400).json({ errors: { date: 'Enter a valid date' } });
    }
    const { date, error } = validateDateValue(rawDate, today);
    if (error) {
      return res.status(400).json({ errors: { date: error } });
    }
    period = dailyRange(date);
  } else if (range === 'month_to_date') {
    period = monthToDateRange(today);
  } else {
    period = previousMonthRange(today);
  }

  const [summaryResult, readingsResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS count, MAX(value) AS highest, MIN(value) AS lowest,
              ROUND(AVG(value), 1)::float AS average
       FROM readings
       WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
      [req.userId, period.from, period.to],
    ),
    pool.query(
      `SELECT id, reading_date AS date, slot, value, created_at, updated_at
       FROM readings
       WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
       ORDER BY reading_date ASC, ${SLOT_ORDER} ASC`,
      [req.userId, period.from, period.to],
    ),
  ]);

  const summary = summaryResult.rows[0];

  return res.json({
    from: period.from,
    to: period.to,
    count: summary.count,
    highest: summary.highest,
    lowest: summary.lowest,
    average: summary.average,
    readings: readingsResult.rows,
  });
});

export default router;
