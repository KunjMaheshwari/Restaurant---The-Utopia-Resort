import { getSupabaseAnonClient, getSupabaseConfig } from '../config/supabase.js';
import { getPrisma } from '../config/prisma.js';
import { logger } from '../utils/logger.js';

let authVerifierOverride = null;

/**
 * Allows automated tests to inject a mock Supabase token verifier without live credentials.
 */
export const setSupabaseAuthVerifierOverride = (fn) => {
  authVerifierOverride = typeof fn === 'function' ? fn : null;
};

const extractBearerToken = (req) => {
  const header = String(req.headers.authorization || '');
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token || null;
  }
  return null;
};

/**
 * Resolves the authoritative application role for a verified Supabase Auth user.
 * NEVER trusts client-provided roles in headers, body, or user_metadata.
 */
export const resolveSupabaseRole = async ({ authUserId, email }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const prisma = getPrisma();

  if (prisma) {
    const adminRow = await prisma.adminUser.findFirst({
      where: {
        isActive: true,
        OR: [{ authUserId }, { email: normalizedEmail }],
      },
      select: { id: true, role: true, authUserId: true },
    });
    if (adminRow) {
      if (!adminRow.authUserId && authUserId) {
        await prisma.adminUser
          .update({ where: { id: adminRow.id }, data: { authUserId } })
          .catch(() => {});
      }
      return 'admin';
    }
  }

  // Env-provisioned admin allowlist check (by email only; never from client body)
  const configuredAdminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (configuredAdminEmail && normalizedEmail === configuredAdminEmail) {
    return 'admin';
  }

  return 'customer';
};

/**
 * Idempotently creates or retrieves a user_profiles record in PostgreSQL when configured.
 * Preserves existing non-empty profile fields and never grants admin role.
 */
export const syncSupabaseProfile = async ({ authUserId, email, fullName = '', phone = '' }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim().slice(0, 100);
  const cleanPhone = String(phone || '').trim().slice(0, 24);
  const derivedName =
    cleanName.length >= 2
      ? cleanName
      : normalizedEmail.split('@')[0]?.replace(/[._+-]+/g, ' ').trim().slice(0, 80) || 'Valued Guest';

  const prisma = getPrisma();
  const now = new Date();
  if (!prisma) {
    return {
      authUserId,
      email: normalizedEmail,
      fullName: derivedName,
      phone: cleanPhone,
      emailVerified: true,
      syncedToPostgres: false,
    };
  }

  const existing = await prisma.userProfile.findFirst({
    where: { OR: [{ authUserId }, { email: normalizedEmail }] },
  });

  if (existing) {
    const updated = await prisma.userProfile.update({
      where: { id: existing.id },
      data: {
        authUserId: existing.authUserId || authUserId,
        emailVerified: true,
        lastLoginAt: now,
        // Never overwrite existing non-empty profile values with empty strings
        ...(cleanName.length >= 2 && !existing.fullName ? { fullName: cleanName } : {}),
        ...(cleanPhone && !existing.phone ? { phone: cleanPhone } : {}),
      },
    });
    return { ...updated, syncedToPostgres: true };
  }

  const created = await prisma.userProfile.create({
    data: {
      authUserId,
      email: normalizedEmail,
      fullName: derivedName,
      phone: cleanPhone,
      emailVerified: true,
      isActive: true,
      lastLoginAt: now,
      metadata: {
        create: {
          authProvider: 'supabase_email_otp',
          firstSignedInAt: now,
          lastSignedInAt: now,
          signInCount: 1,
        },
      },
    },
  });
  return { ...created, syncedToPostgres: true };
};

/**
 * Express middleware validating Supabase Auth Bearer access tokens.
 * - Verifies token through Supabase Auth (or injected test verifier).
 * - Checks email/id/expiry/role strictly server-side.
 * - Strips any client-spoofed req.body.userId / req.body.role.
 */
export const authenticateSupabaseUser = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Supabase authentication required. Please sign in with Email OTP.',
    });
  }

  try {
    let authUser = null;
    if (authVerifierOverride) {
      authUser = await authVerifierOverride(token);
    } else {
      const client = getSupabaseAnonClient();
      if (!client) {
        const cfg = getSupabaseConfig();
        return res.status(503).json({
          success: false,
          code: 'SUPABASE_NOT_CONFIGURED',
          message: cfg.configured
            ? 'Supabase anon verification client is not configured.'
            : 'Supabase Auth is not yet configured on the server.',
        });
      }
      const { data, error } = await client.auth.getUser(token);
      if (error || !data?.user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired Supabase session. Please sign in again.',
        });
      }
      authUser = data.user;
    }

    if (!authUser?.id || !authUser?.email) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired Supabase session.',
      });
    }

    const email = String(authUser.email).trim().toLowerCase();
    const role = await resolveSupabaseRole({ authUserId: authUser.id, email });

    req.supabaseUser = {
      id: authUser.id,
      authUserId: authUser.id,
      email,
      role,
      emailVerified: Boolean(authUser.email_confirmed_at || authUser.emailVerified),
    };

    // Never trust client-provided identity or role in request body
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      delete req.body.role;
      req.body.userId = authUser.id;
    }

    return next();
  } catch (err) {
    logger.warn('Supabase token verification failed', {
      requestId: req.requestId,
      error: err.message,
    });
    return res.status(401).json({
      success: false,
      message: 'Authentication token verification failed.',
    });
  }
};

export const requireCustomer = (req, res, next) => {
  if (!req.supabaseUser?.authUserId) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  return next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.supabaseUser?.authUserId) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.supabaseUser.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Administrator privileges required.',
    });
  }
  return next();
};
