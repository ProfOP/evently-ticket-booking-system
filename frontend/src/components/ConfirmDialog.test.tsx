import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';

afterEach(cleanup);

describe('ConfirmDialog', () => {
  it('focuses the safe action and closes on Escape', () => {
    const onClose = vi.fn();
    render(<ConfirmDialog title="Cancel this booking?" description="The seats will be returned." confirmLabel="Cancel booking" onConfirm={vi.fn()} onClose={onClose}/>);

    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('invokes the requested action from the explicit confirmation button', () => {
    const onConfirm = vi.fn();
    render(<ConfirmDialog title="Delete this event?" description="It will leave the roster." confirmLabel="Delete event" onConfirm={onConfirm} onClose={vi.fn()}/>);

    fireEvent.click(screen.getByRole('button', { name: /delete event/i }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('keeps keyboard focus inside the confirmation dialog', () => {
    render(<ConfirmDialog title="Cancel this booking?" description="The seats will be returned." confirmLabel="Cancel booking" onConfirm={vi.fn()} onClose={vi.fn()}/>);
    const firstAction = screen.getByRole('button', { name: 'Close confirmation' });
    const confirmAction = screen.getByRole('button', { name: /cancel booking/i });
    confirmAction.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(firstAction).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(confirmAction).toHaveFocus();
  });
});
