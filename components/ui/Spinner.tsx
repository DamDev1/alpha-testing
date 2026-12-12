import React from 'react';

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'profit' | 'cyan' | 'primary' | 'muted';
}

const sizeMap = {
  xs: 'w-3.5 h-3.5 border-[2px]',
  sm: 'w-4 h-4 border-[2px]',
  md: 'w-6 h-6 border-[2.5px]',
  lg: 'w-8 h-8 border-[3px]',
};

const variantMap = {
  profit: 'border-[#DCECE3] border-t-[#0B5B37]',
  cyan: 'border-[#F3E4AE] border-t-[#F5B700]',
  primary: 'border-white/25 border-t-white',
  muted: 'border-[#E5DFD1] border-t-[#111614]',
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
