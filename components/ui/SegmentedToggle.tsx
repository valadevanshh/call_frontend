'use client';

import type { ReactNode } from 'react';

export type SegmentedToggleOption<T extends string> = {
  value: T;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
};

type SegmentedToggleProps<T extends string> = {
  value: T;
  onChange: (next: T) => void;
  options: SegmentedToggleOption<T>[];
  'aria-label'?: string;
  className?: string;
  /** Stretch options evenly across the track width. */
  fullWidth?: boolean;
};

const TRACK =
  'inline-flex gap-0.5 rounded-md border border-gray-200 bg-gray-50 p-0.5';
const ACTIVE =
  'bg-white text-[#009ef7] shadow-sm ring-1 ring-[#009ef7]/20';
const INACTIVE = 'text-gray-600 hover:bg-white/80 hover:text-gray-900';

export function SegmentedToggle<T extends string>({
  value,
  onChange,
  options,
  'aria-label': ariaLabel,
  className = '',
  fullWidth = false,
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`${TRACK} ${fullWidth ? 'flex w-full' : ''} ${className}`.trim()}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            disabled={opt.disabled}
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:py-1 ${
              fullWidth ? 'flex-1' : ''
            } ${active ? ACTIVE : INACTIVE}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Shared active/inactive classes for custom segmented buttons (icons, arrows, etc.). */
export const segmentedToggleButtonClass = (active: boolean, extra = '') =>
  `rounded px-2.5 py-1 text-xs font-medium transition-colors ${
    active ? ACTIVE : INACTIVE
  } ${extra}`.trim();

export const segmentedToggleTrackClass = TRACK;
