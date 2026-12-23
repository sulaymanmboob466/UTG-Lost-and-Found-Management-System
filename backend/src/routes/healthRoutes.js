import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * GET /api/health
 * Basic API and database health-check endpoint.
 */
router.get('/', (_req, res) => {
  const dbState = DB_STATES[mongoose.connection.readyState] || 'unknown';

  res.status(200).json({
    status: 'ok',
    service: 'utg-lost-and-found-api',
    database: dbState,
    timestamp: new Date().toISOString(),
  });
});

export default router;
