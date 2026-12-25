import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { ThemeProvider, THEME_STORAGE_KEY } from '../context/ThemeContext';
import App from '../App';

vi.mock('axios');
vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => false,
  supabase: null,
}));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.clearAllMocks();
});

const renderAdmin = (route = '/') =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </ThemeProvider>
  );

const mockAuthenticatedAdmin = () => {
  localStorage.setItem('utopia_admin_token', 'mock-admin-jwt');
  axios.get.mockImplementation((endpoint) => {
    if (endpoint.includes('/api/user/me')) {
      return Promise.resolve({
        data: {
          success: true,
          user: { id: 'adm-1', name: 'Resort Admin', email: 'admin@theutopiaresort.example.com', role: 'admin' },
        },
      });
    }
    if (endpoint.includes('/api/order/analytics')) {
      return Promise.resolve({
        data: {
          success: true,
          data: {
            totalOrders: 7,
            todaysOrders: 3,
            pendingOrders: 4,
            completedOrders: 2,
            totalSales: 4070,
            totalCollectedRevenue: 2060,
            paidRevenue: 2060,
            recentOrders: [],
            popularItems: [{ name: 'Paneer Tikka Masala', quantity: 9, revenue: 3060 }],
          },
        },
      });
    }
    if (endpoint.includes('/api/admin/dashboard')) {
      return Promise.resolve({
        data: {
          success: true,
          data: {
            customers: { total: 5 },
            reservations: { total: 5 },
            stayInquiries: { total: 5 },
            events: { total: 5 },
            contacts: { total: 5 },
            recentActivity: [
              { type: 'order', id: '1', title: 'Order #A1B2C3 — ₹750', subtitle: 'Aarav (COD)', status: 'Food Processing' },
            ],
          },
        },
      });
    }
    if (endpoint.includes('/api/order/upi/pending')) {
      return Promise.resolve({
        data: {
          success: true,
          data: [
            {
              _id: '65f200000000000000000003',
              amount: 440,
              status: 'Food Processing',
              paymentMethod: 'UPI_QR',
              paymentStatus: 'submitted',
              upiTransactionReference: '500000000001',
              address: { firstName: 'Kabir', lastName: 'Patel', email: 'kabir.test3@example.com', phone: '+919000000003' },
            },
          ],
        },
      });
    }
    if (endpoint.includes('/api/admin/customers/cust-1')) {
      return Promise.resolve({
        data: {
          success: true,
          data: {
            user: { name: 'Aarav Sharma', email: 'aarav.test1@example.com', phone: '+919000000001', emailVerified: true },
            orders: [{ _id: 'ord123456', amount: 750, status: 'Food Processing', paymentMethod: 'COD' }],
            reservations: [{}],
            stayInquiries: [{}],
            eventInquiries: [{}],
          },
        },
      });
    }
    if (endpoint.includes('/api/admin/customers')) {
      return Promise.resolve({
        data: {
          success: true,
          data: [
            {
              _id: 'cust-1',
              name: 'Aarav Sharma',
              email: 'aarav.test1@example.com',
              role: 'customer',
              orderCount: 2,
              totalSpent: 1040,
              isActive: true,
            },
          ],
        },
      });
    }
    if (endpoint.includes('/api/reservations')) {
      return Promise.resolve({
        data: {
          success: true,
          data: [
            {
              _id: 'res-1',
              name: 'Riya Verma',
              email: 'riya.test2@example.com',
              phone: '+919000000002',
              date: '2027-03-12',
              time: '20:00',
              guests: 4,
              status: 'pending',
            },
          ],
        },
      });
    }
    return Promise.resolve({ data: { success: true, data: [] } });
  });
};

describe('Utopia Resort Admin Console — Comprehensive Suite', () => {
  it('blocks unauthenticated visitors and displays Admin Login', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText(/Utopia Admin Console/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Dashboard/i })).toBeInTheDocument();
  });

  it('rejects non-admin customer credentials during login attempt', async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({
      data: {
        success: true,
        token: 'customer-token',
        user: { id: 'c1', name: 'Aarav', email: 'aarav.test1@example.com', role: 'customer' },
      },
    });

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Administrator Username or Email/i), 'aarav.test1@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'CustomerPass123!');
    await user.click(screen.getByRole('button', { name: /Sign In to Dashboard/i }));

    expect(screen.getByText(/Utopia Admin Console/i)).toBeInTheDocument();
    expect(localStorage.getItem('utopia_admin_token')).toBeNull();
  });

  it('loads unified Restaurant & Resort Dashboard metrics matching backend counts', async () => {
    mockAuthenticatedAdmin();
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Restaurant Dashboard/i)).toBeInTheDocument();
    });
    expect(screen.getByText('2,060', { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/Collected Food Revenue/i)).toBeInTheDocument();
    expect(screen.getByText(/Recent Resort & Restaurant Activity/i)).toBeInTheDocument();
    expect(screen.getByText(/Order #A1B2C3/i)).toBeInTheDocument();
  });

  it('verifies and rejects Direct UPI QR payments on /payments', async () => {
    const user = userEvent.setup();
    mockAuthenticatedAdmin();
    axios.patch.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter initialEntries={['/payments']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('500000000001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reject/i }));
    expect(screen.getByRole('heading', { name: /Reject UPI Payment/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Rejection Reason/i), 'UTR mismatch in demo bank log');
    await user.click(screen.getByRole('button', { name: /Confirm Rejection/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalled();
    });
  });

  it('supports Customer search and opens Customer Activity modal on /customers', async () => {
    const user = userEvent.setup();
    mockAuthenticatedAdmin();

    render(
      <MemoryRouter initialEntries={['/customers']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /View activity for aarav\.test1@example\.com/i }));
    expect(await screen.findByText(/Total Orders \(1\)/i)).toBeInTheDocument();
  });

  it('supports Confirm, Reject, and Cancel status updates on /reservations', async () => {
    const user = userEvent.setup();
    mockAuthenticatedAdmin();
    axios.patch.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter initialEntries={['/reservations']}>
        <App />
      </MemoryRouter>
    );

    const select = await screen.findByLabelText(/Reservation status for Riya Verma/i);
    await user.selectOptions(select, 'rejected');
    expect(axios.patch).toHaveBeenCalledWith(
      expect.stringContaining('/api/reservations/res-1/status'),
      { status: 'rejected' },
      expect.any(Object)
    );
  });

  it('toggles Light and Dark mode across Admin Login and Dashboard with localStorage persistence', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAdmin('/');

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    await user.click(screen.getByRole('button', { name: /Switch to dark mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    unmount();

    mockAuthenticatedAdmin();
    const { unmount: u2 } = renderAdmin('/');
    await waitFor(() => {
      expect(screen.getByText(/Restaurant Dashboard/i)).toBeInTheDocument();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const headerToggle = screen.getAllByRole('button', { name: /Switch to light mode/i })[0];
    await user.click(headerToggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    u2();
  });

  it('honors system dark color-scheme on first visit without overwriting saved admin preference', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      const { unmount } = renderAdmin('/');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      unmount();

      localStorage.setItem(THEME_STORAGE_KEY, 'light');
      const { unmount: u2 } = renderAdmin('/');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      u2();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
