import express from 'express';
import { addFood, listFood, removeFood, updateFood } from '../controllers/foodController.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { upload } from '../middleware/upload.js';

const foodRouter = express.Router();

foodRouter.get('/list', listFood);
foodRouter.post('/add', authMiddleware, adminAuth, upload.single('image'), addFood);
foodRouter.put('/:id', authMiddleware, adminAuth, upload.single('image'), updateFood);
foodRouter.post('/remove', authMiddleware, adminAuth, removeFood);

export default foodRouter;
