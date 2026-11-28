import express from 'express';
import {
  addFood,
  getFoodById,
  listCategories,
  listFood,
  removeFood,
  updateFood,
} from '../controllers/foodController.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { upload } from '../middleware/upload.js';

const foodRouter = express.Router();

// Backwards-compatible /api/food/* AND RESTful /api/menu/* endpoints
foodRouter.get('/', listFood);
foodRouter.get('/list', listFood);
foodRouter.get('/categories', listCategories);
foodRouter.get('/:id', getFoodById);

foodRouter.post('/', authMiddleware, adminAuth, upload.single('image'), addFood);
foodRouter.post('/add', authMiddleware, adminAuth, upload.single('image'), addFood);
foodRouter.put('/:id', authMiddleware, adminAuth, upload.single('image'), updateFood);
foodRouter.post('/remove', authMiddleware, adminAuth, removeFood);
foodRouter.delete('/:id', authMiddleware, adminAuth, removeFood);

export default foodRouter;
