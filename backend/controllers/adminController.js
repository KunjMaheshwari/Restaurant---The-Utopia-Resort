import userModel from '../models/userModel.js';

const listCustomers = async (_req, res, next) => {
  try {
    const users = await userModel
      .find({})
      .select('name email role createdAt')
      .sort({ createdAt: -1 })
      .limit(200);
    return res.json({ success: true, data: users });
  } catch (error) {
    return next(error);
  }
};

export { listCustomers };
