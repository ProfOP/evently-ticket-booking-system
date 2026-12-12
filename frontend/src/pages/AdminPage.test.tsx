import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { eventApi } from '../services/api';
import type { Event } from '../types';
import { AdminPage } from './AdminPage';

const sampleEvent: Event = {
  id: 'event-1', eventCode: 'LIVE001', name: 'Sound in the Garden', venue: 'Garden Hall, Bengaluru',
  category: 'Concert', dateTime: '2027-01-15T18:30:00.000Z', ticketPrice: 500, currency: 'INR',
  seatsAvailable: 12, description: 'An evening of live music.',
};
const originalTimezone = process.env.TZ;

afterEach(() => { cleanup(); vi.restoreAllMocks(); process.env.TZ = originalTimezone; });

describe('AdminPage IST event editing', () => {
  it('shows and saves the event wall-clock time in IST even in a different browser timezone', async () => {
    process.env.TZ = 'America/Los_Angeles';
    vi.spyOn(eventApi, 'manage').mockResolvedValue([sampleEvent]);
    const update = vi.spyOn(eventApi, 'update').mockResolvedValue({ ...sampleEvent, dateTime: '2027-02-02T14:00:00.000Z' });
    render(<MemoryRouter><AdminPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Sound in the Garden' }));
    const dateInput = screen.getByLabelText('Date & time');
    expect(dateInput).toHaveValue('2027-01-16T00:00');
    fireEvent.change(dateInput, { target: { value: '2027-02-02T19:30' } });
    fireEvent.click(screen.getByRole('button', { name: /save event/i }));

    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0]?.[1].dateTime).toBe('2027-02-02T14:00:00.000Z');
  });
});
