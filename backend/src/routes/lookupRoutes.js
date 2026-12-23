import { Router } from 'express';
import { getCampuses, getFaculties } from '../controllers/lookupController.js';

const router = Router();

router.get('/campuses', getCampuses);
router.get('/faculties', getFaculties);

export default router;
