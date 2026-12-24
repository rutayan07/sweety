import { readFileSync } from 'node:fs';
import bcrypt from 'bcrypt';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import app from '../src/app.js';
import { pool } from '../src/db.js';
import {
  addDays,
  monthToDateRange,
  previousMonthRange,
  todayInTimeZone,
} from '../src/dates.js';

const PASSWORD = 'StrongPass123';
let userSequence = 0;

function nextEmail(prefix = 'user') {
  userSequence += 1;
  return `${prefix}${userSequence}@example.com`;
}

async function signupAgent(overrides = {}) {
  const agent = request.agent(app);
  const email = overrides.email ?? nextEmail();
  const response = await agent.post('/api/auth/signup').send({
    name: 'Test User',
    email,
    password: PASSWORD,
    ...overrides,
  });
  expect(response.status).toBe(201);
  return { agent, user: response.body, email };
}

async function createReading(agent, overrides = {}) {
  const today = todayInTimeZone();
  const payload = {
    date: today,
    slot: 'fasting',
    value: 100,
    ...overrides,
  };
  return agent.post('/api/readings').send(payload);
}

beforeAll(async () => {
  const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
});

beforeEach(async () => {
  await pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/health', () => {
  it('returns ok', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });
});

describe('auth', () => {
  it('signs up, normalises email, sets an auth cookie, and serves /me', async () => {
    const agent = request.agent(app);
    const response = await agent.post('/api/auth/signup').send({
      name: '  Asha Rao  ',
      email: '  ASHA@Example.COM ',
      password: PASSWORD,
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@example.com',
    });
    expect(response.body.id).toEqual(expect.any(Number));
    expect(response.body.created_at).toBeTruthy();
    expect(response.body).not.toHaveProperty('password_hash');
    expect(response.body).not.toHaveProperty('password');

    const cookieHeader = response.headers['set-cookie'].join(';');
    expect(cookieHeader).toMatch(/sweety_token=/);
    expect(cookieHeader).toMatch(/HttpOnly/i);
    expect(cookieHeader).toMatch(/SameSite=Lax/i);
    expect(cookieHeader).toMatch(/Path=\//i);
    expect(cookieHeader).toMatch(/Max-Age=\d+/i);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body).toEqual(response.body);

    const anonymousMe = await request(app).get('/api/auth/me');
    expect(anonymousMe.status).toBe(401);
    expect(anonymousMe.body).toEqual({
      errors: { auth: 'Please log in to continue' },
    });

    const { rows } = await pool.query(
      'SELECT password_hash FROM users WHERE email = $1',
      ['asha@example.com'],
    );
    expect(rows[0].password_hash).not.toBe(PASSWORD);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$1\d\$/);
    expect(await bcrypt.compare(PASSWORD, rows[0].password_hash)).toBe(true);
  });

  it('validates signup fields', async () => {
    const cases = [
      [{ name: ' ', email: 'a@example.com', password: PASSWORD }, 'name', 'Name is required'],
      [{ name: 'Asha', email: '', password: PASSWORD }, 'email', 'Email is required'],
      [{ name: 'Asha', email: 'not-an-email', password: PASSWORD }, 'email', 'Enter a valid email'],
      [{ name: 'Asha', email: 'a@example.com', password: '' }, 'password', 'Password is required'],
      [{ name: 'Asha', email: 'a@example.com', password: 'short' }, 'password', 'Password must be at least 8 characters'],
    ];

    for (const [body, field, message] of cases) {
      const response = await request(app).post('/api/auth/signup').send(body);
      expect(response.status).toBe(400);
      expect(response.body.errors[field]).toBe(message);
    }
  });

  it('rejects duplicate emails regardless of case', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'First User',
      email: 'dup@example.com',
      password: PASSWORD,
    });

    const duplicate = await request(app).post('/api/auth/signup').send({
      name: 'Second User',
      email: '  DUP@Example.com ',
      password: PASSWORD,
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.errors.email).toMatch(/already exists/i);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
    expect(rows[0].count).toBe(1);
  });

  it('logs in, uses the same error for wrong email and wrong password, then logs out', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Login User',
      email: 'login@example.com',
      password: PASSWORD,
    });

    const missing = await request(app).post('/api/auth/login').send({});
    expect(missing.status).toBe(400);
    expect(missing.body.errors).toEqual({
      email: 'Email is required',
      password: 'Password is required',
    });

    const wrongPassword = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'not-the-password',
    });
    const wrongEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'not-the-password',
    });

    expect(wrongPassword.status).toBe(401);
    expect(wrongEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual({
      errors: { form: 'Invalid email or password' },
    });
    expect(wrongEmail.body).toEqual(wrongPassword.body);

    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({
      email: '  LOGIN@example.com ',
      password: PASSWORD,
    });
    expect(login.status).toBe(200);
    expect(login.body).toMatchObject({
      name: 'Login User',
      email: 'login@example.com',
    });
    expect(login.body).not.toHaveProperty('password_hash');
    expect(login.headers['set-cookie'].join(';')).toMatch(/HttpOnly/i);

    expect((await agent.get('/api/auth/me')).status).toBe(200);

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('readings', () => {
  it('requires authentication on every readings endpoint', async () => {
    expect((await request(app).get('/api/readings')).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/readings')
          .send({ date: todayInTimeZone(), slot: 'fasting', value: 100 })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .put('/api/readings/1')
          .send({ date: todayInTimeZone(), slot: 'fasting', value: 100 })
      ).status,
    ).toBe(401);
    expect((await request(app).delete('/api/readings/1')).status).toBe(401);
  });

  it('validates value, date and slot with the required messages', async () => {
    const { agent } = await signupAgent();
    const today = todayInTimeZone();
    const tomorrow = addDays(today, 1);

    const cases = [
      [{ date: today, slot: 'fasting' }, 'value', 'Value is required'],
      [{ date: today, slot: 'fasting', value: '' }, 'value', 'Value is required'],
      [{ date: today, slot: 'fasting', value: '   ' }, 'value', 'Value is required'],
      [{ date: today, slot: 'fasting', value: 110.5 }, 'value', 'Value must be a whole number'],
      [{ date: today, slot: 'fasting', value: 'abc' }, 'value', 'Value must be a whole number'],
      [{ date: today, slot: 'fasting', value: 39 }, 'value', 'Value must be between 40 and 600 mg/dl'],
      [{ date: today, slot: 'fasting', value: 601 }, 'value', 'Value must be between 40 and 600 mg/dl'],
      [{ slot: 'fasting', value: 100 }, 'date', 'Enter a valid date'],
      [{ date: '2026-02-30', slot: 'fasting', value: 100 }, 'date', 'Enter a valid date'],
      [{ date: tomorrow, slot: 'fasting', value: 100 }, 'date', 'Date cannot be in the future'],
      [{ date: today, slot: 'midnight', value: 100 }, 'slot', 'Choose a valid time slot'],
    ];

    for (const [body, field, message] of cases) {
      const response = await agent.post('/api/readings').send(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body.errors[field]).toBe(message);
    }

    const invalidFilter = await agent.get('/api/readings?date=2026-02-30');
    expect(invalidFilter.status).toBe(400);
    expect(invalidFilter.body.errors.date).toBe('Enter a valid date');
  });

  it('creates, updates and deletes a reading and ignores client user_id', async () => {
    const { agent, user } = await signupAgent();
    const { agent: otherAgent, user: otherUser } = await signupAgent();
    const today = todayInTimeZone();

    const created = await agent.post('/api/readings').send({
      date: today,
      slot: 'after_breakfast',
      value: '142',
      user_id: otherUser.id,
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      date: today,
      slot: 'after_breakfast',
      value: 142,
    });
    expect(created.body).not.toHaveProperty('user_id');

    const stored = await pool.query('SELECT user_id FROM readings WHERE id = $1', [
      created.body.id,
    ]);
    expect(stored.rows[0].user_id).toBe(user.id);
    expect((await otherAgent.get('/api/readings')).body).toEqual([]);

    const updated = await agent.put(`/api/readings/${created.body.id}`).send({
      date: today,
      slot: 'after_lunch',
      value: 155,
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      id: created.body.id,
      date: today,
      slot: 'after_lunch',
      value: 155,
    });

    const deleted = await agent.delete(`/api/readings/${created.body.id}`);
    expect(deleted.status).toBe(204);
    expect((await agent.get('/api/readings')).body).toEqual([]);
    expect((await agent.delete(`/api/readings/${created.body.id}`)).status).toBe(404);
  });

  it('lists newest date first with slots in day order and filters by date', async () => {
    const { agent } = await signupAgent();
    const today = todayInTimeZone();
    const yesterday = addDays(today, -1);

    const payloads = [
      { date: today, slot: 'after_dinner', value: 170 },
      { date: yesterday, slot: 'after_lunch', value: 150 },
      { date: today, slot: 'fasting', value: 90 },
      { date: today, slot: 'after_lunch', value: 160 },
      { date: today, slot: 'after_breakfast', value: 140 },
    ];
    for (const payload of payloads) {
      const response = await createReading(agent, payload);
      expect(response.status, JSON.stringify(response.body)).toBe(201);
    }

    const list = await agent.get('/api/readings');
    expect(list.status).toBe(200);
    expect(list.body.map((reading) => `${reading.date}:${reading.slot}`)).toEqual([
      `${today}:fasting`,
      `${today}:after_breakfast`,
      `${today}:after_lunch`,
      `${today}:after_dinner`,
      `${yesterday}:after_lunch`,
    ]);

    const filtered = await agent.get(`/api/readings?date=${today}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body).toHaveLength(4);
    expect(filtered.body.every((reading) => reading.date === today)).toBe(true);
  });

  it('rejects a duplicate slot and prioritises the 4-per-day maximum', async () => {
    const { agent } = await signupAgent();
    const today = todayInTimeZone();

    expect((await createReading(agent, { slot: 'fasting', value: 90 })).status).toBe(201);

    const duplicate = await createReading(agent, { slot: 'fasting', value: 95 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.errors.slot).toBe(
      'A reading for this slot already exists on this date',
    );

    for (const [slot, value] of [
      ['after_breakfast', 130],
      ['after_lunch', 145],
      ['after_dinner', 150],
    ]) {
      expect((await createReading(agent, { slot, value })).status).toBe(201);
    }

    // The day is full, and the slot also already exists: maximum must win.
    const fullDay = await createReading(agent, { slot: 'fasting', value: 99 });
    expect(fullDay.status).toBe(409);
    expect(fullDay.body.errors.date).toBe('Maximum 4 readings per day reached');
  });

  it('excludes the edited reading from the maximum and duplicate checks', async () => {
    const { agent } = await signupAgent();
    const today = todayInTimeZone();
    const yesterday = addDays(today, -1);

    expect((await createReading(agent, { slot: 'fasting', value: 90 })).status).toBe(201);
    const breakfast = await createReading(agent, {
      slot: 'after_breakfast',
      value: 130,
    });
    expect(breakfast.status).toBe(201);

    // Keeping its own slot is not a duplicate.
    const sameSlot = await agent
      .put(`/api/readings/${breakfast.body.id}`)
      .send({ date: today, slot: 'after_breakfast', value: 135 });
    expect(sameSlot.status).toBe(200);
    expect(sameSlot.body.value).toBe(135);

    // Moving into another used slot on the same day is a duplicate.
    const duplicateSlot = await agent
      .put(`/api/readings/${breakfast.body.id}`)
      .send({ date: today, slot: 'fasting', value: 135 });
    expect(duplicateSlot.status).toBe(409);
    expect(duplicateSlot.body.errors.slot).toBe(
      'A reading for this slot already exists on this date',
    );

    // Editing a reading onto a day that already has 4 other readings hits the max.
    for (const [slot, value] of [
      ['fasting', 85],
      ['after_breakfast', 120],
      ['after_lunch', 140],
      ['after_dinner', 150],
    ]) {
      expect((await createReading(agent, { date: yesterday, slot, value })).status).toBe(201);
    }
    const fullDayEdit = await agent
      .put(`/api/readings/${breakfast.body.id}`)
      .send({ date: yesterday, slot: 'fasting', value: 100 });
    expect(fullDayEdit.status).toBe(409);
    expect(fullDayEdit.body.errors.date).toBe('Maximum 4 readings per day reached');
  });

  it('returns 404 for non-numeric, out-of-range or missing ids', async () => {
    const { agent } = await signupAgent();
    const body = { date: todayInTimeZone(), slot: 'fasting', value: 100 };

    for (const id of ['abc', '0', '-1', '1.5', '999999999999999999999']) {
      expect((await agent.put(`/api/readings/${id}`).send(body)).status).toBe(404);
      expect((await agent.delete(`/api/readings/${id}`)).status).toBe(404);
    }
    expect((await agent.put('/api/readings/999999999').send(body)).status).toBe(404);
    expect((await agent.delete('/api/readings/999999999')).status).toBe(404);
  });

  it('isolates readings between users', async () => {
    const { agent: agentA } = await signupAgent();
    const { agent: agentB } = await signupAgent();
    const today = todayInTimeZone();

    const created = await createReading(agentA, { slot: 'fasting', value: 94 });
    expect(created.status).toBe(201);
    const reading = created.body;

    expect((await agentB.get('/api/readings')).body).toEqual([]);
    expect((await agentB.get(`/api/readings?date=${today}`)).body).toEqual([]);

    const attackPut = await agentB.put(`/api/readings/${reading.id}`).send({
      date: today,
      slot: 'fasting',
      value: 222,
    });
    expect(attackPut.status).toBe(404);
    expect(attackPut.body).toEqual({ errors: { reading: 'Reading not found' } });

    const attackDelete = await agentB.delete(`/api/readings/${reading.id}`);
    expect(attackDelete.status).toBe(404);

    const unchanged = await agentA.get(`/api/readings?date=${today}`);
    expect(unchanged.body).toHaveLength(1);
    expect(unchanged.body[0]).toMatchObject({
      id: reading.id,
      date: today,
      slot: 'fasting',
      value: 94,
    });

    const bCreate = await createReading(agentB, { slot: 'fasting', value: 111 });
    expect(bCreate.status).toBe(201);
    expect(bCreate.body.id).not.toBe(reading.id);

    const aList = await agentA.get('/api/readings');
    expect(aList.body.map((item) => item.id)).toEqual([reading.id]);
    const bList = await agentB.get('/api/readings');
    expect(bList.body.map((item) => item.id)).toEqual([bCreate.body.id]);
  });
});

describe('reports', () => {
  it('returns daily, month-to-date and previous-month stats without leaking other users', async () => {
    const { agent: agentA } = await signupAgent();
    const { agent: agentB } = await signupAgent();
    const today = todayInTimeZone();
    const previous = previousMonthRange(today);
    const previousDay = `${previous.from.slice(0, 8)}15`;

    for (const [date, slot, value] of [
      [today, 'fasting', 94],
      [today, 'after_breakfast', 119],
      [today, 'after_dinner', 182],
      [previousDay, 'fasting', 100],
      [previousDay, 'after_lunch', 160],
    ]) {
      const response = await createReading(agentA, { date, slot, value });
      expect(response.status).toBe(201);
    }

    const bToday = await createReading(agentB, {
      date: today,
      slot: 'after_lunch',
      value: 500,
    });
    expect(bToday.status).toBe(201);

    const daily = await agentA.get('/api/reports?range=daily');
    expect(daily.status).toBe(200);
    expect(daily.body).toMatchObject({
      from: today,
      to: today,
      count: 3,
      highest: 182,
      lowest: 94,
      average: 131.7,
    });
    expect(daily.body.readings.map((reading) => reading.value)).toEqual([94, 119, 182]);

    const chosenDaily = await agentA.get(
      `/api/reports?range=daily&date=${previousDay}`,
    );
    expect(chosenDaily.status).toBe(200);
    expect(chosenDaily.body).toMatchObject({
      from: previousDay,
      to: previousDay,
      count: 2,
      highest: 160,
      lowest: 100,
      average: 130,
    });

    const mtd = await agentA.get('/api/reports?range=month_to_date');
    expect(mtd.status).toBe(200);
    expect(mtd.body).toMatchObject({
      from: `${today.slice(0, 7)}-01`,
      to: today,
      count: 3,
      highest: 182,
      lowest: 94,
      average: 131.7,
    });

    const previousMonth = await agentA.get(
      '/api/reports?range=previous_month',
    );
    expect(previousMonth.status).toBe(200);
    expect(previousMonth.body).toMatchObject({
      from: previous.from,
      to: previous.to,
      count: 2,
      highest: 160,
      lowest: 100,
      average: 130,
    });
    expect(previousMonth.body.readings.every((r) => !r.date.startsWith(today.slice(0, 7)))).toBe(true);

    const bDaily = await agentB.get('/api/reports?range=daily');
    expect(bDaily.body).toMatchObject({
      count: 1,
      highest: 500,
      lowest: 500,
      average: 500,
    });
  });

  it('returns an empty report with null aggregates', async () => {
    const { agent } = await signupAgent();

    const response = await agent.get('/api/reports?range=daily&date=2020-01-01');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      from: '2020-01-01',
      to: '2020-01-01',
      count: 0,
      highest: null,
      lowest: null,
      average: null,
      readings: [],
    });
  });

  it('rejects invalid ranges and dates and requires login', async () => {
    expect((await request(app).get('/api/reports?range=daily')).status).toBe(401);

    const { agent } = await signupAgent();
    expect((await agent.get('/api/reports?range=weekly')).status).toBe(400);
    expect((await agent.get('/api/reports?range=daily&date=2026-02-30')).status).toBe(400);
    expect((await agent.get('/api/reports?range=daily&date=2999-01-01')).status).toBe(400);
  });
});

describe('date helpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('calculates previous month boundaries including January and leap years', () => {
    expect(previousMonthRange('2026-01-15')).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(previousMonthRange('2024-03-31')).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    });
    expect(previousMonthRange('2025-03-01')).toEqual({
      from: '2025-02-01',
      to: '2025-02-28',
    });
  });

  it('calculates month-to-date and date arithmetic', () => {
    expect(monthToDateRange('2026-12-24')).toEqual({
      from: '2026-12-01',
      to: '2026-12-24',
    });
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-28', 2)).toBe('2024-03-01');
  });

  it('gets today from the configured timezone, not UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T20:00:00.000Z'));
    expect(todayInTimeZone('Asia/Kolkata')).toBe('2026-01-16');
    expect(todayInTimeZone('UTC')).toBe('2026-01-15');
  });
});
