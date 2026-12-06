import { AlertTriangle, RefreshCw } from 'lucide-react';
import { PrimaryButton } from './PrimaryButton';

export function ErrorState({
  message,
  onRetry,
  code,
}: {
  message: string;
  onRetry?: () => void;
  code?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-amber-400/20 bg-amber-500/5 py-12 px-6 text-center">
      <AlertTriangle className="h-10 w-10 text-amber-300" />
      <div>
        <p className="text-lg font-semibold text-ink">
          {code === 'AI_NOT_CONFIGURED' ? 'AI not configured yet' : 'Something went wrong'}
        </p>
        <p className="mt-1 max-w-md text-sm text-ink-muted">{message}</p>
      </div>
      {onRetry && (
        <PrimaryButton variant="secondary" onClick={onRetry}>
          <RefreshCw size={16} /> Try again
        </PrimaryButton>
      )}
    </div>
  );
}
