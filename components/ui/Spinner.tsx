import React from 'react';

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'profit' | 'cyan' | 'primary' | 'muted';
}

const sizeMap = {
  xs: 'w-3.5 h-3.5 border-[2px]',
  sm: 'w-4 h-4 border-[2px]',
  md: 'w-6 h-6 border-[2.5px]',
  lg: 'w-8 h-8 border-3',
};

const variantMap = {
  profit: 'border-[var(--profit-border)] border-t-[var(--profit)]',
  cyan: 'border-[var(--cyan-border)] border-t-[var(--cyan)]',
  primary: 'border-white/20 border-t-white',
  muted: 'border-theme-subtle border-t-theme-primary',
};

export function Spinner({
  size = 'md',
  variant = 'profit',
  className = '',
  ...props
}: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`rounded-full animate-spin shrink-0 ${sizeMap[size]} ${variantMap[variant]} ${className}`}
      {...props}
    />
  );
}
