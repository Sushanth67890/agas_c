import { Loader2 } from 'lucide-react';

export function LoadingState({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-primary/30 blur-2xl animate-pulse-glow" />
        <Loader2 className="relative h-12 w-12 animate-spin text-primary-bright" />
      </div>
      <p className="text-lg font-semibold text-ink">{title}</p>
      {subtitle && <p className="max-w-md text-sm text-ink-muted">{subtitle}</p>}
    </div>
  );
}
