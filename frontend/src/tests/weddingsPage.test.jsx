import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { StoreContext } from '../Context/StoreContext';
import WeddingEvents from '../components/WeddingEvents/WeddingEvents';

vi.mock('axios');

const renderWeddings = ({ token = 'sb-cust-token' } = {}) =>
  render(
    <MemoryRouter>
      <StoreContext.Provider value={{ url: 'http://localhost:4000', token }}>
        <WeddingEvents />
      </StoreContext.Provider>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe('WeddingEvents — Celebrations & Event Enquiry Workflow', () => {
  it('rejects past dates and invalid guest details without calling API', async () => {
    const user = userEvent.setup();
    renderWeddings();

    await user.type(screen.getByLabelText(/Full Name/i), 'Meera Nair');
    await user.type(screen.getByLabelText(/Phone Number/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email Address/i), 'meera@example.com');
    fireEvent.change(screen.getByLabelText(/Preferred Date/i), { target: { value: '2020-01-01' } });

    await user.click(screen.getByRole('button', { name: /Request Event Consultation/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/today or a future date/i);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions and shows success confirmation', async () => {
    let resolvePost;
    axios.post.mockImplementationOnce(
      () => new Promise((resolve) => { resolvePost = resolve; })
    );
    const user = userEvent.setup();
    renderWeddings();

    await user.type(screen.getByLabelText(/Full Name/i), 'Meera Nair');
    await user.type(screen.getByLabelText(/Phone Number/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email Address/i), 'meera@example.com');

    const submitBtn = screen.getByRole('button', { name: /Request Event Consultation/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/events/inquiries'),
      expect.objectContaining({
        name: 'Meera Nair',
        email: 'meera@example.com',
      }),
      { headers: { Authorization: 'Bearer sb-cust-token', token: 'sb-cust-token' } }
    );

    resolvePost({ data: { success: true } });
    expect(await screen.findByText(/Event Inquiry Received/i)).toBeInTheDocument();
  });

  it('displays inline error alert when API submission fails', async () => {
    axios.post.mockRejectedValueOnce({
      response: { data: { message: 'Events desk unavailable.' } },
    });
    const user = userEvent.setup();
    renderWeddings();

    await user.type(screen.getByLabelText(/Full Name/i), 'Meera Nair');
    await user.type(screen.getByLabelText(/Phone Number/i), '+919876543210');
    await user.type(screen.getByLabelText(/Email Address/i), 'meera@example.com');
    await user.click(screen.getByRole('button', { name: /Request Event Consultation/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Events desk unavailable/i);
    });
  });
});
