import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { StoreContext } from '../Context/StoreContext';
import LoginPopup from '../components/LoginPopup/LoginPopup';

const mockSignInWithOtp = vi.fn();
const mockVerifyOtp = vi.fn();

vi.mock('axios');
vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => true,
  supabase: {
    auth: {
      signInWithOtp: (...args) => mockSignInWithOtp(...args),
      verifyOtp: (...args) => mockVerifyOtp(...args),
    },
  },
}));

const renderPopup = () => {
  const setShowLogin = vi.fn();
  const setToken = vi.fn();
  const syncAndLoadCartOnLogin = vi.fn().mockResolvedValue(undefined);
  const fetchUserProfile = vi.fn().mockResolvedValue(undefined);

  render(
    <StoreContext.Provider
      value={{
        setToken,
        url: 'http://localhost:4000',
        syncAndLoadCartOnLogin,
        fetchUserProfile,
      }}
    >
      <LoginPopup setShowLogin={setShowLogin} initialMode="otp" />
    </StoreContext.Provider>
  );

  return { setShowLogin, setToken, syncAndLoadCartOnLogin, fetchUserProfile };
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  mockSignInWithOtp.mockResolvedValue({ error: null });
  mockVerifyOtp.mockResolvedValue({
    data: { session: { access_token: 'sb-access-token', refresh_token: 'sb-refresh-token' } },
    error: null,
  });
  axios.post.mockResolvedValue({ data: { success: true } });
});

describe('Customer Supabase 8-digit Email OTP flow', () => {
  it('accepts an 8-digit OTP, rejects fewer digits and non-numeric input, and calls verifyOtp unmodified', async () => {
    const user = userEvent.setup();
    const { setToken, setShowLogin } = renderPopup();

    await user.type(screen.getByLabelText(/Email Address/i), 'guest@example.com');
    await user.click(screen.getByRole('button', { name: /Send OTP/i }));

    const otpInput = await screen.findByLabelText(/8-Digit Verification Code/i);
    expect(otpInput).toHaveAttribute('maxLength', '8');
    expect(otpInput).toHaveAttribute('autoComplete', 'one-time-code');
    expect(otpInput).toHaveAttribute('inputMode', 'numeric');

    const submitBtn = screen.getByRole('button', { name: /Verify OTP/i });
    expect(submitBtn).toBeDisabled();

    // Non-numeric characters are stripped
    await user.type(otpInput, '12ab34');
    expect(otpInput).toHaveValue('1234');
    expect(submitBtn).toBeDisabled();
    expect(screen.getByText(/Please enter all 8 digits \(4\/8\)/i)).toBeInTheDocument();

    // Complete 8 digits enables submit
    await user.type(otpInput, '56789');
    expect(otpInput).toHaveValue('12345678');
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockVerifyOtp).toHaveBeenCalledWith({
        email: 'guest@example.com',
        token: '12345678',
        type: 'email',
      });
      expect(setToken).toHaveBeenCalledWith('sb-access-token');
      expect(setShowLogin).toHaveBeenCalledWith(false);
    });
  });

  it('supports pasting an 8-digit OTP with whitespace or dashes', async () => {
    const user = userEvent.setup();
    renderPopup();

    await user.type(screen.getByLabelText(/Email Address/i), 'paste@example.com');
    await user.click(screen.getByRole('button', { name: /Send OTP/i }));

    const otpInput = await screen.findByLabelText(/8-Digit Verification Code/i);
    fireEvent.paste(otpInput, {
      clipboardData: { getData: () => '8765-4321' },
    });

    expect(otpInput).toHaveValue('87654321');
    const submitBtn = screen.getByRole('button', { name: /Verify OTP/i });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockVerifyOtp).toHaveBeenCalledWith({
        email: 'paste@example.com',
        token: '87654321',
        type: 'email',
      });
    });
  });

  it('prevents duplicate in-flight OTP requests on rapid double-click', async () => {
    let resolveOtp;
    mockSignInWithOtp.mockImplementationOnce(
      () => new Promise((resolve) => { resolveOtp = resolve; })
    );
    const user = userEvent.setup();
    renderPopup();

    await user.type(screen.getByLabelText(/Email Address/i), 'double@example.com');
    const sendBtn = screen.getByRole('button', { name: /Send OTP/i });

    // Trigger two rapid form submissions before React re-renders disabled state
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
      const { unmount } = render(
        <StoreContext.Provider
          value={{
            setToken: vi.fn(),
            url: 'http://localhost:4000',
            syncAndLoadCartOnLogin: vi.fn().mockResolvedValue(undefined),
            fetchUserProfile: vi.fn().mockResolvedValue(undefined),
          }}
        >
          <LoginPopup setShowLogin={vi.fn()} initialMode="otp" />
        </StoreContext.Provider>
      );

      await user.type(screen.getByLabelText(/Email Address/i), 'cool@example.com');
      await user.click(screen.getByRole('button', { name: /Send OTP/i }));

      expect(await screen.findByRole('button', { name: /Resend OTP in 60s/i })).toBeDisabled();

      // Advance 5 seconds and remount
      await vi.advanceTimersByTimeAsync(5000);
      unmount();

      renderPopup();
      const sendBtn = screen.getByRole('button', { name: /Resend available in 55s/i });
      expect(sendBtn).toBeDisabled();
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
    renderPopup();

    await user.type(screen.getByLabelText(/Email Address/i), 'limit@example.com');
    await user.click(screen.getByRole('button', { name: /Send OTP/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /email sending limit for this app has been reached temporarily/i
    );
    expect(mockSignInWithOtp).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Resend available in/i })).toBeDisabled();
  });

  it('classifies over_request_rate_limit (per-IP) and enforces cooldown', async () => {
    mockSignInWithOtp.mockResolvedValueOnce({
      error: { code: 'over_request_rate_limit', message: 'Too many requests', status: 429 },
    });
    const user = userEvent.setup();
    renderPopup();

    await user.type(screen.getByLabelText(/Email Address/i), 'ip@example.com');
    await user.click(screen.getByRole('button', { name: /Send OTP/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Too many authentication requests were sent from your connection/i
    );
    expect(mockSignInWithOtp).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Resend available in/i })).toBeDisabled();
  });
});
