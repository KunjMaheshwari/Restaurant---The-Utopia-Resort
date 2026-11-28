import fs from 'fs';
import path from 'path';
import foodModel from '../models/foodModel.js';
import { UPLOAD_DIR } from '../middleware/upload.js';
import { isValidObjectId } from '../middleware/errorHandler.js';

const safeUnlinkImage = (imageName) => {
  if (!imageName || imageName.startsWith('http://') || imageName.startsWith('https://')) {
    return;
  }
  const safeBase = path.basename(imageName);
  const fullPath = path.join(UPLOAD_DIR, safeBase);
  fs.unlink(fullPath, () => {});
};

// List food items with optional filtering & pagination
const listFood = async (req, res, next) => {
  try {
    const { category, search, includeUnavailable } = req.query;
    const filter = {};
    if (category && category !== 'All') {
      filter.category = String(category).trim();
    }
    if (includeUnavailable === 'false') {
      filter.available = { $ne: false };
    }
    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
      ];
    }

    const foods = await foodModel.find(filter).sort({ featured: -1, createdAt: -1 });
    return res.json({ success: true, data: foods });
  } catch (error) {
    return next(error);
  }
};

// Add food (Admin only)
const addFood = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const category = String(req.body.category || '').trim();
    const price = Number(req.body.price);
    const available = req.body.available === undefined ? true : req.body.available !== 'false' && req.body.available !== false;
    const featured = req.body.featured === 'true' || req.body.featured === true;

    if (!req.file && !req.body.imageUrl) {
      return res.status(400).json({ success: false, message: 'Dish image is required.' });
    }
    if (name.length < 2 || !description || !category || !Number.isFinite(price) || price <= 0) {
      if (req.file) safeUnlinkImage(req.file.filename);
      return res.status(400).json({
        success: false,
        message: 'Valid name, description, category, and positive price are required.',
      });
    }

    const imageValue = req.file ? req.file.filename : String(req.body.imageUrl).trim();

    const food = new foodModel({
      name,
      description,
      price,
      category,
      image: imageValue,
      available,
      featured,
    });

    await food.save();
    return res.status(201).json({ success: true, message: 'Food Added', data: food });
  } catch (error) {
    if (req.file) safeUnlinkImage(req.file.filename);
    return next(error);
  }
};

// Edit food (Admin only)
const updateFood = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      if (req.file) safeUnlinkImage(req.file.filename);
      return res.status(400).json({ success: false, message: 'Invalid food ID.' });
    }

    const existing = await foodModel.findById(id);
    if (!existing) {
      if (req.file) safeUnlinkImage(req.file.filename);
      return res.status(404).json({ success: false, message: 'Food item not found.' });
    }

    const updates = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (name.length < 2) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      }
      updates.name = name;
    }
    if (req.body.description !== undefined) {
      updates.description = String(req.body.description).trim();
    }
    if (req.body.category !== undefined) {
      updates.category = String(req.body.category).trim();
    }
    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ success: false, message: 'Price must be a positive number.' });
      }
      updates.price = price;
    }
    if (req.body.available !== undefined) {
      updates.available = req.body.available !== 'false' && req.body.available !== false;
    }
    if (req.body.featured !== undefined) {
      updates.featured = req.body.featured === 'true' || req.body.featured === true;
    }
    if (req.file) {
      safeUnlinkImage(existing.image);
      updates.image = req.file.filename;
    }

    const updated = await foodModel.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
    return res.json({ success: true, message: 'Food Updated', data: updated });
  } catch (error) {
    if (req.file) safeUnlinkImage(req.file.filename);
    return next(error);
  }
};

// Delete food (Admin only)
const removeFood = async (req, res, next) => {
  try {
    const id = req.body.id || req.params.id;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid food ID.' });
    }

    const food = await foodModel.findById(id);
    if (!food) {
      return res.status(404).json({ success: false, message: 'Food not found.' });
    }

    safeUnlinkImage(food.image);
    await foodModel.findByIdAndDelete(id);
    return res.json({ success: true, message: 'Food Removed' });
  } catch (error) {
    return next(error);
  }
};

export { listFood, addFood, updateFood, removeFood };
