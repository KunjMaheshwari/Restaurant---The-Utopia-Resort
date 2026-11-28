import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import revokedTokenModel from '../models/revokedTokenModel.js';
import { hashToken } from '../services/authService.js';

let mongoServer;
let app;
let adminToken;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'auth-integration-secret-key-2026';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
}, 60000);

beforeEach(async () => {
  await Promise.all([userModel.deleteMany({}), revokedTokenModel.deleteMany({})]);

  const adminPass = await bcrypt.hash('AdminPass123!', 10);
  await userModel.create({
    name: 'Master Admin',
    email: 'admin@theutopiaresort.com',
    password: adminPass,
    role: 'admin',
    emailVerified: true,
  });

  const loginRes = await request(app)
    .post('/api/user/admin/login')
    .send({ email: 'admin@theutopiaresort.com', password: 'AdminPass123!' });
  adminToken = loginRes.body.token;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Auth Lifecycle: Registration, Refresh Rotation, Logout, Reset & Verification', () => {
  it('registers customer, ignores client role escalation, verifies email, and updates profile', async () => {
    const regRes = await request(app).post('/api/user/register').send({
      name: 'Kavya Nair',
      email: 'kavya@example.com',
      password: 'StrongPassword123!',
      role: 'admin', // Attempted privilege escalation
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('customer');
    expect(regRes.body.user.emailVerified).toBe(false);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.refreshToken).toBeTruthy();

    // Simulate email verification token lookup & verification
    const rawVerifyToken = 'test-verify-token-12345';
    await userModel.updateOne(
      { email: 'kavya@example.com' },
      {
        emailVerificationTokenHash: hashToken(rawVerifyToken),
        emailVerificationExpires: new Date(Date.now() + 60000),
      }
    );

    const verifyRes = await request(app)
      .post('/api/user/verify-email')
      .send({ token: rawVerifyToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.user.emailVerified).toBe(true);

    // Update profile
    const patchRes = await request(app)
      .patch('/api/user/me')
      .set('Authorization', `Bearer ${regRes.body.token}`)
      .send({
        name: 'Kavya N. Sharma',
        phone: '+919876543210',
        address: { street: 'Sanchi Rd', city: 'Bhopal', state: 'MP', zipcode: '462001' },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.name).toBe('Kavya N. Sharma');
    expect(patchRes.body.user.phone).toBe('+919876543210');
  });

  it('rotates refresh tokens and invalidates JWT on logout and logout-all', async () => {
    const reg = await request(app).post('/api/user/register').send({
      name: 'Siddharth Rao',
      email: 'sid@example.com',
      password: 'Password123!',
    });
    const { token: access1, refreshToken: refresh1 } = reg.body;

    // Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/user/refresh')
      .send({ refreshToken: refresh1 });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toBeTruthy();
    expect(refreshRes.body.refreshToken).not.toBe(refresh1);

    // Reusing old rotated refresh token must fail
    const replayRes = await request(app)
      .post('/api/user/refresh')
      .send({ refreshToken: refresh1 });
    expect(replayRes.status).toBe(401);

    // Logout revokes current JWT immediately
    const logoutRes = await request(app)
      .post('/api/user/logout')
      .set('Authorization', `Bearer ${access1}`)
      .send({ refreshToken: refreshRes.body.refreshToken });
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .get('/api/user/me')
      .set('Authorization', `Bearer ${access1}`);
    expect(afterLogout.status).toBe(401);

    // Logout-all invalidates all remaining access tokens via tokenVersion bump
    const logoutAllRes = await request(app)
      .post('/api/user/logout-all')
      .set('Authorization', `Bearer ${refreshRes.body.token}`);
    expect(logoutAllRes.status).toBe(200);

    const afterLogoutAll = await request(app)
      .get('/api/user/me')
      .set('Authorization', `Bearer ${refreshRes.body.token}`);
    expect(afterLogoutAll.status).toBe(401);
  });

  it('supports forgot-password without email enumeration and resets password securely', async () => {
    const reg = await request(app).post('/api/user/register').send({
      name: 'Ananya Verma',
      email: 'ananya@example.com',
      password: 'OldPassword123!',
    });

    // Unknown email returns same generic 200 response
    const unknownForgot = await request(app)
      .post('/api/user/forgot-password')
      .send({ email: 'does-not-exist@example.com' });
    expect(unknownForgot.status).toBe(200);

    const knownForgot = await request(app)
      .post('/api/user/forgot-password')
      .send({ email: 'ananya@example.com' });
    expect(knownForgot.status).toBe(200);

    // Inject known reset token hash for deterministic test
    const rawReset = 'deterministic-reset-token-999';
    await userModel.updateOne(
      { email: 'ananya@example.com' },
      {
        passwordResetTokenHash: hashToken(rawReset),
        passwordResetExpires: new Date(Date.now() + 15 * 60 * 1000),
      }
    );

    const resetRes = await request(app)
      .post('/api/user/reset-password')
      .send({ token: rawReset, password: 'NewStrongPassword456!' });
    expect(resetRes.status).toBe(200);

    // Old JWT must now be invalid because tokenVersion incremented
    const oldTokenCheck = await request(app)
      .get('/api/user/me')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(oldTokenCheck.status).toBe(401);

    // Login with new password succeeds
    const newLogin = await request(app)
      .post('/api/user/login')
      .send({ email: 'ananya@example.com', password: 'NewStrongPassword456!' });
    expect(newLogin.status).toBe(200);
  });

  it('allows password change and admin-only creation of new admins & account deactivation', async () => {
    const reg = await request(app).post('/api/user/register').send({
      name: 'Vikram Patel',
      email: 'vikram@example.com',
      password: 'InitialPassword123!',
    });
    const customerId = reg.body.user.id;

    // Customer cannot create an admin
    const forbiddenAdminCreate = await request(app)
      .post('/api/admin/users/admin')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({ name: 'Hacker', email: 'hacker@example.com', password: 'Password123!' });
    expect(forbiddenAdminCreate.status).toBe(403);

    // Admin creates another admin
    const createAdminRes = await request(app)
      .post('/api/admin/users/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Operations Manager', email: 'ops@theutopiaresort.com', password: 'OpsPassword123!' });
    expect(createAdminRes.status).toBe(201);
    expect(createAdminRes.body.data.role).toBe('admin');

    // Customer changes password
    const changeRes = await request(app)
      .post('/api/user/change-password')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({ currentPassword: 'InitialPassword123!', newPassword: 'UpdatedPassword789!' });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.token).toBeTruthy();

    // Admin deactivates customer -> active JWT & login immediately blocked
    const deactivateRes = await request(app)
      .patch(`/api/admin/customers/${customerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const blockedMe = await request(app)
      .get('/api/user/me')
      .set('Authorization', `Bearer ${changeRes.body.token}`);
    expect(blockedMe.status).toBe(403);

    const blockedLogin = await request(app)
      .post('/api/user/login')
      .send({ email: 'vikram@example.com', password: 'UpdatedPassword789!' });
    expect(blockedLogin.status).toBe(403);
  });
});
