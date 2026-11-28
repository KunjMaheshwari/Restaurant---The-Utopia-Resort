import express from 'express';
import { addFood, listFood, removeFood, updateFood } from '../controllers/foodController.js';
import foodModel from '../models/foodModel.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { upload } from '../middleware/upload.js';
import { isValidObjectId } from '../middleware/errorHandler.js';

const foodRouter = express.Router();

// Backwards-compatible /api/food/* AND RESTful /api/menu/* endpoints
foodRouter.get('/', listFood);
foodRouter.get('/list', listFood);
foodRouter.get('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID.' });
    }
    const item = await foodModel.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Menu item not found.' });
    return res.json({ success: true, data: item });
  } catch (error) {
    return next(error);
  }
});

foodRouter.post('/', authMiddleware, adminAuth, upload.single('image'), addFood);
foodRouter.post('/add', authMiddleware, adminAuth, upload.single('image'), addFood);
foodRouter.put('/:id', authMiddleware, adminAuth, upload.single('image'), updateFood);
foodRouter.post('/remove', authMiddleware, adminAuth, removeFood);
foodRouter.delete('/:id', authMiddleware, adminAuth, removeFood);

export default foodRouter;
