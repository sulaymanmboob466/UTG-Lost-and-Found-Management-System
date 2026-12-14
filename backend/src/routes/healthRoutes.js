import { Router } from 'express';

const router = Router();

/**
 * GET /api/health
 * Basic API health-check endpoint.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'utg-lost-and-found-api',
    timestamp: new Date().toISOString(),
  });
});

export default router;
