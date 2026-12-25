import express from 'express';
import { getPrisma } from '../config/prisma.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { upload, verifyUploadedImage } from '../middleware/upload.js';
import { isValidUuid } from '../utils/id.js';
import { mapGalleryItem } from '../utils/prismaMappers.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { isSafeImageUrl } from '../utils/validators.js';
import { deleteMediaByUrl, uploadMediaFile } from '../services/storageService.js';

const galleryRouter = express.Router();

galleryRouter.get('/', async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const where = { published: true };
    if (req.query.category && req.query.category !== 'All') {
      where.category = String(req.query.category).trim();
    }
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 100, maxLimit: 200 });
    const [items, total] = await Promise.all([
      prisma.galleryItem.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.galleryItem.count({ where }),
    ]);
    return res.json({
      success: true,
      data: items.map(mapGalleryItem),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
});

galleryRouter.post(
  '/',
  authMiddleware,
  adminAuth,
  upload.single('image'),
  verifyUploadedImage,
  async (req, res, next) => {
    try {
      const prisma = getPrisma();
      const { title, category, description = '', sortOrder = 0 } = req.body;
      let imageUrl = req.body.imageUrl ? String(req.body.imageUrl).trim() : '';

      if (!title || !category || (!req.file?.buffer && !imageUrl)) {
        return res.status(400).json({
          success: false,
          message: 'title, category, and image (or imageUrl) are required.',
        });
      }

      if (req.file?.buffer) {
        const uploaded = await uploadMediaFile({
          buffer: req.file.buffer,
          mimetype: req.file.mimetype,
          folder: 'gallery',
        });
        imageUrl = uploaded.publicUrl;
      } else if (!isSafeImageUrl(imageUrl)) {
        return res.status(400).json({ success: false, message: 'Invalid imageUrl format.' });
      }

      const item = await prisma.galleryItem.create({
        data: {
          title: String(title).trim().slice(0, 120),
          category: String(category).trim().slice(0, 40),
          imageUrl,
          description: String(description || '').trim().slice(0, 400),
          sortOrder: Number.isFinite(Number(sortOrder)) ? Math.round(Number(sortOrder)) : 0,
        },
      });
      return res.status(201).json({ success: true, data: mapGalleryItem(item) });
    } catch (error) {
      return next(error);
    }
  }
);

galleryRouter.delete('/:id', authMiddleware, adminAuth, async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid gallery ID.' });
    }
    const prisma = getPrisma();
    const existing = await prisma.galleryItem.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Gallery item not found.' });
    }
    await deleteMediaByUrl(existing.imageUrl);
    await prisma.galleryItem.delete({ where: { id: req.params.id } });
    return res.json({ success: true, message: 'Gallery item removed.' });
  } catch (error) {
    return next(error);
  }
});

export default galleryRouter;
