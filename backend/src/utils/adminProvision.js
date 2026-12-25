import userModel from '../../models/userModel.js';
import { sanitizeEnvValue } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

/**
 * Idempotently provisions or updates the env-configured administrator account
 * using ONLY a pre-hashed bcrypt password (`ADMIN_PASSWORD_HASH`).
 *
 * Security invariants:
 * - Never reads, accepts, logs, or stores plaintext passwords in source code or logs.
 * - Never downgrades an admin or converts a customer account to admin unintentionally.
 * - If ADMIN_USERNAME or ADMIN_PASSWORD_HASH is missing, skips safely (non-fatal).
 */
export const provisionEnvAdmin = async () => {
  const username = sanitizeEnvValue(process.env.ADMIN_USERNAME).toLowerCase();
  const passwordHash = sanitizeEnvValue(process.env.ADMIN_PASSWORD_HASH);
  const configuredEmail = sanitizeEnvValue(process.env.ADMIN_EMAIL).toLowerCase();
  const displayName = sanitizeEnvValue(process.env.ADMIN_NAME) || 'Utopia Resort Administrator';

  if (!username && !passwordHash) {
    return { provisioned: false, reason: 'not_configured' };
  }
  if (!username || !passwordHash) {
    logger.warn('Admin env provisioning skipped: both ADMIN_USERNAME and ADMIN_PASSWORD_HASH are required.');
    return { provisioned: false, reason: 'incomplete_config' };
  }
  if (username.length < 3 || username.length > 40 || !/^[a-z0-9._-]+$/.test(username)) {
    logger.warn('Admin env provisioning skipped: invalid ADMIN_USERNAME format.');
    return { provisioned: false, reason: 'invalid_username' };
  }
  if (!BCRYPT_HASH_REGEX.test(passwordHash)) {
    logger.warn('Admin env provisioning skipped: ADMIN_PASSWORD_HASH must be a valid bcrypt hash.');
    return { provisioned: false, reason: 'invalid_hash' };
  }

  const email = configuredEmail || `${username}@admin.theutopiaresort.internal`;

  const existingByUsername = await userModel.findOne({ username }).select('+loginFailedAttempts +loginLockedUntil');
  if (existingByUsername) {
    if (existingByUsername.role !== 'admin') {
      logger.warn('Admin env provisioning refused to promote existing non-admin username.');
      return { provisioned: false, reason: 'role_conflict' };
    }
    if (existingByUsername.password !== passwordHash || existingByUsername.isActive === false) {
      existingByUsername.password = passwordHash;
      existingByUsername.isActive = true;
      existingByUsername.emailVerified = true;
      existingByUsername.loginFailedAttempts = 0;
      existingByUsername.loginLockedUntil = null;
      existingByUsername.tokenVersion = (existingByUsername.tokenVersion || 0) + 1;
      await existingByUsername.save();
      logger.info('Env-configured administrator hash rotated successfully.');
      return { provisioned: true, action: 'updated', id: existingByUsername._id.toString() };
    }
    return { provisioned: true, action: 'unchanged', id: existingByUsername._id.toString() };
  }

  const existingByEmail = await userModel.findOne({ email });
  if (existingByEmail) {
    if (existingByEmail.role !== 'admin') {
      logger.warn('Admin env provisioning refused to promote existing non-admin email.');
      return { provisioned: false, reason: 'email_role_conflict' };
    }
    existingByEmail.username = username;
    existingByEmail.password = passwordHash;
    existingByEmail.isActive = true;
    existingByEmail.emailVerified = true;
    await existingByEmail.save();
    logger.info('Env-configured administrator linked to existing admin email.');
    return { provisioned: true, action: 'linked', id: existingByEmail._id.toString() };
  }

  const created = await userModel.create({
    name: displayName,
    username,
    email,
    password: passwordHash,
    authProvider: 'password',
    role: 'admin',
    isActive: true,
    emailVerified: true,
  });

  logger.info('Env-configured administrator provisioned successfully.');
  return { provisioned: true, action: 'created', id: created._id.toString() };
};
