import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.kind === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="no-print fixed right-4 bottom-4 z-50 max-w-sm"
    >
      <div
        className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
          isError
            ? 'border-missing bg-[#450a0a] text-white'
            : 'border-brand bg-brand text-white'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-[#fca5a5]" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#b5df9c]" aria-hidden="true" />
        )}
        <span className="flex-1 leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-0.5 text-white/75 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
