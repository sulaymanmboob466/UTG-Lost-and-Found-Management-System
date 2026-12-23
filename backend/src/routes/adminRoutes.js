import { Router } from 'express';
import {
  createFacultyOfficer,
  listFacultyOfficers,
  updateFacultyOfficer,
} from '../controllers/adminController.js';
import { getAdminSummary } from '../controllers/summaryController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('admin'));

router.get('/summary', getAdminSummary);
router.post('/officers', createFacultyOfficer);
router.get('/officers', listFacultyOfficers);
router.patch('/officers/:id', updateFacultyOfficer);

export default router;
