import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, money } from './api';

describe('frontend API client', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

  it('formats INR values for the event cards and booking summary', () => {
    expect(money(499)).toBe('₹499.00');
    expect(money(998.5)).toBe('₹998.50');
  });

  it('sends the bearer token and reports API validation errors', async () => {
    localStorage.setItem('evently.token', 'test-token');
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ success: false, error: { code: 'INSUFFICIENT_SEATS', message: 'Only 1 seat is available.' } }), { status: 409 }));
    await expect(api('/events/example/book', { method: 'POST', body: JSON.stringify({ tickets: 2 }) })).rejects.toMatchObject({ status: 409, code: 'INSUFFICIENT_SEATS' } satisfies Partial<ApiError>);
    expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer test-token');
  });

  it('accepts successful no-content responses such as event deletion', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api<void>('/events/example', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
