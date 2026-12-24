import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

// Keep PostgreSQL DATE values as 'YYYY-MM-DD' strings instead of local Date objects.
pg.types.setTypeParser(1082, (value) => value);

const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
const connectionString = isTest
  ? process.env.TEST_DATABASE_URL
  : process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    isTest ? 'TEST_DATABASE_URL is not set' : 'DATABASE_URL is not set',
  );
}

export const pool = new Pool({ connectionString });

export function query(text, params) {
  return pool.query(text, params);
}
