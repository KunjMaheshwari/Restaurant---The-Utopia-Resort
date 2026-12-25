import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { ThemeProvider } from '../context/ThemeContext';
import { AdminAuthProvider } from '../context/AdminAuthContext';
import AdminLogin from '../pages/Login/AdminLogin';

const mockSignInWithOtp = vi.fn();
const mockVerifyOtp = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue({ error: null });

vi.mock('axios');
vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => true,
  supabase: {
    auth: {
      signInWithOtp: (...args) => mockSignInWithOtp(...args),
      verifyOtp: (...args) => mockVerifyOtp(...args),
      signOut: (...args) => mockSignOut(...args),
    },
  },
}));

const renderAdminLogin = () =>
  render(
    <ThemeProvider>
      <AdminAuthProvider>
        <AdminLogin />
      </AdminAuthProvider>
    </ThemeProvider>
  );

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  mockSignInWithOtp.mockResolvedValue({ error: null });
  mockVerifyOtp.mockResolvedValue({
    data: { session: { access_token: 'admin-sb-access-token' } },
    error: null,
  });
  axios.get.mockResolvedValue({
    data: {
      success: true,
      authorized: true,
      user: { id: 'adm-1', email: 'admin@example.com', role: 'admin' },
    },
  });
});

describe('Admin Supabase 8-digit Email OTP flow', () => {
  it('accepts an 8-digit OTP, rejects fewer digits and non-numeric input, and calls verifyOtp unmodified', async () => {
    const user = userEvent.setup();
    renderAdminLogin();

    await user.type(screen.getByLabelText(/Registered Admin Email/i), 'admin@example.com');
    await user.click(screen.getByRole('button', { name: /Send Admin OTP/i }));

    const otpInput = await screen.findByLabelText(/8-Digit Verification Code/i);
    expect(otpInput).toHaveAttribute('maxLength', '8');
    expect(otpInput).toHaveAttribute('autoComplete', 'one-time-code');
    expect(otpInput).toHaveAttribute('inputMode', 'numeric');

    const submitBtn = screen.getByRole('button', { name: /Verify & Access Console/i });
    expect(submitBtn).toBeDisabled();

    // Non-numeric input stripped
    await user.type(otpInput, '12xy34');
    expect(otpInput).toHaveValue('1234');
    expect(submitBtn).toBeDisabled();
    expect(screen.getByText(/Please enter all 8 digits \(4\/8\)/i)).toBeInTheDocument();

    // Complete 8 digits enables submit; extra digit truncated
    await user.type(otpInput, '56789');
    expect(otpInput).toHaveValue('12345678');
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockVerifyOtp).toHaveBeenCalledWith({
        email: 'admin@example.com',
        token: '12345678',
        type: 'email',
      });
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/supabase/admin/verify'),
        { headers: { Authorization: 'Bearer admin-sb-access-token' } }
      );
      expect(localStorage.getItem('utopia_admin_token')).toBe('admin-sb-access-token');
    });
  });

  it('supports pasting an 8-digit OTP with whitespace or dashes', async () => {
    const user = userEvent.setup();
    renderAdminLogin();

    await user.type(screen.getByLabelText(/Registered Admin Email/i), 'admin@example.com');
    await user.click(screen.getByRole('button', { name: /Send Admin OTP/i }));

    const otpInput = await screen.findByLabelText(/8-Digit Verification Code/i);
    fireEvent.paste(otpInput, {
      clipboardData: { getData: () => '1122 3344' },
    });

    expect(otpInput).toHaveValue('11223344');
    const submitBtn = screen.getByRole('button', { name: /Verify & Access Console/i });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockVerifyOtp).toHaveBeenCalledWith({
        email: 'admin@example.com',
        token: '11223344',
        type: 'email',
      });
    });
  });

  it('prevents duplicate in-flight admin OTP requests on rapid double-click', async () => {
    let resolveOtp;
    mockSignInWithOtp.mockImplementationOnce(
      () => new Promise((resolve) => { resolveOtp = resolve; })
    );
    const user = userEvent.setup();
    renderAdminLogin();

    await user.type(screen.getByLabelText(/Registered Admin Email/i), 'admin@example.com');
    const sendBtn = screen.getByRole('button', { name: /Send Admin OTP/i });

    fireEvent.click(sendBtn);
    fireEvent.click(sendBtn);

    expect(mockSignInWithOtp).toHaveBeenCalledTimes(1);
    expect(sendBtn).toBeDisabled();

    resolveOtp({ error: null });
    expect(await screen.findByLabelText(/8-Digit Verification Code/i)).toBeInTheDocument();
  });

  it('persists the 60-second resend cooldown across remounts and counts down', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { unmount } = renderAdminLogin();

      await user.type(screen.getByLabelText(/Registered Admin Email/i), 'admin@example.com');
      await user.click(screen.getByRole('button', { name: /Send Admin OTP/i }));

      expect(await screen.findByRole('button', { name: /Resend in 60s/i })).toBeDisabled();

      await vi.advanceTimersByTimeAsync(5000);
      unmount();

      renderAdminLogin();
      expect(screen.getByRole('button', { name: /Resend in 55s/i })).toBeDisabled();
      expect(mockSignInWithOtp).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('classifies over_email_send_rate_limit and does not auto-retry', async () => {
    mockSignInWithOtp.mockResolvedValueOnce({
      error: { code: 'over_email_send_rate_limit', message: 'email rate limit exceeded', status: 429 },
    });
    const user = userEvent.setup();
    renderAdminLogin();

    await user.type(screen.getByLabelText(/Registered Admin Email/i), 'admin@example.com');
    await user.click(screen.getByRole('button', { name: /Send Admin OTP/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Project-wide email sending limit reached temporarily/i
    );
    expect(mockSignInWithOtp).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Resend in/i })).toBeDisabled();
  });

  it('classifies over_request_rate_limit (per-IP) and enforces cooldown', async () => {
    mockSignInWithOtp.mockResolvedValueOnce({
      error: { code: 'over_request_rate_limit', message: 'Too many requests', status: 429 },
    });
    const user = userEvent.setup();
    renderAdminLogin();

    await user.type(screen.getByLabelText(/Registered Admin Email/i), 'admin@example.com');
    await user.click(screen.getByRole('button', { name: /Send Admin OTP/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Too many authentication requests were sent from your connection/i
    );
    expect(mockSignInWithOtp).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Resend in/i })).toBeDisabled();
  });
});
