import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function BottomSheet({ open, onClose, title, subtitle, children }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] touch-none"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md bg-surface rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden animate-slide-up">
        <div className="w-9 h-1 bg-border rounded-md mx-auto mt-2.5 sm:hidden shrink-0" />
        <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2.5 border-b border-border shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-ink truncate">{title}</h2>
            {subtitle && <p className="text-[11px] text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          <IconButton variant="secondary" size="sm" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </IconButton>
        </div>
        <div className="p-4 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y">
          {children}
        </div>
      </div>
    </div>
  );
}
