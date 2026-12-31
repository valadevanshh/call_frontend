'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const hindiLang = (text?: string | null) => (text && /[\u0900-\u097F]/.test(text) ? 'hi' : undefined);

const SIZES: Record<string, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-5xl',
};

export default function Modal({
  open,
  onClose,
  title,
  size = 'md',
  headerActions,
  fullScreenOnMobile = false,
  scrollBody = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  headerActions?: React.ReactNode;
  fullScreenOnMobile?: boolean;
  scrollBody?: boolean;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const node = dialogRef.current;
    const focusable = () =>
      [...(node?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])].filter(
        (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1,
      );
    const items = focusable();
    const firstField = items.find((el) => el.matches('input, select, textarea'));
    (firstField ?? items.find((el) => el.getAttribute('aria-label') !== 'Close') ?? items[0])?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      const firstItem = items[0]!;
      const lastItem = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === firstItem) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      lastFocus.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={
          'flex w-full flex-col bg-white shadow-xl sm:rounded-xl ' +
          (fullScreenOnMobile ? 'h-full sm:h-auto sm:max-h-[90vh] ' : 'max-h-[92vh] rounded-t-xl sm:max-h-[90vh] ') +
          (SIZES[size] || SIZES.md)
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <h2 id={titleId} lang={hindiLang(title)} className="truncate text-base font-semibold text-slate-900">
              {title}
            </h2>
            {headerActions}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className={scrollBody ? 'min-h-0 flex-1 overflow-y-auto p-5' : 'flex min-h-0 flex-1 flex-col overflow-hidden'}>
          {children}
        </div>
      </div>
    </div>
  );
}
