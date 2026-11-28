import jwt from 'jsonwebtoken';

const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof req.headers.token === 'string' && req.headers.token.trim()) {
    return req.headers.token.trim();
  }
  return null;
};

const authMiddleware = (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role || 'customer' };
    if (req.body && typeof req.body === 'object') {
      req.body.userId = decoded.id;
    }
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Session expired or invalid. Please sign in again.' });
  }
};

export default authMiddleware;
