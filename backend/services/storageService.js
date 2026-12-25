import crypto from 'crypto';
import { getSupabaseServiceClient } from '../config/supabase.js';
import { AppError, badRequest, serviceUnavailable } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export const MEDIA_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'utopia-media';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const ALLOWED_IMAGE_MIMES = Object.keys(MIME_TO_EXT);

let storageClientOverride = null;

/**
 * Allows automated tests to inject a mock Supabase client without touching live storage.
 */
export const setStorageClientOverride = (client) => {
  storageClientOverride = client || null;
};

const resolveStorageClient = () => storageClientOverride || getSupabaseServiceClient();

const isBucketNotFoundError = (error) => {
  const msg = String(error?.message || '').toLowerCase();
  const status = Number(error?.statusCode || error?.status || 0);
  return status === 404 || msg.includes('bucket not found') || msg.includes('not found');
};

/**
 * Uploads a validated image buffer to Supabase Storage bucket `utopia-media`.
 * Enforces MIME type and max file size as defense-in-depth alongside upload middleware.
 * Intended to be called ONLY from admin-protected backend routes.
 */
export const uploadMediaFile = async ({ buffer, mimetype, folder = 'menu' }) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw badRequest('Image file buffer is empty or invalid.');
  }
  if (!MIME_TO_EXT[mimetype]) {
    throw badRequest('Only JPEG, PNG, and WebP images are allowed.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw badRequest('Image file is too large. Maximum size is 5MB.');
  }

  const client = resolveStorageClient();
  if (!client) {
    throw serviceUnavailable('Supabase Storage is not configured on this server.');
  }

  const ext = MIME_TO_EXT[mimetype];
  const safeFolder = String(folder || 'menu').replace(/[^a-z0-9/_-]/gi, '') || 'menu';
  const storagePath = `${safeFolder}/${Date.now()}-${crypto.randomUUID()}${ext}`;

  const { error } = await client.storage.from(MEDIA_BUCKET).upload(storagePath, buffer, {
    contentType: mimetype,
    upsert: false,
  });

  if (error) {
    if (isBucketNotFoundError(error)) {
      throw new AppError(
        `Storage bucket "${MEDIA_BUCKET}" was not found. Please verify bucket configuration in Supabase.`,
        404,
        'BUCKET_NOT_FOUND'
      );
    }
    logger.error('Supabase Storage upload failed', { bucket: MEDIA_BUCKET, error: error.message });
    throw new AppError('Failed to upload image to storage.', 502, 'STORAGE_UPLOAD_FAILED');
  }

  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);
  return {
    path: storagePath,
    publicUrl: data.publicUrl,
  };
};

/**
 * Removes a previously uploaded file from Supabase Storage if the URL belongs to our bucket.
 */
export const deleteMediaByUrl = async (imageUrl) => {
  const str = String(imageUrl || '');
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const idx = str.indexOf(marker);
  if (idx === -1) return { deleted: false, reason: 'external_or_static_asset' };

  const storagePath = decodeURIComponent(str.slice(idx + marker.length).split('?')[0]);
  if (!storagePath) return { deleted: false, reason: 'empty_path' };

  const client = resolveStorageClient();
  if (!client) return { deleted: false, reason: 'storage_unconfigured' };

  const { error } = await client.storage.from(MEDIA_BUCKET).remove([storagePath]);
  if (error) {
    if (isBucketNotFoundError(error)) {
      logger.warn('Supabase Storage bucket missing during delete', { bucket: MEDIA_BUCKET });
      return { deleted: false, reason: 'bucket_not_found' };
    }
    logger.warn('Supabase Storage delete failed', { bucket: MEDIA_BUCKET, error: error.message });
    return { deleted: false, reason: 'delete_failed' };
  }

  return { deleted: true, path: storagePath };
};
