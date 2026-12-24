import { readFileSync } from 'node:fs';
import { pool } from '../src/db.js';

const schemaUrl = new URL('../db/schema.sql', import.meta.url);
const schema = readFileSync(schemaUrl, 'utf8');

try {
  await pool.query(schema);
  console.log('Database schema is ready.');
} catch (error) {
  console.error('Database setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
