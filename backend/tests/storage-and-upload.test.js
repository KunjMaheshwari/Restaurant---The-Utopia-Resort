import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setSupabaseAuthVerifierOverride } from '../middleware/supabaseAuth.js';
import { setPrismaOverride } from '../config/prisma.js';
import {
  deleteMediaByUrl,
  MAX_IMAGE_BYTES,
  MEDIA_BUCKET,
  setStorageClientOverride,
  uploadMediaFile,
} from '../services/storageService.js';

const app = createApp();

const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
);

const CUST_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '33333333-3333-4333-8333-333333333333';
const SAMPLE_UUID = '44444444-4444-4444-8444-444444444444';

beforeEach(() => {
  process.env.NODE_ENV = 'test';
  process.env.PROTOTYPE_MODE = 'true';
  setSupabaseAuthVerifierOverride(async (token) => {
    if (token === 'cust-token') {
      return { id: CUST_ID, email: 'cust@example.com', email_confirmed_at: new Date().toISOString() };
    }
    if (token === 'admin-token') {
      return { id: ADMIN_ID, email: 'admin@utopia.test', email_confirmed_at: new Date().toISOString() };
    }
    return null;
  });
  setPrismaOverride({
    userProfile: {
      findFirst: async ({ where }) => ({
        id: where?.OR?.[0]?.authUserId === ADMIN_ID ? ADMIN_ID : CUST_ID,
        authUserId: where?.OR?.[0]?.authUserId || CUST_ID,
        email: 'user@example.com',
        fullName: 'Test User',
        isActive: true,
      }),
      update: async ({ data }) => data,
    },
    adminUser: {
      findFirst: async ({ where }) =>
        where?.OR?.some((c) => c.authUserId === ADMIN_ID || c.email === 'admin@utopia.test')
          ? { id: ADMIN_ID, authUserId: ADMIN_ID, role: 'admin', isActive: true }
          : null,
    },
  });
});

afterEach(() => {
  setSupabaseAuthVerifierOverride(null);
  setPrismaOverride(null);
  setStorageClientOverride(null);
});

describe('Supabase Storage Upload Authorization & Validation', () => {
  it('blocks unauthenticated uploads and deletes on /api/menu and /api/gallery with 401', async () => {
    const mPost = await request(app)
      .post('/api/menu')
      .attach('image', VALID_PNG, { filename: 'dish.png', contentType: 'image/png' });
    expect(mPost.status).toBe(401);

    const mDel = await request(app).delete(`/api/menu/${SAMPLE_UUID}`);
    expect(mDel.status).toBe(401);

    const gPost = await request(app)
      .post('/api/gallery')
      .attach('image', VALID_PNG, { filename: 'pool.png', contentType: 'image/png' });
    expect(gPost.status).toBe(401);

    const gDel = await request(app).delete(`/api/gallery/${SAMPLE_UUID}`);
    expect(gDel.status).toBe(401);
  });

  it('blocks non-admin customer uploads and deletes with 403', async () => {
    const mPost = await request(app)
      .post('/api/menu')
      .set('Authorization', 'Bearer cust-token')
      .attach('image', VALID_PNG, { filename: 'dish.png', contentType: 'image/png' });
    expect(mPost.status).toBe(403);

    const gPost = await request(app)
      .post('/api/gallery')
      .set('Authorization', 'Bearer cust-token')
      .attach('image', VALID_PNG, { filename: 'pool.png', contentType: 'image/png' });
    expect(gPost.status).toBe(403);

    const mDel = await request(app)
      .delete(`/api/menu/${SAMPLE_UUID}`)
      .set('Authorization', 'Bearer cust-token');
    expect(mDel.status).toBe(403);

    const gDel = await request(app)
      .delete(`/api/gallery/${SAMPLE_UUID}`)
      .set('Authorization', 'Bearer cust-token');
    expect(gDel.status).toBe(403);
  });

  it('rejects disallowed MIME types, spoofed magic bytes, and oversized files on admin upload', async () => {
    const badMime = await request(app)
      .post('/api/menu')
      .set('Authorization', 'Bearer admin-token')
      .field('name', 'Test')
      .field('description', 'Desc')
      .field('category', 'Main')
      .field('price', '100')
      .attach('image', Buffer.from('not-an-image'), { filename: 'script.txt', contentType: 'text/plain' });
    expect(badMime.status).toBe(400);

    const spoofed = await request(app)
      .post('/api/menu')
      .set('Authorization', 'Bearer admin-token')
      .field('name', 'Test')
      .field('description', 'Desc')
      .field('category', 'Main')
      .field('price', '100')
      .attach('image', Buffer.from('fake png header bytes here'), { filename: 'fake.png', contentType: 'image/png' });
    expect(spoofed.status).toBe(400);

    const tooBig = await request(app)
      .post('/api/gallery')
      .set('Authorization', 'Bearer admin-token')
      .field('title', 'Huge')
      .field('category', 'Pool')
      .attach('image', Buffer.alloc(MAX_IMAGE_BYTES + 1024), { filename: 'big.png', contentType: 'image/png' });
    expect(tooBig.status).toBe(400);
  });

  it('handles storageService upload, public URL, delete, missing bucket, and upload failures', async () => {
    // Validation guards
    await expect(uploadMediaFile({ buffer: Buffer.alloc(0), mimetype: 'image/png' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(uploadMediaFile({ buffer: VALID_PNG, mimetype: 'application/pdf' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      uploadMediaFile({ buffer: Buffer.alloc(MAX_IMAGE_BYTES + 1), mimetype: 'image/png' })
    ).rejects.toMatchObject({ statusCode: 400 });

    // Missing bucket -> 404 BUCKET_NOT_FOUND
    setStorageClientOverride({
      storage: {
        from: () => ({
          upload: async () => ({ error: { message: 'Bucket not found', statusCode: '404' } }),
        }),
      },
    });
    await expect(uploadMediaFile({ buffer: VALID_PNG, mimetype: 'image/png' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'BUCKET_NOT_FOUND',
    });

    // Generic upload error -> 502 STORAGE_UPLOAD_FAILED
    setStorageClientOverride({
      storage: {
        from: () => ({
          upload: async () => ({ error: { message: 'Internal storage outage', statusCode: '500' } }),
        }),
      },
    });
    await expect(uploadMediaFile({ buffer: VALID_PNG, mimetype: 'image/png' })).rejects.toMatchObject({
      statusCode: 502,
      code: 'STORAGE_UPLOAD_FAILED',
    });

    // Successful upload + delete round-trip
    const removedPaths = [];
    setStorageClientOverride({
      storage: {
        from: () => ({
          upload: async () => ({ error: null }),
          getPublicUrl: (p) => ({
            data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/${MEDIA_BUCKET}/${p}` },
          }),
          remove: async (paths) => {
            removedPaths.push(...paths);
            return { error: null };
          },
        }),
      },
    });
    const uploaded = await uploadMediaFile({ buffer: VALID_PNG, mimetype: 'image/png', folder: 'menu' });
    expect(uploaded.publicUrl).toContain(`/storage/v1/object/public/${MEDIA_BUCKET}/menu/`);

    const del = await deleteMediaByUrl(uploaded.publicUrl);
    expect(del.deleted).toBe(true);
    expect(removedPaths).toEqual([uploaded.path]);

    // External/static asset is ignored cleanly on delete
    const skip = await deleteMediaByUrl('/assets/food/dal.jpg');
    expect(skip.deleted).toBe(false);
  });
});
