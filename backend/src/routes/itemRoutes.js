import { Router } from 'express';
import { getItemClaims } from '../controllers/claimController.js';
import {
  closeItem,
  markAwaitingHandover,
  receiveFoundItem,
  releaseItemToOwner,
} from '../controllers/handoverController.js';
import {
  createItem,
  deleteItem,
  getItemById,
  getMyItems,
  listItems,
  updateItem,
} from '../controllers/itemController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';
import { uploadItemImages } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(protect);

router.get('/my', getMyItems);
router.post('/', uploadItemImages, createItem);
router.get('/', listItems);
router.get('/:id/claims', authorizeRoles('faculty_officer', 'admin'), getItemClaims);
router.patch('/:id/await-handover', markAwaitingHandover);
router.patch('/:id/receive', authorizeRoles('faculty_officer', 'admin'), receiveFoundItem);
router.patch('/:id/release', authorizeRoles('faculty_officer', 'admin'), releaseItemToOwner);
router.patch('/:id/close', closeItem);
router.get('/:id', getItemById);
router.patch('/:id', uploadItemImages, updateItem);
router.delete('/:id', deleteItem);

export default router;
