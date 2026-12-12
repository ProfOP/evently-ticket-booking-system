import type { ApiEnvelope, Booking, Event as EventRecord, User } from '../types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
const TOKEN_KEY = 'evently.token';
export class ApiError extends Error { constructor(message: string, public readonly status: number, public readonly code?: string) { super(message); } }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let response: Response;
  try { response = await fetch(`${API_URL}${path}`, { ...init, headers }); }
  catch { throw new ApiError('We could not reach Evently. Check your connection and try again.', 0); }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null) as ApiEnvelope<T> | null;
  if (!response.ok || !payload?.success) {
    if (response.status === 401 && token) { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem('evently.user'); window.dispatchEvent(new globalThis.Event('evently:logout')); }
    throw new ApiError(payload?.error?.message ?? 'Something went wrong. Please try again.', response.status, payload?.error?.code);
  }
  return payload.data;
}

export interface AuthResult { user: User; token: string }
export const authApi = {
  register: (input: { name: string; email: string; password: string }) => api<AuthResult>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  login: (input: { email: string; password: string }) => api<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
};
export const eventApi = {
  list: () => api<EventRecord[]>('/events'), manage: () => api<EventRecord[]>('/events/manage'), search: (params: URLSearchParams) => api<EventRecord[]>(`/events/search?${params.toString()}`),
  create: (input: Partial<EventRecord>) => api<EventRecord>('/events', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: Partial<EventRecord>) => api<EventRecord>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: string) => api<void>(`/events/${id}`, { method: 'DELETE' }),
  book: (id: string, tickets: number) => api<{ id: string; totalPrice: number }>(`/events/${id}/book`, { method: 'POST', body: JSON.stringify({ tickets }) }),
  addSeats: (id: string, seats: number) => api<EventRecord>(`/events/${id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) }),
};
export const bookingApi = { mine: () => api<Booking[]>('/bookings/me'), cancel: (id: string) => api<Booking>(`/bookings/${id}/cancel`, { method: 'POST' }) };
export const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount);
