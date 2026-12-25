import { authenticateSupabaseUser, syncSupabaseProfile } from './supabaseAuth.js';

/**
 * Attaches req.user when a valid Supabase Bearer token is supplied,
 * otherwise lets anonymous requests proceed (e.g., public contact/reservation forms).
 */
const optionalAuth = async (req, _res, next) => {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return next();

  const noopRes = {
    status: () => noopRes,
    json: () => {
      next();
    },
  };

  try {
    await authenticateSupabaseUser(req, noopRes, async () => {
      if (req.supabaseUser?.authUserId) {
        const profile = await syncSupabaseProfile({
          authUserId: req.supabaseUser.authUserId,
          email: req.supabaseUser.email,
        }).catch(() => null);
        req.user = {
          id: req.supabaseUser.authUserId,
          authUserId: req.supabaseUser.authUserId,
          profileId: profile?.id || null,
          email: req.supabaseUser.email,
          role: req.supabaseUser.role,
          emailVerified: true,
        };
      }
      return next();
    });
  } catch {
    return next();
  }
};

export default optionalAuth;
