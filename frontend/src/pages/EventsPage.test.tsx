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

  it('converts calendar filters to the displayed IST day, independent of browser timezone', async () => {
    vi.spyOn(eventApi, 'list').mockResolvedValue([sampleEvent]);
    const search = vi.spyOn(eventApi, 'search').mockResolvedValue([]);
    renderPage();

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-01-15' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByRole('button', { name: /find events/i }));

    await screen.findByText('Nothing on this search (yet).');
    const params = search.mock.calls[0]?.[0];
    expect(params?.get('startDate')).toBe('2027-01-14T18:30:00.000Z');
    expect(params?.get('endDate')).toBe('2027-01-15T18:29:59.999Z');
  });

  it('clears a no-results search and restores the unfiltered event list', async () => {
    const list = vi.spyOn(eventApi, 'list').mockResolvedValue([sampleEvent]);
    vi.spyOn(eventApi, 'search').mockResolvedValue([]);
    renderPage();

    fireEvent.change(screen.getByLabelText('Search events'), { target: { value: 'nothing matches' } });
    fireEvent.click(screen.getByRole('button', { name: /find events/i }));
    expect(await screen.findByText('Nothing on this search (yet).')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(await screen.findByText('Sound in the Garden')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Search events')).toHaveValue('');
  });

  it('previews the selected quantity and confirms a real booking action', async () => {
    localStorage.setItem('evently.token', 'test-token');
    localStorage.setItem('evently.user', JSON.stringify({ id: 'user-1', name: 'Asha Rao', email: 'asha@example.test', role: 'USER' }));
    vi.spyOn(eventApi, 'list').mockResolvedValueOnce([sampleEvent]).mockResolvedValueOnce([{ ...sampleEvent, seatsAvailable: 10 }]);
    const book = vi.spyOn(eventApi, 'book').mockResolvedValue({ id: 'booking-1', totalPrice: 1000 });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /get tickets/i }));
    fireEvent.change(screen.getByLabelText('How many of you?'), { target: { value: '2' } });
    expect(screen.getByText('₹1,000.00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('2 tickets booked');
    expect(book).toHaveBeenCalledWith('event-1', 2);
  });
});
