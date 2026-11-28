import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import StoreContextProvider from '../Context/StoreContext';
import App from '../App';

vi.mock('axios');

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
  },
  {
    _id: '65f100000000000000000002',
    name: 'Veg Hakka Noodles',
    description: 'Wok-tossed vegetables and noodles.',
    price: 210,
    category: 'Noodles',
    image: 'noodles.png',
    available: true,
  },
];

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  axios.get.mockResolvedValue({ data: { success: true, data: MOCK_FOODS } });
  window.scrollTo = vi.fn();
});

const renderApp = (route = '/') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <StoreContextProvider>
        <App />
      </StoreContextProvider>
    </MemoryRouter>
  );

describe('THE UTOPIA RESORT — Royal Heritage Modernism Frontend', () => {
  it('renders editorial homepage with hero, all 5 room categories, and verified contact details', async () => {
    renderApp('/');
    expect(
      screen.getByRole('heading', { level: 1, name: /Where Heritage Meets Hospitality/i })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/THE UTOPIA RESORT/i).length).toBeGreaterThan(0);

    // All 5 verified room categories on homepage showcase
    expect(screen.getByRole('heading', { name: 'Suite Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Premier Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cottage Family Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Deluxe Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Interconnected Room' })).toBeInTheDocument();

    // Verified prototype banner and sample contact details
    expect(screen.getAllByText(/DEMO WEBSITE — Prototype for The Utopia Resort/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\+91 00000 00000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/demo@theutopiaresort\.example\.com/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/concierge-demo@theutopiaresort\.example\.com/).length).toBeGreaterThan(0);
  });

  it('loads pure vegetarian menu on /dining, filters by search, and persists cart', async () => {
    const user = userEvent.setup();
    renderApp('/dining');

    await waitFor(() => {
      expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
      expect(screen.getByText('Veg Hakka Noodles')).toBeInTheDocument();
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

  it('renders dedicated /contact page with structured info, action buttons, and accessible form', async () => {
    renderApp('/contact');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Visit or Reach Our Desk/i })).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Phone Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Your Message/i)).toBeInTheDocument();
  });

  it('renders dedicated /stay page with sample booking bar and demo stay inquiry form', async () => {
    renderApp('/stay');
    await waitFor(() => {
      expect(screen.getByText(/Request a Sample Stay Inquiry/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Guest Name/i)).toBeInTheDocument();
  });
});
