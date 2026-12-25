import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { StoreContext } from '../Context/StoreContext';
import StayPage from '../pages/Stay/StayPage';

vi.mock('axios');

const renderStay = ({ token = 'sb-cust-token', openLogin = vi.fn() } = {}) =>
  render(
    <MemoryRouter>
      <StoreContext.Provider
        value={{
          url: 'http://localhost:4000',
          token,
          userProfile: null,
        }}
      >
        <StayPage openLogin={openLogin} />
      </StoreContext.Provider>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe('StayPage — Accommodation Showcase & Booking Request Workflow', () => {
  it('renders all 5 verified room categories and their enquiry CTAs', () => {
    renderStay();
    for (const room of [
      'Suite Room',
      'Premier Room',
      'Cottage Family Room',
      'Deluxe Room',
      'Interconnected Room',
    ]) {
      expect(screen.getByRole('heading', { name: room })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: new RegExp(`Request ${room}`, 'i') })).toBeInTheDocument();
    }
  });

  it('rejects invalid check-out date (equal to or before check-in) without calling API', async () => {
    const user = userEvent.setup();
    renderStay();

    await user.type(screen.getByLabelText(/Guest Full Name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/Phone/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email/i), 'aarav@example.com');

    const checkIn = screen.getByLabelText(/Check-In \*/i);
    const checkOut = screen.getByLabelText(/Check-Out \*/i);
    fireEvent.change(checkOut, { target: { value: checkIn.value } });

    await user.click(screen.getByRole('button', { name: /Submit Booking Request/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Check-out date must be after the check-in date/i
    );
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('rejects past check-in dates without calling API', async () => {
    const user = userEvent.setup();
    renderStay();

    await user.type(screen.getByLabelText(/Guest Full Name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/Phone/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email/i), 'aarav@example.com');
    fireEvent.change(screen.getByLabelText(/Check-In \*/i), { target: { value: '2020-01-01' } });

    await user.click(screen.getByRole('button', { name: /Submit Booking Request/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Check-in date must be today or a future date/i
    );
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions and shows Pending Confirmation receipt on success', async () => {
    let resolvePost;
    axios.post.mockImplementationOnce(
      () => new Promise((resolve) => { resolvePost = resolve; })
    );
    const user = userEvent.setup();
    renderStay();

    await user.type(screen.getByLabelText(/Guest Full Name/i), 'Riya Verma');
    await user.type(screen.getByLabelText(/Phone/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email/i), 'riya@example.com');

    const submitBtn = screen.getByRole('button', { name: /Submit Booking Request/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/room-bookings'),
      expect.objectContaining({
        customerName: 'Riya Verma',
        email: 'riya@example.com',
        roomCategory: 'Suite Room',
      }),
      { headers: { Authorization: 'Bearer sb-cust-token', token: 'sb-cust-token' } }
    );

    resolvePost({
      data: {
        success: true,
        data: {
          bookingReference: 'UTR-RB-2026-TEST',
          roomCategory: 'Suite Room',
          numberOfRooms: 1,
          checkIn: '2027-01-10',
          checkOut: '2027-01-12',
          nights: 2,
          bookingStatus: 'Pending',
          paymentStatus: 'Pending',
        },
      },
    });

    expect(await screen.findByText(/UTR-RB-2026-TEST/)).toBeInTheDocument();
    expect(screen.getByText(/Booking Request Received — Pending Confirmation/i)).toBeInTheDocument();
  });

  it('displays an inline error alert when the backend API fails', async () => {
    axios.post.mockRejectedValueOnce({
      response: { data: { message: 'Temporary booking service issue.' } },
    });
    const user = userEvent.setup();
    renderStay();

    await user.type(screen.getByLabelText(/Guest Full Name/i), 'Riya Verma');
    await user.type(screen.getByLabelText(/Phone/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email/i), 'riya@example.com');
    await user.click(screen.getByRole('button', { name: /Submit Booking Request/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Temporary booking service issue/i);
    });
  });
});
