import jwt from 'jsonwebtoken';
import userModel from '../models/userModel.js';
import revokedTokenModel from '../models/revokedTokenModel.js';

export const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof req.headers.token === 'string' && req.headers.token.trim()) {
    return req.headers.token.trim();
  }
  return null;
};

const authMiddleware = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.jti) {
      const revoked = await revokedTokenModel.exists({ jti: decoded.jti });
      if (revoked) {
        return res.status(401).json({
          success: false,
          message: 'Session has been logged out. Please sign in again.',
        });
      }
    }

    const user = await userModel.findById(decoded.id).select('role tokenVersion isActive email');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account not found. Please sign in again.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Please contact resort support.',
      });
    }
    if (typeof decoded.tv === 'number' && decoded.tv !== (user.tokenVersion || 0)) {
      return res.status(401).json({
        success: false,
        message: 'Session has expired due to a security update. Please sign in again.',
      });
    }

    req.user = {
      id: user._id.toString(),
      role: user.role || 'customer',
      email: user.email,
      jti: decoded.jti || null,
      exp: decoded.exp || null,
    };
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      req.body.userId = user._id.toString();
    }
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Session expired or invalid. Please sign in again.' });
  }
};

export default authMiddleware;
