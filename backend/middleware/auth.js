import { authenticateSupabaseUser, syncSupabaseProfile } from './supabaseAuth.js';

/**
 * Primary authentication middleware for all protected API routes.
 * Exclusively validates Supabase Auth Bearer tokens and attaches the synced PostgreSQL profile.
 */
const authMiddleware = async (req, res, next) => {
  await authenticateSupabaseUser(req, res, async () => {
    try {
      const profile = await syncSupabaseProfile({
        authUserId: req.supabaseUser.authUserId,
        email: req.supabaseUser.email,
      });
      req.user = {
        id: req.supabaseUser.authUserId,
        authUserId: req.supabaseUser.authUserId,
        profileId: profile?.id || null,
        email: req.supabaseUser.email,
        role: req.supabaseUser.role,
        emailVerified: true,
      };
      return next();
    } catch (error) {
      return next(error);
    }
  });
};

export default authMiddleware;
