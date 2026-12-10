import { CheckIcon, CrossIcon } from './icons';

export interface ToastState {
  kind: 'ok' | 'error';
  text: string;
}

/** Simple visual save feedback. Only 'ok' after the platform reported success. */
export function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  return (
    <div className={`toast ${toast.kind === 'error' ? 'error' : ''}`} role="status" aria-live="polite">
      <span className="badge">{toast.kind === 'ok' ? <CheckIcon /> : <CrossIcon />}</span>
      {toast.text}
    </div>
  );
}
