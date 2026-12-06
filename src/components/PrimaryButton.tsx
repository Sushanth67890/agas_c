import { ReactNode, ButtonHTMLAttributes } from 'react';

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  children: ReactNode;
}

export function PrimaryButton({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: PrimaryButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold min-h-[44px] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:opacity-40 disabled:cursor-not-allowed';
  const styles = {
    primary:
      'bg-gradient-to-r from-primary to-primary-dim text-white hover:brightness-110 shadow-lg shadow-primary/25 hover:shadow-primary/40',
    secondary:
      'bg-white/5 text-ink border border-white/15 hover:bg-white/10 hover:border-white/25',
    ghost: 'text-ink-muted hover:text-ink hover:bg-white/5',
    danger:
      'bg-red-500/15 text-red-300 border border-red-400/30 hover:bg-red-500/25',
  }[variant];
  return (
    <button className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}
