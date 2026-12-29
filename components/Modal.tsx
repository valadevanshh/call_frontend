'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4" onClick={onClose}>
      <div
        className={
          'flex w-full flex-col bg-white shadow-xl ' +
          (fullScreenOnMobile ? 'h-full sm:h-auto sm:max-h-[90vh] ' : 'max-h-[90vh] ') +
          (SIZES[size] || SIZES.md)
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="truncate text-base font-semibold text-gray-900">{title}</h2>
            {headerActions}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-gray-500 hover:bg-gray-100 hover:text-gray-800"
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
