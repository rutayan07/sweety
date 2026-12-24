import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { AUTH_COOKIE, requireAuth } from '../middleware/requireAuth.js';

const router = Router();

const BCRYPT_ROUNDS = 10;
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS * 1000,
  };
}

function setSessionCookie(res, userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }

  const token = jwt.sign({ sub: String(userId) }, secret, {
    expiresIn: TOKEN_TTL_SECONDS,
  });

  res.cookie(AUTH_COOKIE, token, cookieOptions());
}

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    created_at: row.created_at,
  };
}

function normalizedEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

router.post('/signup', async (req, res, next) => {
  const body = req.body ?? {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = normalizedEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  const errors = {};
  if (!name) {
    errors.name = 'Name is required';
  }
  if (!email) {
    errors.email = 'Email is required';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email';
  }
  if (!password) {
    errors.password = 'Password is required';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at`,
      [name, email, passwordHash],
    );

    const user = publicUser(rows[0]);
    setSessionCookie(res, user.id);
    return res.status(201).json(user);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        errors: { email: 'An account with this email already exists' },
      });
    }
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  const body = req.body ?? {};
  const email = normalizedEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  const errors = {};
  if (!email) {
    errors.email = 'Email is required';
  }
  if (!password) {
    errors.password = 'Password is required';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, password_hash, created_at
       FROM users
       WHERE email = $1`,
      [email],
    );

    const invalid = () =>
      res.status(401).json({ errors: { form: 'Invalid email or password' } });

    const user = rows[0];
    if (!user) {
      return invalid();
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return invalid();
    }

    setSessionCookie(res, user.id);
    return res.json(publicUser(user));
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie(AUTH_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, created_at
       FROM users
       WHERE id = $1`,
      [req.userId],
    );

    if (!rows[0]) {
      res.clearCookie(AUTH_COOKIE, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
      });
      return res.status(401).json({ errors: { auth: 'Please log in to continue' } });
    }

    return res.json(publicUser(rows[0]));
  } catch (error) {
    return next(error);
  }
});

export default router;
