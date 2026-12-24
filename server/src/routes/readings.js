import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { todayInTimeZone } from '../dates.js';
import { validateDateValue, validateReadingInput } from '../validation.js';

const router = Router();

router.use(requireAuth);

const READING_COLUMNS =
  'id, reading_date AS date, slot, value, created_at, updated_at';
const SLOT_ORDER = `CASE slot
  WHEN 'fasting' THEN 1
  WHEN 'after_breakfast' THEN 2
  WHEN 'after_lunch' THEN 3
  WHEN 'after_dinner' THEN 4
END`;
const MAX_PG_INT = 2147483647;

const DUPLICATE_MESSAGE = 'A reading for this slot already exists on this date';
const MAXIMUM_MESSAGE = 'Maximum 4 readings per day reached';
const NOT_FOUND_MESSAGE = 'Reading not found';

function parseReadingId(rawId) {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id <= MAX_PG_INT ? id : null;
}

function notFound(res) {
  return res.status(404).json({ errors: { reading: NOT_FOUND_MESSAGE } });
}

router.get('/', async (req, res) => {
  const today = todayInTimeZone();
  let dateFilter = null;

  if (req.query.date !== undefined) {
    if (typeof req.query.date !== 'string') {
      return res.status(400).json({ errors: { date: 'Enter a valid date' } });
    }
    const { date, error } = validateDateValue(req.query.date, today);
    if (error) {
      return res.status(400).json({ errors: { date: error } });
    }
    dateFilter = date;
  }

  const params = [req.userId];
  let where = 'user_id = $1';
  if (dateFilter) {
    params.push(dateFilter);
    where += ' AND reading_date = $2';
  }

  const { rows } = await pool.query(
    `SELECT ${READING_COLUMNS}
     FROM readings
     WHERE ${where}
     ORDER BY reading_date DESC, ${SLOT_ORDER} ASC`,
    params,
  );

  return res.json(rows);
});

router.post('/', async (req, res, next) => {
  const { errors, date, slot, value } = validateReadingInput(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const { rows: existing } = await pool.query(
      `SELECT COUNT(*)::int AS count, COALESCE(BOOL_OR(slot = $3), false) AS slot_used
       FROM readings
       WHERE user_id = $1 AND reading_date = $2`,
      [req.userId, date, slot],
    );

    if (existing[0].count >= 4) {
      return res.status(409).json({ errors: { date: MAXIMUM_MESSAGE } });
    }
    if (existing[0].slot_used) {
      return res.status(409).json({ errors: { slot: DUPLICATE_MESSAGE } });
    }

    const { rows } = await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING ${READING_COLUMNS}`,
      [req.userId, date, slot, value],
    );

    return res.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ errors: { slot: DUPLICATE_MESSAGE } });
    }
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  const id = parseReadingId(req.params.id);
  if (id === null) {
    return notFound(res);
  }

  try {
    const owned = await pool.query(
      'SELECT id FROM readings WHERE id = $1 AND user_id = $2',
      [id, req.userId],
    );
    if (owned.rowCount === 0) {
      return notFound(res);
    }

    const { errors, date, slot, value } = validateReadingInput(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ errors });
    }

    const { rows: existing } = await pool.query(
      `SELECT COUNT(*)::int AS count, COALESCE(BOOL_OR(slot = $3), false) AS slot_used
       FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND id <> $4`,
      [req.userId, date, slot, id],
    );

    if (existing[0].count >= 4) {
      return res.status(409).json({ errors: { date: MAXIMUM_MESSAGE } });
    }
    if (existing[0].slot_used) {
      return res.status(409).json({ errors: { slot: DUPLICATE_MESSAGE } });
    }

    const { rows } = await pool.query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3, updated_at = now()
       WHERE id = $4 AND user_id = $5
       RETURNING ${READING_COLUMNS}`,
      [date, slot, value, id, req.userId],
    );

    if (rows.length === 0) {
      return notFound(res);
    }
    return res.json(rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ errors: { slot: DUPLICATE_MESSAGE } });
    }
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  const id = parseReadingId(req.params.id);
  if (id === null) {
    return notFound(res);
  }

  try {
    const result = await pool.query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2',
      [id, req.userId],
    );
    if (result.rowCount === 0) {
      return notFound(res);
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
