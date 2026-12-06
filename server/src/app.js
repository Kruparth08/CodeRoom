import express from 'express';
import cors from 'cors';
import authRouter from './routes/auth.js';
import executeRouter from './routes/execute.js';
import roomsRouter from './routes/rooms.js';
import { isMongoConnected } from './config/db.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      database: isMongoConnected() ? 'mongodb' : 'in-memory',
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/execute', executeRouter);
  app.use('/api/rooms', roomsRouter);

  return app;
}
