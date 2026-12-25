import { syncSupabaseProfile } from '../middleware/supabaseAuth.js';
import { getSupabaseConfig } from '../config/supabase.js';
import { isPostgresConfigured } from '../config/prisma.js';
import { getNotificationProviderStatus } from '../services/notificationService.js';

export const getSupabaseStatus = (_req, res) => {
  const cfg = getSupabaseConfig();
  return res.json({
    success: true,
    data: {
      supabaseConfigured: cfg.configured,
      postgresConfigured: isPostgresConfigured(),
      authMode: cfg.configured ? 'supabase_email_otp' : 'legacy_fallback',
      emailNotifications: getNotificationProviderStatus(),
    },
  });
};

export const syncAuthenticatedProfile = async (req, res, next) => {
  try {
    const profile = await syncSupabaseProfile({
      authUserId: req.supabaseUser.authUserId,
      email: req.supabaseUser.email,
      fullName: req.body?.fullName || req.body?.name || '',
      phone: req.body?.phone || '',
    });
    return res.json({
      success: true,
      data: {
        profile: {
          id: profile.id || req.supabaseUser.authUserId,
          authUserId: req.supabaseUser.authUserId,
          email: profile.email,
          fullName: profile.fullName,
          phone: profile.phone || '',
          emailVerified: true,
          role: req.supabaseUser.role,
          syncedToPostgres: Boolean(profile.syncedToPostgres),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getSupabaseMe = async (req, res, next) => {
  try {
    const profile = await syncSupabaseProfile({
      authUserId: req.supabaseUser.authUserId,
      email: req.supabaseUser.email,
    });
    return res.json({
      success: true,
      user: {
        id: profile.id || req.supabaseUser.authUserId,
        authUserId: req.supabaseUser.authUserId,
        email: profile.email,
        fullName: profile.fullName,
        phone: profile.phone || '',
        role: req.supabaseUser.role,
        emailVerified: true,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const verifySupabaseAdmin = (req, res) => {
  return res.json({
    success: true,
    authorized: true,
    user: {
      authUserId: req.supabaseUser.authUserId,
      email: req.supabaseUser.email,
      role: req.supabaseUser.role,
    },
  });
};
