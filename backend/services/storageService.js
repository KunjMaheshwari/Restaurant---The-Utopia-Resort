import crypto from 'crypto';
import { getSupabaseServiceClient } from '../config/supabase.js';
import { serviceUnavailable } from '../utils/AppError.js';

export const MEDIA_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'utopia-media';

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Uploads a validated image buffer to Supabase Storage bucket `utopia-media`.
 * Intended to be called ONLY from admin-protected backend routes.
 */
export const uploadMediaFile = async ({ buffer, mimetype, folder = 'menu' }) => {
  const client = getSupabaseServiceClient();
  if (!client) {
    throw serviceUnavailable('Supabase Storage is not configured on this server.');
  }

  const ext = MIME_TO_EXT[mimetype] || '.jpg';
  const safeFolder = String(folder || 'menu').replace(/[^a-z0-9/_-]/gi, '');
  const storagePath = `${safeFolder}/${Date.now()}-${crypto.randomUUID()}${ext}`;

  const { error } = await client.storage.from(MEDIA_BUCKET).upload(storagePath, buffer, {
    contentType: mimetype,
    upsert: false,
  });

  if (error) {
    const err = new Error(`Storage upload failed: ${error.message}`);
    err.statusCode = 502;
    throw err;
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

  const client = getSupabaseServiceClient();
  if (!client) return { deleted: false, reason: 'storage_unconfigured' };

  await client.storage.from(MEDIA_BUCKET).remove([storagePath]).catch(() => {});
  return { deleted: true, path: storagePath };
};
