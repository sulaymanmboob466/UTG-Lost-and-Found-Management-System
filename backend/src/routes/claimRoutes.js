import { Router } from 'express';
import {
  getMyClaims,
  listClaims,
  reviewClaim,
  submitClaim,
} from '../controllers/claimController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);

router.post('/', authorizeRoles('student'), submitClaim);
router.get('/my', authorizeRoles('student'), getMyClaims);
router.get('/', authorizeRoles('faculty_officer', 'admin'), listClaims);
router.patch('/:id/review', authorizeRoles('faculty_officer', 'admin'), reviewClaim);

export default router;
