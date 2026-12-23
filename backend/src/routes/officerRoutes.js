import { Router } from 'express';
import { getOfficerSummary } from '../controllers/summaryController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('faculty_officer', 'admin'));

router.get('/summary', getOfficerSummary);

export default router;
