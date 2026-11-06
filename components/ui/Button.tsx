import React, { forwardRef } from 'react';
import { Spinner } from './Spinner';

export type ButtonVariant = 
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'danger'
  | 'ghost'
  | 'cyan';

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: 'btn-cta shadow-md hover:shadow-lg focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]',
  secondary: 'surface-elevated text-theme-primary border border-theme-subtle hover:border-theme-medium focus-visible:ring-2 focus-visible:ring-theme-primary/20',
  outline: 'bg-transparent text-theme-primary border border-theme-subtle hover:bg-[var(--bg-elevated)] hover:border-theme-medium',
  danger: 'badge-loss hover:bg-[var(--loss-tint)]/80 border border-[var(--loss-border)] active:scale-[0.98]',
  ghost: 'bg-transparent text-theme-secondary hover:text-theme-primary hover:bg-[var(--bg-elevated)]',
  cyan: 'badge-cyan hover:bg-[var(--cyan-tint)]/80 border border-[var(--cyan-border)] active:scale-[0.98]',
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'px-2.5 py-1 text-xs rounded-lg gap-1.5 font-medium',
  sm: 'px-3.5 py-1.5 text-xs rounded-xl gap-2 font-semibold',
  md: 'px-5 py-2.5 text-sm rounded-xl gap-2 font-bold',
  lg: 'px-7 py-3.5 text-base rounded-2xl gap-2.5 font-extrabold',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      icon,
      iconPosition = 'left',
      fullWidth = false,
      disabled,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;
    const resolvedLeftIcon = leftIcon || (iconPosition === 'left' ? icon : undefined);
    const resolvedRightIcon = rightIcon || (iconPosition === 'right' ? icon : undefined);

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center transition-all select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.98] ${
          variantStyles[variant]
        } ${sizeStyles[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Spinner
            size={size === 'lg' ? 'md' : size === 'sm' || size === 'xs' ? 'xs' : 'sm'}
            variant={variant === 'primary' ? 'primary' : 'profit'}
          />
        ) : (
          resolvedLeftIcon && <span className="shrink-0">{resolvedLeftIcon}</span>
        )}
        {children && <span>{children}</span>}
        {!isLoading && resolvedRightIcon && <span className="shrink-0">{resolvedRightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
