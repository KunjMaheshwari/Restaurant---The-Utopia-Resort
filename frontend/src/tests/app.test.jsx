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
});

const renderApp = (route = '/') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <StoreContextProvider>
        <App />
      </StoreContextProvider>
    </MemoryRouter>
  );

describe('THE UTOPIA RESORT Customer Website', () => {
  it('renders official brand, hero, all 5 room categories, and verified contact details', async () => {
    renderApp('/');
    expect(screen.getByText(/Experience the Royal Essence of Hospitality/i)).toBeInTheDocument();
    expect(screen.getAllByText(/THE UTOPIA RESORT/i).length).toBeGreaterThan(0);

    // All 5 verified room categories
    expect(screen.getByRole('heading', { name: 'Suite Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Premier Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cottage Family Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Deluxe Room' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Interconnected Room' })).toBeInTheDocument();

    // Verified official contact & ResAvenue booking link
    expect(screen.getAllByText(/\+91-8982249102/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/utopiasanchi@gmail\.com/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/vijaykulsanchi@gmail\.com/).length).toBeGreaterThan(0);
  });

  it('loads menu from API, filters by search, and updates cart count', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await waitFor(() => {
      expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
      expect(screen.getByText('Veg Hakka Noodles')).toBeInTheDocument();
    });

    // Search filtering
    const searchInput = screen.getByLabelText(/Search dishes/i);
    await user.type(searchInput, 'Paneer');
    expect(screen.getByText('Paneer Tikka Masala')).toBeInTheDocument();
    expect(screen.queryByText('Veg Hakka Noodles')).not.toBeInTheDocument();

    // Add to cart
    await user.click(screen.getByRole('button', { name: /Add Paneer Tikka Masala to cart/i }));
    expect(screen.getByLabelText(/View cart, 1 items/i)).toBeInTheDocument();

    // Persisted to localStorage
    const saved = JSON.parse(localStorage.getItem('utopia_guest_cart') || '{}');
    expect(saved['65f100000000000000000001']).toBe(1);
  });

  it('filters gallery categories and opens fullscreen lightbox', async () => {
    const user = userEvent.setup();
    renderApp('/');

    const poolTab = screen.getByRole('tab', { name: 'Pool' });
    await user.click(poolTab);
    expect(screen.getByRole('button', { name: /View Outdoor Swimming Pool/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /View Outdoor Swimming Pool/i }));
    expect(screen.getByRole('dialog', { name: /Outdoor Swimming Pool/i })).toBeInTheDocument();
  });
});
