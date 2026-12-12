import { useEffect, useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ title, description, confirmLabel, busy = false, onConfirm, onClose }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
      if (event.key === 'Tab') {
        const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!buttons?.length) return;
        const first = buttons[0]; const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); previouslyFocused?.focus(); };
  }, [busy, onClose]);

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section ref={dialogRef} className="dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
      <button className="dialog-close" onClick={onClose} aria-label="Close confirmation" disabled={busy}><X size={19}/></button>
      <div className="eyebrow"><span className="eyebrow-line"/>PLEASE CONFIRM</div>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-description" className="dialog-subtitle">{description}</p>
      <div className="dialog-actions">
        <button ref={cancelRef} className="button button-outline" onClick={onClose} disabled={busy}>Keep it</button>
        <button className="button button-cancel" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : <>{confirmLabel} <ArrowRight size={16}/></>}</button>
      </div>
    </section>
  </div>;
}
