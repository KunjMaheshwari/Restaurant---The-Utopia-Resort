import mongoose from 'mongoose';
import validator from 'validator';
import userModel from '../models/userModel.js';
import otpChallengeModel from '../models/otpChallengeModel.js';
import revokedTokenModel from '../models/revokedTokenModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import { RoomBooking } from '../src/modules/roomBookings/roomBooking.model.js';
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
import { getLastMockOtpForDev, sendOtpEmail } from '../services/emailService.js';
import {
  deriveCustomerNameFromEmail,
  generateSixDigitOtp,
  getOtpConfig,
  hashOtp,
  normalizeEmail,
  OTP_REGEX,
  verifyOtpHash,
} from '../services/otpService.js';
import { isPrototypeMode } from '../config/prototypeConfig.js';
import { PHONE_REGEX } from '../utils/validators.js';
import { logger } from '../utils/logger.js';

const MAX_ADMIN_LOGIN_ATTEMPTS = 5;
const ADMIN_LOCKOUT_MS = 15 * 60 * 1000;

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

// Admin-only login endpoint (supports username or email; includes brute-force lockout & audit log)
const loginAdmin = async (req, res, next) => {
  try {
    const rawIdentifier = String(req.body.username || req.body.identifier || req.body.email || '')
      .trim()
      .toLowerCase();
    const password = String(req.body.password || '');

    if (!rawIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Administrator username or email and password are required.',
      });
    }

    const lookupFilter = validator.isEmail(rawIdentifier)
      ? { email: rawIdentifier }
      : { username: rawIdentifier };

    const user = await userModel
      .findOne(lookupFilter)
      .select('+refreshTokens +loginFailedAttempts +loginLockedUntil');

    if (!user || user.role !== 'admin') {
      logger.warn('Admin login denied', { requestId: req.requestId, ip: req.ip, reason: 'invalid_account' });
      return res.status(403).json({ success: false, message: 'Administrator access denied.' });
    }
    if (user.isActive === false) {
      logger.warn('Admin login denied', { requestId: req.requestId, userId: user._id.toString(), reason: 'deactivated' });
      return res.status(403).json({ success: false, message: 'Administrator account is deactivated.' });
    }

    const now = new Date();
    if (user.loginLockedUntil && user.loginLockedUntil > now) {
      const retryMinutes = Math.max(1, Math.ceil((user.loginLockedUntil - now) / 60000));
      logger.warn('Admin login blocked by lockout', { requestId: req.requestId, userId: user._id.toString() });
      return res.status(429).json({
        success: false,
        message: `Too many failed login attempts. Try again in ${retryMinutes} minute(s).`,
      });
    }

    const isMatch = await verifyPassword(password, user.password);
    if (!isMatch) {
      const failedCount = (user.loginFailedAttempts || 0) + 1;
      const updates = { loginFailedAttempts: failedCount };
      if (failedCount >= MAX_ADMIN_LOGIN_ATTEMPTS) {
        updates.loginLockedUntil = new Date(now.getTime() + ADMIN_LOCKOUT_MS);
        updates.loginFailedAttempts = 0;
      }
      await userModel.updateOne({ _id: user._id }, { $set: updates });
      logger.warn('Admin login failed', {
        requestId: req.requestId,
        userId: user._id.toString(),
        ip: req.ip,
        locked: Boolean(updates.loginLockedUntil),
      });
      return res.status(updates.loginLockedUntil ? 429 : 401).json({
        success: false,
        message: updates.loginLockedUntil
          ? 'Too many failed login attempts. Account temporarily locked for 15 minutes.'
          : 'Invalid administrator credentials.',
      });
    }

    const token = createAccessToken(user);
    const refreshToken = issueRefreshToken(user);
    user.lastLoginAt = now;
    user.loginFailedAttempts = 0;
    user.loginLockedUntil = null;
    await user.save();

    logger.info('Admin login succeeded', {
      requestId: req.requestId,
      userId: user._id.toString(),
      ip: req.ip,
    });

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

// Unified customer history (strictly scoped to authenticated customer's MongoDB ID;
// includes unclaimed guest inquiries with userId: null matching the customer's verified email)
const getCustomerHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const email = req.user.email;
    const inquiryOwnerFilter = email
      ? { $or: [{ userId }, { userId: null, email }] }
      : { userId };

    const [orders, reservations, stayInquiries, eventInquiries, roomBookings] = await Promise.all([
      orderModel.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(50),
      reservationModel.find(inquiryOwnerFilter).sort({ createdAt: -1 }).limit(50),
      stayInquiryModel.find(inquiryOwnerFilter).sort({ createdAt: -1 }).limit(50),
      eventInquiryModel.find(inquiryOwnerFilter).sort({ createdAt: -1 }).limit(50),
      RoomBooking.find({ userId }).sort({ createdAt: -1 }).limit(50),
    ]);

    return res.json({
      success: true,
      data: {
        orders,
        reservations,
        stayInquiries,
        eventInquiries,
        roomBookings,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Request Email OTP (POST /api/user/request-otp)
const requestEmailOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!validator.isEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    const { expiryMinutes, maxAttempts, resendCooldownSeconds } = getOtpConfig();
    const now = new Date();

    // Enforce resend cooldown per normalized email
    if (resendCooldownSeconds > 0) {
      const latestChallenge = await otpChallengeModel
        .findOne({ email })
        .sort({ createdAt: -1 })
        .lean();

      if (latestChallenge?.createdAt) {
        const elapsedMs = now.getTime() - new Date(latestChallenge.createdAt).getTime();
        const cooldownMs = resendCooldownSeconds * 1000;
        if (elapsedMs < cooldownMs) {
          const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
          return res.status(429).json({
            success: false,
            retryAfterSeconds,
            message: `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
          });
        }
      }
    }

    const genericResponse = {
      success: true,
      prototypeMode: isPrototypeMode(),
      expiresInMinutes: expiryMinutes,
      cooldownSeconds: resendCooldownSeconds,
      message:
        'If this email is eligible, a 6-digit verification code has been sent. Please check your inbox.',
    };

    // Never allow OTP login for admin accounts or deactivated accounts,
    // and never reveal account status in the response (anti-enumeration).
    const existingUser = await userModel.findOne({ email }).select('role isActive').lean();
    if (existingUser && (existingUser.role === 'admin' || existingUser.isActive === false)) {
      return res.status(200).json(genericResponse);
    }

    // Invalidate any prior active challenge for this email so only one active challenge exists
    await otpChallengeModel.updateMany(
      { email, consumedAt: null, invalidatedAt: null },
      { $set: { invalidatedAt: now } }
    );

    const otp = generateSixDigitOtp();
    const otpHash = hashOtp(email, otp);
    const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

    const challenge = await otpChallengeModel.create({
      email,
      otpHash,
      expiresAt,
      attempts: 0,
      maxAttempts,
      consumedAt: null,
      invalidatedAt: null,
      requestIp: String(req.ip || '').slice(0, 100),
      createdAt: now,
    });

    try {
      await sendOtpEmail({ to: email, otp, expiryMinutes });
    } catch {
      // Remove failed challenge so the customer can retry once provider recovers
      await otpChallengeModel.deleteOne({ _id: challenge._id }).catch(() => {});
      return res.status(503).json({
        success: false,
        message: 'Unable to send verification email right now. Please try again shortly.',
      });
    }

    return res.status(200).json(genericResponse);
  } catch (error) {
    return next(error);
  }
};

// Verify Email OTP and issue JWT session (POST /api/user/verify-otp)
const verifyEmailOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || '').trim();

    if (!validator.isEmail(email) || !OTP_REGEX.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Valid email address and 6-digit verification code are required.',
      });
    }

    const now = new Date();
    const challenge = await otpChallengeModel
      .findOne({ email, consumedAt: null, invalidatedAt: null })
      .sort({ createdAt: -1 });

    if (!challenge) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code. Please request a new code.',
      });
    }

    if (challenge.expiresAt <= now) {
      await otpChallengeModel.updateOne(
        { _id: challenge._id, consumedAt: null, invalidatedAt: null },
        { $set: { invalidatedAt: now } }
      );
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new code.',
      });
    }

    const maxAttempts = challenge.maxAttempts || getOtpConfig().maxAttempts;
    if (challenge.attempts >= maxAttempts) {
      await otpChallengeModel.updateOne(
        { _id: challenge._id, consumedAt: null, invalidatedAt: null },
        { $set: { invalidatedAt: now } }
      );
      return res.status(429).json({
        success: false,
        message: 'Maximum verification attempts exceeded. Please request a new code.',
      });
    }

    const isMatch = verifyOtpHash(email, otp, challenge.otpHash);
    if (!isMatch) {
      const updatedChallenge = await otpChallengeModel.findOneAndUpdate(
        { _id: challenge._id, consumedAt: null, invalidatedAt: null },
        { $inc: { attempts: 1 } },
        { new: true }
      );

      if (updatedChallenge && updatedChallenge.attempts >= maxAttempts) {
        await otpChallengeModel.updateOne(
          { _id: challenge._id, consumedAt: null, invalidatedAt: null },
          { $set: { invalidatedAt: now } }
        );
        return res.status(429).json({
          success: false,
          attemptsRemaining: 0,
          message: 'Maximum verification attempts exceeded. Please request a new code.',
        });
      }

      const remaining = updatedChallenge
        ? Math.max(0, maxAttempts - updatedChallenge.attempts)
        : 0;
      return res.status(400).json({
        success: false,
        attemptsRemaining: remaining,
        message: 'Invalid verification code. Please try again.',
      });
    }

    // Atomically consume the OTP challenge so concurrent verification requests cannot reuse it
    const consumed = await otpChallengeModel.findOneAndUpdate(
      {
        _id: challenge._id,
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { $gt: now },
        attempts: { $lt: maxAttempts },
      },
      { $set: { consumedAt: now } },
      { new: true }
    );

    if (!consumed) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has already been used or expired.',
      });
    }

    let isNewUser = false;
    let user = await userModel.findOne({ email }).select('+refreshTokens');

    if (user) {
      // Never grant customer or admin sessions to admin accounts via Email OTP, and never downgrade role
      if (user.role === 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Administrator accounts must sign in using the Admin Console.',
        });
      }
      if (user.isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'This account has been deactivated. Please contact resort support.',
        });
      }

      user.emailVerified = true;
      user.lastLoginAt = now;
      if (user.authProvider === 'password') {
        user.authProvider = 'hybrid';
      }
    } else {
      const requestedName = String(req.body?.name || '').trim();
      const safeName =
        requestedName.length >= 2 && requestedName.length <= 80
          ? requestedName
          : deriveCustomerNameFromEmail(email);

      try {
        user = new userModel({
          name: safeName,
          email,
          password: null,
          authProvider: 'email_otp',
          role: 'customer',
          isActive: true,
          emailVerified: true,
          lastLoginAt: now,
        });
        isNewUser = true;
      } catch (createErr) {
        return next(createErr);
      }
    }

    const token = createAccessToken(user);
    const refreshToken = issueRefreshToken(user);
    await user.save();

    return res.status(200).json({
      success: true,
      isNewUser,
      token,
      refreshToken,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// Local development / prototype test helper ONLY (strictly disabled in production)
const getDevLastOtp = async (req, res) => {
  if (
    process.env.NODE_ENV === 'production' ||
    !isPrototypeMode() ||
    process.env.ENABLE_LOCAL_DEV_OTP_RETRIEVAL !== 'true'
  ) {
    return res.status(404).json({ success: false, message: 'Not found.' });
  }

  const email = normalizeEmail(req.query?.email);
  if (!validator.isEmail(email)) {
    return res.status(400).json({ success: false, message: 'Valid email query parameter required.' });
  }

  const record = getLastMockOtpForDev(email);
  if (!record) {
    return res.status(404).json({ success: false, message: 'No mock OTP found for this email.' });
  }

  return res.json({
    success: true,
    mode: record.mode,
    email: record.email,
    otp: record.otp,
    deliveredAt: record.deliveredAt,
  });
};

// GET /api/user/profile — Logged-in customer profile
const getCustomerProfile = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const sanitized = sanitizeUser(user);
    return res.json({
      success: true,
      profile: sanitized,
      user: sanitized,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/user/orders — Logged-in customer's own orders
const getCustomerOrders = async (req, res, next) => {
  try {
    const orders = await orderModel
      .find({ userId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .limit(50);
    return res.json({ success: true, data: orders });
  } catch (error) {
    return next(error);
  }
};

// GET /api/user/orders/:id — Logged-in customer's own single order (strict ownership)
const getCustomerOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const order = await orderModel.findOne({ _id: id, userId: req.user.id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    return res.json({ success: true, data: order });
  } catch (error) {
    return next(error);
  }
};

// GET /api/user/reservations — Logged-in customer's own table reservations
const getCustomerReservations = async (req, res, next) => {
  try {
    const reservations = await reservationModel
      .find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ success: true, data: reservations });
  } catch (error) {
    return next(error);
  }
};

// GET /api/user/stay-inquiries — Logged-in customer's own stay inquiries
const getCustomerStayInquiries = async (req, res, next) => {
  try {
    const stayInquiries = await stayInquiryModel
      .find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ success: true, data: stayInquiries });
  } catch (error) {
    return next(error);
  }
};

// GET /api/user/event-inquiries — Logged-in customer's own wedding/event inquiries
const getCustomerEventInquiries = async (req, res, next) => {
  try {
    const eventInquiries = await eventInquiryModel
      .find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ success: true, data: eventInquiries });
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
  getCustomerProfile,
  updateCurrentUser,
  changePassword,
  getCustomerHistory,
  getCustomerOrders,
  getCustomerOrderById,
  getCustomerReservations,
  getCustomerStayInquiries,
  getCustomerEventInquiries,
  requestEmailOtp,
  verifyEmailOtp,
  getDevLastOtp,
};
