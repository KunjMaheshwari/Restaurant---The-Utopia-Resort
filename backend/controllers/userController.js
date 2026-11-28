import validator from 'validator';
import userModel from '../models/userModel.js';
import revokedTokenModel from '../models/revokedTokenModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import {
  createAccessToken,
  createEmailVerificationToken,
  createPasswordResetToken,
  hashPassword,
  hashToken,
  issueRefreshToken,
  sanitizeUser,
  validatePasswordStrength,
  verifyPassword,
} from '../services/authService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { PHONE_REGEX } from '../utils/validators.js';

// Login user (customer or admin)
const loginUser = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!validator.isEmail(email) || !password) {
      return res.status(400).json({ success: false, message: 'Valid email and password are required.' });
    }

    const user = await userModel.findOne({ email }).select('+refreshTokens');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Please contact resort support.',
      });
    }

    const isMatch = await verifyPassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = createAccessToken(user);
    const refreshToken = issueRefreshToken(user);
    user.lastLoginAt = new Date();
    await user.save();

    return res.json({ success: true, token, refreshToken, user: sanitizeUser(user) });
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

    const user = await userModel.findOne({ email }).select('+refreshTokens');
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Administrator access denied.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ success: false, message: 'Administrator account is deactivated.' });
    }

    const isMatch = await verifyPassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid administrator credentials.' });
    }

    const token = createAccessToken(user);
    const refreshToken = issueRefreshToken(user);
    user.lastLoginAt = new Date();
    await user.save();

    return res.json({ success: true, token, refreshToken, user: sanitizeUser(user) });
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
    const phone = String(req.body.phone || '').trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name (2-80 characters).' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) {
      return res.status(400).json({ success: false, message: passwordErr });
    }
    if (phone && !PHONE_REGEX.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }

    const exists = await userModel.findOne({ email });
    if (exists) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const hashedPassword = await hashPassword(password);

    const newUser = new userModel({
      name,
      email,
      phone,
      password: hashedPassword,
      role: 'customer',
      emailVerified: false,
    });

    const verificationToken = createEmailVerificationToken(newUser);
    const refreshToken = issueRefreshToken(newUser);
    const user = await newUser.save();
    const token = createAccessToken(user);

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    await dispatchNotification({
      type: 'email_verification',
      recipient: email,
      subject: 'Verify Your Email — THE UTOPIA RESORT',
      payload: {
        userId: user._id,
        verifyUrl: `${frontendUrl}/verify-email?token=${verificationToken}`,
      },
    });

    return res.status(201).json({
      success: true,
      token,
      refreshToken,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// Logout current session (revokes current JWT jti & optional refreshToken)
const logoutUser = async (req, res, next) => {
  try {
    const { refreshToken } = req.body || {};

    if (req.user?.jti) {
      const expiresAt = req.user.exp
        ? new Date(req.user.exp * 1000)
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await revokedTokenModel.updateOne(
        { jti: req.user.jti },
        { $setOnInsert: { jti: req.user.jti, userId: req.user.id, expiresAt } },
        { upsert: true }
      );
    }

    if (refreshToken && typeof refreshToken === 'string') {
      const tokenHash = hashToken(refreshToken);
      await userModel.findByIdAndUpdate(req.user.id, {
        $pull: { refreshTokens: { tokenHash } },
      });
    }

    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    return next(error);
  }
};

// Logout all devices (increments tokenVersion & clears all refresh tokens)
const logoutAllSessions = async (req, res, next) => {
  try {
    await userModel.findByIdAndUpdate(req.user.id, {
      $inc: { tokenVersion: 1 },
      $set: { refreshTokens: [] },
    });
    return res.json({ success: true, message: 'Logged out from all active sessions.' });
  } catch (error) {
    return next(error);
  }
};

// Refresh access token with atomic refresh-token rotation (prevents concurrent replay)
const refreshAccessToken = async (req, res, next) => {
  try {
    const rawRefresh = String(req.body.refreshToken || '').trim();
    if (!rawRefresh) {
      return res.status(400).json({ success: false, message: 'Refresh token is required.' });
    }

    const tokenHash = hashToken(rawRefresh);
    const now = new Date();

    // Atomically pull the matching unexpired refresh token so two concurrent requests cannot both redeem it
    const user = await userModel
      .findOneAndUpdate(
        {
          isActive: { $ne: false },
          refreshTokens: { $elemMatch: { tokenHash, expiresAt: { $gt: now } } },
        },
        { $pull: { refreshTokens: { tokenHash } } },
        { new: true }
      )
      .select('+refreshTokens');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
    }

    const nextRefreshToken = issueRefreshToken(user);
    await user.save();

    const token = createAccessToken(user);
    return res.json({
      success: true,
      token,
      refreshToken: nextRefreshToken,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// Forgot password (never reveals whether email exists)
const forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const user = await userModel
      .findOne({ email })
      .select('+passwordResetTokenHash +passwordResetExpires');

    if (user && user.isActive !== false) {
      const resetToken = createPasswordResetToken(user);
      await user.save();

      const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
      await dispatchNotification({
        type: 'password_reset',
        recipient: email,
        subject: 'Password Reset Request — THE UTOPIA RESORT',
        payload: {
          userId: user._id,
          resetUrl: `${frontendUrl}/reset-password?token=${resetToken}`,
        },
      });
    }

    return res.json({
      success: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (error) {
    return next(error);
  }
};

// Reset password with token
const resetPassword = async (req, res, next) => {
  try {
    const rawToken = String(req.body.token || '').trim();
    const newPassword = String(req.body.password || '');

    if (!rawToken) {
      return res.status(400).json({ success: false, message: 'Reset token is required.' });
    }
    const passwordErr = validatePasswordStrength(newPassword);
    if (passwordErr) {
      return res.status(400).json({ success: false, message: passwordErr });
    }

    const tokenHash = hashToken(rawToken);
    const user = await userModel
      .findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: { $gt: new Date() },
      })
      .select('+passwordResetTokenHash +passwordResetExpires +refreshTokens');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset token is invalid or has expired.' });
    }

    user.password = await hashPassword(newPassword);
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokens = [];
    await user.save();

    await dispatchNotification({
      type: 'password_changed',
      recipient: user.email,
      subject: 'Your Password Was Reset — THE UTOPIA RESORT',
      payload: { userId: user._id },
    });

    return res.json({
      success: true,
      message: 'Password reset successfully. Please sign in with your new password.',
    });
  } catch (error) {
    return next(error);
  }
};

// Verify email address with token
const verifyEmail = async (req, res, next) => {
  try {
    const rawToken = String(req.body.token || req.query.token || '').trim();
    if (!rawToken) {
      return res.status(400).json({ success: false, message: 'Verification token is required.' });
    }

    const tokenHash = hashToken(rawToken);
    const user = await userModel
      .findOne({
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpires: { $gt: new Date() },
      })
      .select('+emailVerificationTokenHash +emailVerificationExpires');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Verification token is invalid or has expired.' });
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    return res.json({
      success: true,
      message: 'Email address verified successfully.',
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// Resend email verification link for authenticated user
const resendVerification = async (req, res, next) => {
  try {
    const user = await userModel
      .findById(req.user.id)
      .select('+emailVerificationTokenHash +emailVerificationExpires');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (user.emailVerified) {
      return res.json({ success: true, message: 'Email address is already verified.' });
    }

    const verificationToken = createEmailVerificationToken(user);
    await user.save();

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    await dispatchNotification({
      type: 'email_verification',
      recipient: user.email,
      subject: 'Verify Your Email — THE UTOPIA RESORT',
      payload: {
        userId: user._id,
        verifyUrl: `${frontendUrl}/verify-email?token=${verificationToken}`,
      },
    });

    return res.json({ success: true, message: 'Verification email sent.' });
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

// Update current authenticated user profile
const updateCurrentUser = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ success: false, message: 'Name must be between 2 and 80 characters.' });
      }
      updates.name = name;
    }
    if (req.body.phone !== undefined) {
      const phone = String(req.body.phone).trim();
      if (phone && !PHONE_REGEX.test(phone)) {
        return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
      }
      updates.phone = phone;
    }
    if (req.body.address && typeof req.body.address === 'object') {
      updates.address = {
        street: String(req.body.address.street || '').trim().slice(0, 200),
        city: String(req.body.address.city || '').trim().slice(0, 80),
        state: String(req.body.address.state || '').trim().slice(0, 80),
        zipcode: String(req.body.address.zipcode || '').trim().slice(0, 20),
        country: String(req.body.address.country || 'India').trim().slice(0, 80),
      };
    }

    const updated = await userModel
      .findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true })
      .select('-password');
    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({ success: true, message: 'Profile updated.', user: sanitizeUser(updated) });
  } catch (error) {
    return next(error);
  }
};

// Change password for authenticated user
const changePassword = async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword) {
      return res.status(400).json({ success: false, message: 'Current password is required.' });
    }
    const passwordErr = validatePasswordStrength(newPassword);
    if (passwordErr) {
      return res.status(400).json({ success: false, message: passwordErr });
    }

    const user = await userModel.findById(req.user.id).select('+refreshTokens');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const valid = await verifyPassword(currentPassword, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.password = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokens = [];
    const nextRefreshToken = issueRefreshToken(user);
    await user.save();

    const token = createAccessToken(user);
    return res.json({
      success: true,
      message: 'Password updated successfully.',
      token,
      refreshToken: nextRefreshToken,
    });
  } catch (error) {
    return next(error);
  }
};

// Unified customer history (orders, table reservations, stay inquiries, event inquiries)
const getCustomerHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const email = req.user.email;

    const matchOwner = { $or: [{ userId }, ...(email ? [{ email }] : [])] };

    const [orders, reservations, stayInquiries, eventInquiries] = await Promise.all([
      orderModel.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(50),
      reservationModel.find(matchOwner).sort({ createdAt: -1 }).limit(50),
      stayInquiryModel.find(matchOwner).sort({ createdAt: -1 }).limit(50),
      eventInquiryModel.find(matchOwner).sort({ createdAt: -1 }).limit(50),
    ]);

    return res.json({
      success: true,
      data: {
        orders,
        reservations,
        stayInquiries,
        eventInquiries,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export {
  loginUser,
  loginAdmin,
  registerUser,
  logoutUser,
  logoutAllSessions,
  refreshAccessToken,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
  getCurrentUser,
  updateCurrentUser,
  changePassword,
  getCustomerHistory,
};
