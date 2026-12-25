const adminAuth = (req, res, next) => {
  if (!req.user?.authUserId && !req.user?.id) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator privileges required.' });
  }
  return next();
};

export default adminAuth;
