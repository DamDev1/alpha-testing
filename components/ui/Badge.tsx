import React from 'react';

export type BadgeVariant = 'profit' | 'cyan' | 'loss' | 'warning' | 'neutral' | 'outline';
export type BadgeSize = 'xs' | 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  pulse?: boolean;
  icon?: React.ReactNode;
}

const variantStyles: Record<BadgeVariant, string> = {
  profit: 'badge-profit',
  cyan: 'badge-cyan',
  loss: 'badge-loss',
  warning: 'badge-warning',
  neutral: 'surface-elevated text-theme-secondary border border-theme-subtle',
  outline: 'bg-transparent text-theme-muted border border-theme-subtle',
};

const pulseDotColors: Record<BadgeVariant, string> = {
  profit: 'bg-[var(--profit)]',
  cyan: 'bg-[var(--cyan)]',
  loss: 'bg-[var(--loss)]',
  warning: 'bg-[var(--warning)]',
  neutral: 'bg-theme-muted',
  outline: 'bg-theme-muted',
};

const sizeStyles: Record<BadgeSize, string> = {
  xs: 'px-2 py-0.5 text-[10px] rounded-md gap-1',
  sm: 'px-2.5 py-1 text-xs rounded-lg gap-1.5',
  md: 'px-3.5 py-1.5 text-xs rounded-xl gap-2 font-semibold',
};

export function Badge({
  variant = 'profit',
  size = 'sm',
  pulse = false,
  icon,
  className = '',
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center font-bold tracking-tight shrink-0 select-none ${
        variantStyles[variant]
      } ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${pulseDotColors[variant]}`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${pulseDotColors[variant]}`}
          />
        </span>
      )}
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
