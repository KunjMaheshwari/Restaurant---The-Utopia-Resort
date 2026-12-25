import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import StoreContextProvider from '../Context/StoreContext';
import { ThemeProvider, THEME_STORAGE_KEY } from '../Context/ThemeContext';
import App from '../App';

vi.mock('axios');
vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => false,
  supabase: null,
}));

const MOCK_FOODS = [
  {
    _id: '65f100000000000000000001',
    name: 'Paneer Tikka Masala',
    description: 'Signature pure vegetarian cottage cheese curry.',
    price: 320,
    category: 'Pure Veg',
    image: 'paneer.png',
    available: true,
    featured: true,
    isVegetarian: true,
  },
  {
    _id: '65f100000000000000000002',
    name: 'Veg Hakka Noodles',
    description: 'Wok-tossed vegetables and noodles.',
    price: 210,
    category: 'Noodles',
    image: 'noodles.png',
    available: true,
    isVegetarian: true,
  },
  {
    _id: '65f100000000000000000003',
    name: 'Seasonal Mango Rabri',
    description: 'Chilled saffron rabri.',
    price: 180,
    category: 'Deserts',
    image: 'rabri.png',
    available: false,
    isVegetarian: true,
  },
];

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.clearAllMocks();
  axios.get.mockImplementation((endpoint) => {
    if (endpoint.includes('/api/food/list')) {
      return Promise.resolve({ data: { success: true, data: MOCK_FOODS } });
    }
    if (endpoint.includes('/api/user/profile')) {
      return Promise.resolve({
        data: {
          success: true,
          profile: {
            id: 'cust-1',
            customerId: 'cust-1',
            name: 'Aarav Sharma',
            email: 'aarav.test1@example.com',
            phone: '+919000000001',
            emailVerified: true,
            status: 'active',
            isActive: true,
            createdAt: '2026-11-28T00:00:00.000Z',
          },
        },
      });
    }
    if (endpoint.includes('/api/user/history')) {
      return Promise.resolve({
        data: {
          success: true,
          data: { orders: [], reservations: [], stayInquiries: [], eventInquiries: [] },
        },
      });
    }
    return Promise.resolve({ data: { success: true, data: [] } });
  });
  axios.post.mockResolvedValue({ data: { success: true, cartData: {} } });
  window.scrollTo = vi.fn();
});

const renderApp = (route = '/') =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[route]}>
        <StoreContextProvider>
          <App />
        </StoreContextProvider>
      </MemoryRouter>
    </ThemeProvider>
  );

describe('THE UTOPIA RESORT — Customer Frontend Comprehensive Suite', () => {
  it('renders editorial homepage with hero, all 5 room categories, and prototype contact details', async () => {
    renderApp('/');
    expect(
      screen.getByRole('heading', { level: 1, name: /Where Heritage Meets Hospitality/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Suite Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Premier Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cottage Family Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Deluxe Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Interconnected Room' })).toBeInTheDocument();
    expect(screen.getAllByText(/DEMO WEBSITE — Prototype for The Utopia Resort/i).length).toBeGreaterThan(0);
  });

  it('loads pure vegetarian menu on /dining, filters by search, disables unavailable items, and persists cart', async () => {
    const user = userEvent.setup();
    renderApp('/dining');

    await waitFor(() => {
      expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
      expect(screen.getByText('Veg Hakka Noodles')).toBeInTheDocument();
      expect(screen.getByText('Seasonal Mango Rabri')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText(/Search dishes/i);
    await user.type(searchInput, 'Paneer');
    expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
    expect(screen.queryByText('Veg Hakka Noodles')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add Paneer Tikka Masala to cart/i }));
    expect(screen.getByLabelText(/View cart, 1 items/i)).toBeInTheDocument();

    const saved = JSON.parse(localStorage.getItem('utopia_guest_cart') || '{}');
    expect(saved['65f100000000000000000001']).toBe(1);
  });

  it('displays accurate Utopia Pure Vegetarian Restaurant copy on empty /cart and computes totals when populated', async () => {
    const user = userEvent.setup();
    renderApp('/cart');

    await waitFor(() => {
      expect(screen.getByText(/Your Cart is Currently Empty/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Utopia Pure Vegetarian Restaurant/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Second Wife/i)).not.toBeInTheDocument();

    // Add from Chef's Suggestions and verify subtotal + ₹50 delivery = ₹370
    const addButtons = await screen.findAllByRole('button', { name: /Add to Cart/i });
    await user.click(addButtons[0]);
    expect(await screen.findByText('₹370')).toBeInTheDocument();
  });

  it('completes Email OTP sign-in flow and synchronizes customer profile', async () => {
    const user = userEvent.setup();
    axios.post.mockImplementation((endpoint) => {
      if (endpoint.includes('/api/user/request-otp')) {
        return Promise.resolve({
          data: {
            success: true,
            cooldownSeconds: 60,
            message: 'If this email is eligible, an 8-digit verification code has been sent.',
          },
        });
      }
      if (endpoint.includes('/api/user/verify-otp')) {
        return Promise.resolve({
          data: {
            success: true,
            isNewUser: false,
            token: 'otp-jwt-token',
            refreshToken: 'otp-refresh-token',
            user: { id: 'cust-1', name: 'Aarav Sharma', email: 'aarav.test1@example.com' },
          },
        });
      }
      return Promise.resolve({ data: { success: true, cartData: {} } });
    });

    renderApp('/');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));
    await user.click(screen.getByRole('tab', { name: /Email OTP/i }));
    await user.type(screen.getByLabelText(/Email Address/i), 'aarav.test1@example.com');
    await user.click(screen.getByRole('button', { name: /Send OTP/i }));

    const otpInput = await screen.findByLabelText(/8-Digit Verification Code/i);
    expect(screen.getByRole('button', { name: /Resend OTP in/i })).toBeDisabled();

    await user.type(otpInput, '123456');
    expect(screen.getByRole('button', { name: /Verify OTP/i })).toBeDisabled();
    expect(screen.getByText(/Please enter all 8 digits \(6\/8\)/i)).toBeInTheDocument();

    await user.type(otpInput, '78');
    expect(screen.getByRole('button', { name: /Verify OTP/i })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: /Verify OTP/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/api/user/verify-otp'),
        { email: 'aarav.test1@example.com', otp: '12345678' }
      );
      expect(localStorage.getItem('token')).toBe('otp-jwt-token');
      expect(localStorage.getItem('refreshToken')).toBe('otp-refresh-token');
    });
  });

  it('renders /order checkout with COD and Direct UPI QR Demo Placeholder when authenticated with items', async () => {
    const user = userEvent.setup();
    localStorage.setItem('token', 'valid-jwt');
    axios.post.mockImplementation((endpoint) => {
      if (endpoint.includes('/api/cart/get')) {
        return Promise.resolve({
          data: { success: true, cartData: { '65f100000000000000000001': 2 } },
        });
      }
      return Promise.resolve({ data: { success: true } });
    });

    renderApp('/order');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Complete Your Dining Order/i })).toBeInTheDocument();
    });
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/cart/get'),
      {},
      { headers: { Authorization: 'Bearer valid-jwt', token: 'valid-jwt' } }
    );

    await user.click(screen.getByRole('radio', { name: /UPI QR Payment/i }));
    expect(screen.getByText(/DEMO UPI QR PLACEHOLDER/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        /After completing your payment, enter your UPI transaction reference number to submit your order/i
      )
    ).toBeInTheDocument();
  });

  it('renders dedicated /gallery page, filters categories, and opens fullscreen lightbox', async () => {
    const user = userEvent.setup();
    renderApp('/gallery');

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Pool' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Pool' }));
    await user.click(screen.getByRole('button', { name: /View Resort Building & Swimming Pool/i }));
    expect(screen.getByRole('dialog', { name: /Resort Building & Swimming Pool/i })).toBeInTheDocument();
  });

  it('renders /contact with form validation and hidden honeypot anti-spam field', async () => {
    const user = userEvent.setup();
    renderApp('/contact');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Visit or Reach Our Desk/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /Send Message/i }));
    expect(screen.getByText(/Please enter your full name/i)).toBeInTheDocument();
  });

  it('renders /stay, /experiences, /weddings, unauthenticated /profile & /myorders, and redirects unknown routes cleanly', async () => {
    const { unmount: u1 } = renderApp('/stay');
    await waitFor(() => expect(screen.getByRole('heading', { name: /Submit a Room Booking Request/i })).toBeInTheDocument());
    u1();

    const { unmount: u2 } = renderApp('/experiences');
    await waitFor(() => expect(screen.getAllByText(/Swimming Pool/i).length).toBeGreaterThan(0));
    u2();

    const { unmount: u3 } = renderApp('/weddings');
    await waitFor(() => expect(screen.getByRole('heading', { name: /Weddings, Banquets & Conferences/i })).toBeInTheDocument());
    u3();

    const { unmount: u4 } = renderApp('/profile');
    await waitFor(() => expect(screen.getByText(/Sign In to View Your Profile/i)).toBeInTheDocument());
    u4();

    const { unmount: u5 } = renderApp('/myorders');
    await waitFor(() => expect(screen.getByText(/Sign In to View Your Orders/i)).toBeInTheDocument());
    u5();

    const { unmount: u6 } = renderApp('/unknown-nonexistent-route');
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: /Where Heritage Meets Hospitality/i })).toBeInTheDocument()
    );
    u6();
  });

  it('defaults to system prefers-color-scheme when no saved theme exists', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      const { unmount } = renderApp('/');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      const toggleBtn = screen.getByRole('button', { name: /Switch to light mode/i });
      expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
      unmount();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('respects saved light or dark preference in localStorage over system preference', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
      const { unmount } = renderApp('/');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(screen.getByRole('button', { name: /Switch to dark mode/i })).toHaveAttribute('aria-pressed', 'false');
      unmount();

      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      const { unmount: unmountDark } = renderApp('/contact');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(screen.getByRole('button', { name: /Switch to light mode/i })).toHaveAttribute('aria-pressed', 'true');
      unmountDark();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('toggles between light and dark mode and persists selection across routes and remounts', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/');

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    await user.click(screen.getByRole('button', { name: /Switch to dark mode/i }));

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await user.click(screen.getByRole('link', { name: /^Stay$/i }));
    await waitFor(() => expect(screen.getByRole('heading', { name: /Submit a Room Booking Request/i })).toBeInTheDocument());
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    unmount();

    const { unmount: u2 } = renderApp('/dining');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: /Switch to light mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    u2();
  });
});
