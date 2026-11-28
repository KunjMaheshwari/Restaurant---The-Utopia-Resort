import express from 'express';
import galleryModel from '../models/galleryModel.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { isValidObjectId } from '../middleware/errorHandler.js';

const galleryRouter = express.Router();

galleryRouter.get('/', async (req, res, next) => {
  try {
    const filter = { published: true };
    if (req.query.category && req.query.category !== 'All') {
      filter.category = String(req.query.category).trim();
    }
    const items = await galleryModel.find(filter).sort({ sortOrder: 1, createdAt: -1 });
    return res.json({ success: true, data: items });
  } catch (error) {
    return next(error);
  }
});

galleryRouter.post('/', authMiddleware, adminAuth, async (req, res, next) => {
  try {
    const { title, category, imageUrl, description = '', sortOrder = 0 } = req.body;
    if (!title || !category || !imageUrl) {
      return res.status(400).json({ success: false, message: 'title, category, and imageUrl are required.' });
    }
    const item = await galleryModel.create({ title, category, imageUrl, description, sortOrder });
    return res.status(201).json({ success: true, data: item });
  } catch (error) {
    return next(error);
  }
});

galleryRouter.delete('/:id', authMiddleware, adminAuth, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid gallery ID.' });
    }
    await galleryModel.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Gallery item removed.' });
  } catch (error) {
    return next(error);
  }
});

export default galleryRouter;
