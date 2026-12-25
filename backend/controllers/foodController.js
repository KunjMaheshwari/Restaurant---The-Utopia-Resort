import { getPrisma } from '../config/prisma.js';
import { isValidUuid } from '../utils/id.js';
import { mapFoodItem } from '../utils/prismaMappers.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { isSafeImageUrl } from '../utils/validators.js';
import { deleteMediaByUrl, uploadMediaFile } from '../services/storageService.js';

const slugify = (str) =>
  String(str || 'general')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';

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

const ensureCategory = async (prisma, categoryName) => {
  const cleanName = String(categoryName || '').trim().slice(0, 80);
  const slug = slugify(cleanName);
  return prisma.foodCategory.upsert({
    where: { slug },
    create: { slug, name: cleanName },
    update: {},
  });
};

// List distinct menu categories with item counts
const listCategories = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const onlyAvailable = req.query.includeUnavailable === 'false';
    const categories = await prisma.foodCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        items: {
          where: onlyAvailable ? { available: true } : {},
          select: { price: true, available: true },
        },
      },
    });

    const data = categories
      .filter((c) => !onlyAvailable || c.items.length > 0)
      .map((c) => {
        const prices = c.items.map((i) => Number(i.price));
        return {
          name: c.name,
          slug: c.slug,
          count: c.items.length,
          availableCount: c.items.filter((i) => i.available).length,
          minPrice: prices.length ? Math.min(...prices) : 0,
          maxPrice: prices.length ? Math.max(...prices) : 0,
        };
      });

    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

// List food items with search, filtering, sorting & pagination
const listFood = async (req, res, next) => {
  try {
    const prisma = getPrisma();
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

    const where = {};
    if (category && category !== 'All') {
      where.category = { name: { equals: String(category).trim(), mode: 'insensitive' } };
    }
    if (includeUnavailable === 'false' || available === 'true') {
      where.available = true;
    } else if (available === 'false') {
      where.available = false;
    }
    if (featured === 'true') {
      where.featured = true;
    }
    if (vegetarian === 'true') {
      where.isVegetarian = true;
    } else if (vegetarian === 'false') {
      where.isVegetarian = false;
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined && Number.isFinite(Number(minPrice))) {
        where.price.gte = Number(minPrice);
      }
      if (maxPrice !== undefined && Number.isFinite(Number(maxPrice))) {
        where.price.lte = Number(maxPrice);
      }
      if (Object.keys(where.price).length === 0) delete where.price;
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { category: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const sortMap = {
      price_asc: [{ price: 'asc' }, { name: 'asc' }],
      price_desc: [{ price: 'desc' }, { name: 'asc' }],
      newest: [{ createdAt: 'desc' }],
      featured: [{ featured: 'desc' }, { createdAt: 'desc' }],
    };
    const orderBy = sortMap[sort] || [{ featured: 'desc' }, { createdAt: 'desc' }];

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 100, maxLimit: 200 });
    const [foods, total] = await Promise.all([
      prisma.foodItem.findMany({
        where,
        include: { category: { select: { name: true } } },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.foodItem.count({ where }),
    ]);

    return res.json({
      success: true,
      data: foods.map(mapFoodItem),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Get single menu item by ID
const getFoodById = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID.' });
    }
    const prisma = getPrisma();
    const item = await prisma.foodItem.findUnique({
      where: { id: req.params.id },
      include: { category: { select: { name: true } } },
    });
    if (!item) return res.status(404).json({ success: false, message: 'Menu item not found.' });
    return res.json({ success: true, data: mapFoodItem(item) });
  } catch (error) {
    return next(error);
  }
};

// Add food (Admin only; uploads image buffer to Supabase Storage)
const addFood = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const categoryName = String(req.body.category || '').trim();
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
    if (name.length < 2 || !description || !categoryName || !Number.isFinite(price) || price <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid name, description, category, and positive price are required.',
      });
    }

    let imageUrl = '';
    if (req.file?.buffer) {
      const uploaded = await uploadMediaFile({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        folder: 'menu',
      });
      imageUrl = uploaded.publicUrl;
    } else {
      imageUrl = String(req.body.imageUrl).trim();
      if (!isSafeImageUrl(imageUrl)) {
        return res.status(400).json({ success: false, message: 'Invalid image URL format.' });
      }
    }

    const category = await ensureCategory(prisma, categoryName);
    const created = await prisma.foodItem.create({
      data: {
        name: name.slice(0, 120),
        description: description.slice(0, 600),
        price: price.toFixed(2),
        categoryId: category.id,
        imageUrl,
        isVegetarian,
        dietaryTags,
        available,
        featured,
      },
      include: { category: { select: { name: true } } },
    });

    return res.status(201).json({ success: true, message: 'Food Added', data: mapFoodItem(created) });
  } catch (error) {
    return next(error);
  }
};

// Edit food (Admin only)
const updateFood = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid food ID.' });
    }
    const prisma = getPrisma();
    const existing = await prisma.foodItem.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Food item not found.' });
    }

    const data = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (name.length < 2) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      }
      data.name = name.slice(0, 120);
    }
    if (req.body.description !== undefined) {
      data.description = String(req.body.description).trim().slice(0, 600);
    }
    if (req.body.category !== undefined) {
      const cat = await ensureCategory(prisma, req.body.category);
      data.categoryId = cat.id;
    }
    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ success: false, message: 'Price must be a positive number.' });
      }
      data.price = price.toFixed(2);
    }
    if (req.body.available !== undefined) {
      data.available = req.body.available !== 'false' && req.body.available !== false;
    }
    if (req.body.featured !== undefined) {
      data.featured = req.body.featured === 'true' || req.body.featured === true;
    }
    if (req.body.isVegetarian !== undefined) {
      data.isVegetarian = req.body.isVegetarian !== 'false' && req.body.isVegetarian !== false;
    }
    if (req.body.dietaryTags !== undefined) {
      data.dietaryTags = parseDietaryTags(req.body.dietaryTags) || [];
    }
    if (req.file?.buffer) {
      const uploaded = await uploadMediaFile({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        folder: 'menu',
      });
      await deleteMediaByUrl(existing.imageUrl);
      data.imageUrl = uploaded.publicUrl;
    } else if (req.body.imageUrl !== undefined) {
      const img = String(req.body.imageUrl).trim();
      if (!isSafeImageUrl(img)) {
        return res.status(400).json({ success: false, message: 'Invalid image URL format.' });
      }
      data.imageUrl = img;
    }

    const updated = await prisma.foodItem.update({
      where: { id },
      data,
      include: { category: { select: { name: true } } },
    });
    return res.json({ success: true, message: 'Food Updated', data: mapFoodItem(updated) });
  } catch (error) {
    return next(error);
  }
};

// Delete food (Admin only)
const removeFood = async (req, res, next) => {
  try {
    const id = req.body.id || req.params.id;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid food ID.' });
    }
    const prisma = getPrisma();
    const existing = await prisma.foodItem.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Food not found.' });
    }
    await deleteMediaByUrl(existing.imageUrl);
    await prisma.foodItem.delete({ where: { id } });
    return res.json({ success: true, message: 'Food Removed' });
  } catch (error) {
    return next(error);
  }
};

export { listCategories, listFood, getFoodById, addFood, updateFood, removeFood };
