# Supabase Email OTP Length Fix Report

**Date:** 2026-12-25  
**Scope:** Customer (`frontend/`) and Admin (`admin/`) applications  
**Status:** Fixed, tested, linted, built, and pushed to `origin/master`

## Root Cause

Supabase Auth is sending **8-digit** email OTP verification codes, while both the Customer and Admin login forms were hardcoded to **6 digits** across:

- HTML `maxLength={6}` and `pattern="\d{6}"`
- Input sanitization (`.replace(/\D/g, '').slice(0, 6)`)
- Validation regex (`/^\d{6}$/`)
- Submit button disabled conditions (`length !== 6`)
- Labels, placeholders, and helper messages referencing 6-digit codes
- Missing `onPaste` sanitization for formatted codes containing spaces or dashes (e.g. `1234 5678`, `8765-4321`)

As a result, users could not enter the complete 8-digit code received from Supabase Auth.

## Audit Results

A full search across `frontend/src/` and `admin/src/` confirmed no remaining 6-digit OTP restrictions after these updates (the only match for `slice(0, 6)` is `gallery_images.slice(0, 6)` in `frontend/src/pages/Home/Home.jsx`).

Verified `supabase.auth.verifyOtp()` calls in both apps pass the full sanitized 8-digit token unmodified with `type: 'email'`.

## Modified & Added Files

### Customer App (`frontend/`)
- `frontend/src/components/LoginPopup/LoginPopup.jsx`
  - Added `OTP_LENGTH = 8` and `sanitizeOtp()` helper (strips non-digits, slices to 8 digits).
  - Updated `maxLength={8}`, `pattern="\d{8}"`, `autoComplete="one-time-code"`, `inputMode="numeric"`.
  - Added explicit `onPaste` handler so pasted codes with spaces/dashes sanitize cleanly to 8 digits.
  - Added inline validation status message (`Please enter all 8 digits (X/8).`).
  - Updated regex check to `/^\d{8}$/`, submit disable condition to `otpCode.length !== OTP_LENGTH`, and copy/labels/placeholders to 8 digits.
- `frontend/src/components/LoginPopup/LoginPopup.css`
  - Adjusted `.login-otp-input` `font-size` (`1.2rem`) and `letter-spacing` (`0.18em`) so 8 digits fit cleanly on narrow screens.
- `frontend/src/tests/app.test.jsx`
  - Updated existing OTP sign-in test to verify 8-digit input, inline validation for 6/8 digits, and full 8-digit payload submission.
- `frontend/src/tests/otpAuth.test.jsx` (new)
  - Verifies Supabase Auth `verifyOtp({ email, token: '12345678', type: 'email' })` with 8 digits, non-numeric stripping, incomplete code rejection, and paste handling with dashes.

### Admin App (`admin/`)
- `admin/src/pages/Login/AdminLogin.jsx`
  - Added `OTP_LENGTH = 8` and `sanitizeOtp()` helper.
  - Updated `maxLength={8}`, `pattern="\d{8}"`, `autoComplete="one-time-code"`, `inputMode="numeric"`.
  - Added explicit `onPaste` handler and inline validation alert/hint for incomplete codes.
  - Updated submit disable condition to `otp.length !== OTP_LENGTH` and copy/labels/placeholders to 8 digits.
- `admin/src/context/AdminAuthContext.jsx`
  - Added explicit `/^\d{8}$/` guard in `verifyAdminOtp()` before calling `supabase.auth.verifyOtp({ email, token, type: 'email' })`.
- `admin/src/tests/otpAuth.test.jsx` (new)
  - Verifies Supabase Auth `verifyOtp({ email, token: '12345678', type: 'email' })`, server-side `/api/auth/supabase/admin/verify` authorization call, non-numeric stripping, incomplete code rejection, and paste handling with spaces.

## Verification Results

### Customer App (`frontend/`)
- `npm test`: **3 test files passed, 14 tests passed**
- `npm run lint`: **Passed (0 warnings)**
- `npm run build`: **Succeeded** (`dist/assets/index-CtyqctX7.js`)

### Admin App (`admin/`)
- `npm test`: **3 test files passed, 11 tests passed**
- `npm run lint`: **Passed (0 warnings)**
- `npm run build`: **Succeeded** (`dist/assets/index-DEJvTcq5.js`)

## Security & Compatibility Checks

- No OTP values hardcoded in application code.
- No OTPs or authentication tokens logged.
- No Supabase secret/service-role keys exposed in frontend or admin code.
- Admin role verification (`/api/auth/supabase/admin/verify`) preserved.
- `PROTOTYPE_MODE=true` preserved.
- No database records or existing user accounts modified.
