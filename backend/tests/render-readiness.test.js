import http from 'http';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  extractUriDatabaseName,
  resolveMongoDbName,
  resolveMongoUri,
  validateEnv,
} from '../config/env.js';
import { createGracefulShutdown } from '../server.js';

describe('Render Deployment Readiness: Env Validation, MongoDB Connection, Health & Shutdown', () => {
  let mongod;
  let mongoUri;
  const savedEnv = { ...process.env };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    mongoUri = mongod.getUri();
  }, 60000);

  afterAll(async () => {
    Object.keys(process.env).forEach((k) => {
      if (!(k in savedEnv)) delete process.env[k];
    });
    Object.assign(process.env, savedEnv);
    await disconnectDB();
    if (mongod) await mongod.stop();
  });

  it('throws an actionable error without leaking secrets when MONGODB_URI is missing in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'a-very-strong-production-jwt-secret-key-2026!';
    delete process.env.MONGODB_URI;
    delete process.env.MONGO_URI;
    delete process.env.MONGO_URL;
    delete process.env.DATABASE_URL;

    expect(() => validateEnv()).toThrow(/Missing required environment variables: MONGODB_URI/);
    expect(() => validateEnv()).toThrow(/Render/);
    try {
      validateEnv();
    } catch (err) {
      expect(err.message).not.toContain(process.env.JWT_SECRET);
    }
  });

  it('rejects malformed schemes and unreplaced <password>/<cluster> placeholders in MONGODB_URI', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'a-very-strong-production-jwt-secret-key-2026!';

    process.env.MONGODB_URI = 'http://invalid-mongo-host:27017/utopia-resort-prototype';
    expect(() => validateEnv()).toThrow(/must begin with "mongodb:\/\/" or "mongodb\+srv:\/\/"/);

    process.env.MONGODB_URI =
      'mongodb+srv://<username>:<password>@<cluster>.mongodb.net/utopia-resort-prototype';
    expect(() => validateEnv()).toThrow(/unreplaced placeholder tokens/);
  });

  it('strips accidental wrapping quotes, supports MONGO_URI alias, and defaults bare Atlas URIs to utopia-resort-prototype', () => {
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB_NAME;
    process.env.NODE_ENV = 'production';
    process.env.PROTOTYPE_MODE = 'true';
    process.env.MONGO_URI =
      '"mongodb+srv://realuser:realpass@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority"';

    const resolved = resolveMongoUri();
    expect(resolved.source).toBe('MONGO_URI');
    expect(resolved.uri.startsWith('mongodb+srv://')).toBe(true);
    expect(extractUriDatabaseName(resolved.uri)).toBe('');
    expect(resolveMongoDbName(resolved.uri)).toBe('utopia-resort-prototype');

    const withExplicitDb =
      'mongodb+srv://realuser:realpass@cluster0.abcde.mongodb.net/custom-db?retryWrites=true';
    expect(extractUriDatabaseName(withExplicitDb)).toBe('custom-db');
    expect(resolveMongoDbName(withExplicitDb)).toBe('');

    delete process.env.MONGO_URI;
    process.env.NODE_ENV = 'test';
  });

  it('handles MongoDB connection failure cleanly without hanging or leaking credentials', async () => {
    await disconnectDB();
    await expect(
      connectDB('mongodb://127.0.0.1:1/utopia-resort-prototype', {
        maxRetries: 1,
        baseDelayMs: 10,
      })
    ).rejects.toThrow();
  });

  it('reports 503 degraded on /api/health when MongoDB is disconnected and 200 ok with prototypeMode when connected', async () => {
    process.env.NODE_ENV = 'test';
    process.env.PROTOTYPE_MODE = 'true';
    process.env.JWT_SECRET = 'a-very-strong-production-jwt-secret-key-2026!';
    const app = createApp();

    await disconnectDB();
    const downRes = await request(app).get('/api/health');
    expect(downRes.status).toBe(503);
    expect(downRes.body.success).toBe(false);
    expect(downRes.body.status).toBe('degraded');
    expect(downRes.body.database).toBe('disconnected');

    process.env.MONGODB_DB_NAME = 'utopia-resort-prototype';
    await connectDB(mongoUri);
    expect(mongoose.connection.readyState).toBe(1);

    const upRes = await request(app).get('/api/health');
    expect(upRes.status).toBe(200);
    expect(upRes.body.success).toBe(true);
    expect(upRes.body.status).toBe('ok');
    expect(upRes.body.database).toBe('connected');
    expect(upRes.body.databaseName).toBe('utopia-resort-prototype');
    expect(upRes.body.prototypeMode).toBe(true);

    const serialized = JSON.stringify(upRes.body);
    expect(serialized).not.toContain(process.env.JWT_SECRET);
    expect(serialized).not.toContain('mongodb://');
    delete process.env.MONGODB_DB_NAME;
  });

  it('closes HTTP server and disconnects MongoDB cleanly during graceful shutdown', async () => {
    if (mongoose.connection.readyState !== 1) {
      await connectDB(mongoUri);
    }
    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
    });

    const exitCodes = [];
    const shutdown = createGracefulShutdown(server, {
      exit: (code) => exitCodes.push(code),
    });

    await shutdown('SIGTERM');
    expect(exitCodes).toEqual([0]);
    expect(mongoose.connection.readyState).toBe(0);
  });
});
