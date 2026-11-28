import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import App from '../App';

vi.mock('axios');

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('Utopia Resort Admin Console', () => {
  it('blocks unauthenticated visitors and displays Admin Login', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText(/Utopia Admin Console/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Dashboard/i })).toBeInTheDocument();
  });

  it('signs in administrator and loads live operational metrics', async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({
      data: {
        success: true,
        token: 'mock-admin-jwt',
        user: { id: '1', name: 'Resort Admin', email: 'admin@theutopiaresort.com', role: 'admin' },
      },
    });
    axios.get.mockImplementation((endpoint) => {
      if (endpoint.includes('/api/user/me')) {
        return Promise.resolve({
          data: {
            success: true,
            user: { id: '1', name: 'Resort Admin', email: 'admin@theutopiaresort.com', role: 'admin' },
          },
        });
      }
      return Promise.resolve({
        data: {
          success: true,
          data: {
            totalOrders: 14,
            todaysOrders: 3,
            pendingOrders: 2,
            completedOrders: 12,
            totalSales: 9850,
            recentOrders: [],
            popularItems: [{ name: 'Paneer Tikka Masala', quantity: 9, revenue: 2880 }],
          },
        },
      });
    });

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Administrator Email/i), 'admin@theutopiaresort.com');
    await user.type(screen.getByLabelText(/Password/i), 'AdminPass123!');
    await user.click(screen.getByRole('button', { name: /Sign In to Dashboard/i }));

    await waitFor(() => {
      expect(screen.getByText(/Restaurant Dashboard/i)).toBeInTheDocument();
      expect(screen.getByText('14')).toBeInTheDocument();
      expect(screen.getByText(/Paneer Tikka Masala/i)).toBeInTheDocument();
    });
  });
});
