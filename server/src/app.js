import express from 'express';
import cookieParser from 'cookie-parser';
import authRouter from './routes/auth.js';
import readingsRouter from './routes/readings.js';
import reportsRouter from './routes/reports.js';

const app = express();

app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRouter);
app.use('/api/readings', readingsRouter);
app.use('/api/reports', reportsRouter);

app.use((req, res) => {
  res.status(404).json({ errors: { route: 'Route not found' } });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ errors: { body: 'Invalid JSON body' } });
  }

  console.error(err);
  return res.status(500).json({ errors: { server: 'Something went wrong' } });
});

export default app;
