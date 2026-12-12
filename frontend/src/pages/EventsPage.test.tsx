import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ApiError, eventApi } from '../services/api';
import type { Event } from '../types';
import { EventsPage } from './EventsPage';

const sampleEvent: Event = {
  id: 'event-1', eventCode: 'LIVE001', name: 'Sound in the Garden', venue: 'Garden Hall, Bengaluru',
  category: 'Concert', dateTime: '2027-01-15T12:30:00.000Z', ticketPrice: 500, currency: 'INR',
  seatsAvailable: 12, description: 'An evening of live music.',
};

function renderPage() {
  return render(<MemoryRouter><AuthProvider><EventsPage /></AuthProvider></MemoryRouter>);
}

describe('EventsPage request states', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

  it('shows a connectivity error without presenting a failed request as an empty event list, then retries', async () => {
    const list = vi.spyOn(eventApi, 'list')
      .mockRejectedValueOnce(new ApiError('We could not reach Evently. Check your connection and try again.', 0))
      .mockResolvedValueOnce([sampleEvent]);

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('offline or unreachable');
    expect(screen.queryByText('0 events to explore')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('Sound in the Garden')).toBeInTheDocument();
    expect(screen.getByText('1 event to explore')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('keeps a successful empty response distinct from a server failure', async () => {
    vi.spyOn(eventApi, 'list').mockRejectedValueOnce(new ApiError('Database temporarily unavailable.', 500));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('having trouble right now');
    expect(screen.queryByText('0 events to explore')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeEnabled());
  });

  it('shows the genuine empty state only after a successful empty response', async () => {
    vi.spyOn(eventApi, 'list').mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText('The calendar is taking a breath.')).toBeInTheDocument();
    expect(screen.getByText('0 events to explore')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
