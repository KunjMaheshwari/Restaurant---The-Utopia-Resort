import rateLimit from 'express-rate-limit';

const isTest = () => process.env.NODE_ENV === 'test';
const skipUnlessRateLimitTested = () =>
  process.env.NODE_ENV === 'test' && process.env.ENABLE_OTP_RATE_LIMIT_IN_TEST !== 'true';

const normalizeRateLimitEmail = (req) =>
  String(req.body?.email || '').trim().toLowerCase().slice(0, 120);

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

export const otpRequestIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipUnlessRateLimitTested,
  message: {
    success: false,
    message: 'Too many verification code requests from this network. Please try again later.',
  },
});

export const otpRequestEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipUnlessRateLimitTested,
  keyGenerator: (req) => `otp-req-email:${normalizeRateLimitEmail(req) || req.ip}`,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    message: 'Too many verification code requests for this email. Please wait before trying again.',
  },
});

export const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipUnlessRateLimitTested,
  keyGenerator: (req) => `otp-ver:${req.ip}:${normalizeRateLimitEmail(req)}`,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    message: 'Too many OTP verification attempts. Please request a new code later.',
  },
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Too many requests. Please slow down and try again shortly.',
  },
});

export const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Too many reservation inquiries from this address. Please call us directly.',
  },
});
