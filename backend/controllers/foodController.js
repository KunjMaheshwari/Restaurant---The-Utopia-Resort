import fs from 'fs';
import path from 'path';
import foodModel from '../models/foodModel.js';
import { UPLOAD_DIR } from '../middleware/upload.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex, isSafeImageUrl } from '../utils/validators.js';

const safeUnlinkImage = (imageName) => {
  if (!imageName || imageName.startsWith('http://') || imageName.startsWith('https://') || imageName.startsWith('/')) {
    return;
  }
  const safeBase = path.basename(imageName);
  const fullPath = path.join(UPLOAD_DIR, safeBase);
  fs.unlink(fullPath, () => {});
};

const parseDietaryTags = (raw) => {
  if (!raw) return undefined;
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t).trim()).filter(Boolean).slice(0, 10);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);
  }
  return undefined;
};

// List distinct menu categories with item counts
const listCategories = async (req, res, next) => {
  try {
    const match = req.query.includeUnavailable === 'false' ? { available: { $ne: false } } : {};
    const categories = await foodModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          availableCount: { $sum: { $cond: [{ $ne: ['$available', false] }, 1, 0] } },
          minPrice: { $min: '$price' },
          maxPrice: { $max: '$price' },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          name: '$_id',
          count: 1,
          availableCount: 1,
          minPrice: 1,
          maxPrice: 1,
        },
      },
    ]);

    return res.json({ success: true, data: categories });
  } catch (error) {
    return next(error);
  }
};

// List food items with search, filtering, sorting & pagination
const listFood = async (req, res, next) => {
  try {
    const {
      category,
      search,
      includeUnavailable,
      available,
      featured,
      vegetarian,
      minPrice,
      maxPrice,
      sort,
    } = req.query;

    const filter = {};
    if (category && category !== 'All') {
      filter.category = String(category).trim();
    }
    if (includeUnavailable === 'false' || available === 'true') {
      filter.available = { $ne: false };
    } else if (available === 'false') {
      filter.available = false;
    }
    if (featured === 'true') {
      filter.featured = true;
    }
    if (vegetarian === 'true') {
      filter.isVegetarian = { $ne: false };
    } else if (vegetarian === 'false') {
      filter.isVegetarian = false;
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined && Number.isFinite(Number(minPrice))) {
        filter.price.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && Number.isFinite(Number(maxPrice))) {
        filter.price.$lte = Number(maxPrice);
      }
      if (Object.keys(filter.price).length === 0) delete filter.price;
    }
    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
      ];
    }

    const sortMap = {
      price_asc: { price: 1, name: 1 },
      price_desc: { price: -1, name: 1 },
      newest: { createdAt: -1 },
      featured: { featured: -1, createdAt: -1 },
    };
    const sortSpec = sortMap[sort] || { featured: -1, createdAt: -1 };

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 100, maxLimit: 200 });

    const [foods, total] = await Promise.all([
      foodModel.find(filter).sort(sortSpec).skip(skip).limit(limit),
      foodModel.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: foods,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Get single menu item by ID
const getFoodById = async (req, res, next) => {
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
};

// Add food (Admin only)
const addFood = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const category = String(req.body.category || '').trim();
    const price = Number(req.body.price);
    const available =
      req.body.available === undefined
        ? true
        : req.body.available !== 'false' && req.body.available !== false;
    const featured = req.body.featured === 'true' || req.body.featured === true;
    const isVegetarian =
      req.body.isVegetarian === undefined
        ? true
        : req.body.isVegetarian !== 'false' && req.body.isVegetarian !== false;
    const dietaryTags = parseDietaryTags(req.body.dietaryTags) || (isVegetarian ? ['Pure Veg'] : []);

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
    if (!isSafeImageUrl(imageValue)) {
      if (req.file) safeUnlinkImage(req.file.filename);
      return res.status(400).json({ success: false, message: 'Invalid image URL format.' });
    }

    const food = new foodModel({
      name,
      description,
      price,
      category,
      image: imageValue,
      isVegetarian,
      dietaryTags,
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
        if (req.file) safeUnlinkImage(req.file.filename);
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
        if (req.file) safeUnlinkImage(req.file.filename);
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
    if (req.body.isVegetarian !== undefined) {
      updates.isVegetarian = req.body.isVegetarian !== 'false' && req.body.isVegetarian !== false;
    }
    if (req.body.dietaryTags !== undefined) {
      updates.dietaryTags = parseDietaryTags(req.body.dietaryTags) || [];
    }
    if (req.file) {
      safeUnlinkImage(existing.image);
      updates.image = req.file.filename;
    } else if (req.body.imageUrl !== undefined) {
      const img = String(req.body.imageUrl).trim();
      if (!isSafeImageUrl(img)) {
        return res.status(400).json({ success: false, message: 'Invalid image URL format.' });
      }
      updates.image = img;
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

export { listCategories, listFood, getFoodById, addFood, updateFood, removeFood };
