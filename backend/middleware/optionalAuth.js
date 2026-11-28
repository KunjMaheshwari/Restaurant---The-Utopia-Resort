import jwt from 'jsonwebtoken';
import userModel from '../models/userModel.js';
import revokedTokenModel from '../models/revokedTokenModel.js';
import { extractToken } from './auth.js';

/**
 * Attaches req.user when a valid, non-revoked JWT is provided,
 * but allows anonymous requests to proceed without error.
 */
const optionalAuth = async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.jti) {
      const revoked = await revokedTokenModel.exists({ jti: decoded.jti });
      if (revoked) return next();
    }
    const user = await userModel.findById(decoded.id).select('role tokenVersion isActive email');
    if (!user || user.isActive === false) return next();
    if (typeof decoded.tv === 'number' && decoded.tv !== (user.tokenVersion || 0)) {
      return next();
    }
    req.user = {
      id: user._id.toString(),
      role: user.role || 'customer',
      email: user.email,
      jti: decoded.jti,
    };
  } catch {
    // Ignore invalid/expired token on optional-auth routes
  }
  return next();
};

export default optionalAuth;
