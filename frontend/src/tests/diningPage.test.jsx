import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { StoreContext } from '../Context/StoreContext';
import BookingInquiryForm from '../components/ui/BookingInquiryForm';
import { RESORT_INFO } from '../config/resortInfo';

vi.mock('axios');

const renderReservationForm = ({ token = '' } = {}) =>
  render(
    <StoreContext.Provider value={{ url: 'http://localhost:4000', token }}>
      <BookingInquiryForm />
    </StoreContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe('BookingInquiryForm — Dining Table Reservation Workflow', () => {
  it('validates required fields and prevents API calls on invalid input', async () => {
    const user = userEvent.setup();
    renderReservationForm();

    await user.click(screen.getByRole('button', { name: /Request Table Inquiry/i }));
    expect(await screen.findByText(/Please enter your full name/i)).toBeInTheDocument();
    expect(screen.getByText(/Please enter a valid 10–15 digit phone number/i)).toBeInTheDocument();
    expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions on rapid double-click and renders restaurant name from config', async () => {
    let resolvePost;
    axios.post.mockImplementationOnce(
      () => new Promise((resolve) => { resolvePost = resolve; })
    );
    const user = userEvent.setup();
    renderReservationForm({ token: 'sb-cust-token' });

    await user.type(screen.getByLabelText(/Full Name/i), 'Kabir Patel');
    await user.type(screen.getByLabelText(/Phone Number/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email Address/i), 'kabir@example.com');

    const submitBtn = screen.getByRole('button', { name: /Request Table Inquiry/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/reservations'),
      expect.objectContaining({
        name: 'Kabir Patel',
        email: 'kabir@example.com',
      }),
      { headers: { Authorization: 'Bearer sb-cust-token', token: 'sb-cust-token' } }
    );

    resolvePost({ data: { success: true, data: { _id: 'abc123456789' } } });

    expect(await screen.findByText(/Inquiry Received — Pending Confirmation/i)).toBeInTheDocument();
    expect(screen.getByText(RESORT_INFO.restaurantName)).toBeInTheDocument();
  });

  it('shows inline error alert when reservation submission fails', async () => {
    axios.post.mockRejectedValueOnce({
      response: { data: { message: 'Reservation desk temporarily busy.' } },
    });
    const user = userEvent.setup();
    renderReservationForm();

    await user.type(screen.getByLabelText(/Full Name/i), 'Kabir Patel');
    await user.type(screen.getByLabelText(/Phone Number/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email Address/i), 'kabir@example.com');
    await user.click(screen.getByRole('button', { name: /Request Table Inquiry/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Reservation desk temporarily busy/i);
    });
  });
});
