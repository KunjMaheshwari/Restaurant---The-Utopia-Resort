import userModel from '../models/userModel.js';

const adminAuth = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Administrator privileges required.' });
    }
    const user = await userModel.findById(req.user.id).select('role isActive');
    if (!user || user.role !== 'admin' || user.isActive === false) {
      return res.status(403).json({ success: false, message: 'Administrator privileges required.' });
    }
    return next();
  } catch {
    return res.status(500).json({ success: false, message: 'Authorization check failed.' });
  }
};

export default adminAuth;
