import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import validator from 'validator';
import userModel from '../models/userModel.js';
import { JWT_EXPIRES_IN } from '../config/env.js';

const createToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role || 'customer' }, process.env.JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role || 'customer',
});

// Login user (customer or admin)
const loginUser = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!validator.isEmail(email) || !password) {
      return res.status(400).json({ success: false, message: 'Valid email and password are required.' });
    }

    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = createToken(user);
    return res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (error) {
    return next(error);
  }
};

// Admin-only login endpoint
const loginAdmin = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!validator.isEmail(email) || !password) {
      return res.status(400).json({ success: false, message: 'Valid admin email and password are required.' });
    }

    const user = await userModel.findOne({ email });
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Administrator access denied.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid administrator credentials.' });
    }

    const token = createToken(user);
    return res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (error) {
    return next(error);
  }
};

// Register customer user (always assigns customer role; never accepts role from client)
const registerUser = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name (2-80 characters).' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const exists = await userModel.findOne({ email });
    if (exists) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new userModel({
      name,
      email,
      password: hashedPassword,
      role: 'customer',
    });
    const user = await newUser.save();
    const token = createToken(user);
    return res.status(201).json({ success: true, token, user: sanitizeUser(user) });
  } catch (error) {
    return next(error);
  }
};

// Get current authenticated user profile
const getCurrentUser = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({ success: true, user: sanitizeUser(user) });
  } catch (error) {
    return next(error);
  }
};

export { loginUser, loginAdmin, registerUser, getCurrentUser };
