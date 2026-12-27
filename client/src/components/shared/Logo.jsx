import React from 'react';
import { cn } from '@/utils/cn';

export function Logo({ collapsed = false, className, size = 'md' }) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative flex items-center justify-center rounded-lg bg-accent text-white shadow-crimson shrink-0',
          iconSize
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z" />
          <path d="M12 8v8" />
          <path d="M8 10.5L12 13l4-2.5" />
        </svg>
      </div>
      {!collapsed && (
        <span className={cn('font-display font-bold tracking-tight text-text-primary', textSize)}>
          CreatorOS<span className="text-accent">.ai</span>
        </span>
      )}
    </div>
  );
}
