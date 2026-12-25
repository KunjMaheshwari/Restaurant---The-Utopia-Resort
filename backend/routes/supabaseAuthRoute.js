import express from 'express';
import {
  authenticateSupabaseUser,
  requireAdmin,
  requireCustomer,
} from '../middleware/supabaseAuth.js';
import {
  getSupabaseMe,
  getSupabaseStatus,
  syncAuthenticatedProfile,
  verifySupabaseAdmin,
} from '../controllers/supabaseAuthController.js';

const supabaseAuthRouter = express.Router();

supabaseAuthRouter.get('/status', getSupabaseStatus);
supabaseAuthRouter.post('/sync', authenticateSupabaseUser, requireCustomer, syncAuthenticatedProfile);
supabaseAuthRouter.get('/me', authenticateSupabaseUser, requireCustomer, getSupabaseMe);
supabaseAuthRouter.get('/admin/verify', authenticateSupabaseUser, requireAdmin, verifySupabaseAdmin);

export default supabaseAuthRouter;
