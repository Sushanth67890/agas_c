import { X, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PrimaryButton } from './PrimaryButton';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
        >
          <motion.div
            className="glass-strong w-full max-w-md rounded-2xl p-6"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="mb-4 flex items-start gap-3">
              {destructive && (
                <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-300" />
              )}
              <div>
                <h3 className="text-lg font-bold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{message}</p>
              </div>
              <button
                onClick={onCancel}
                className="ml-auto rounded-lg p-1.5 hover:bg-white/10"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex justify-end gap-3">
              <PrimaryButton variant="secondary" onClick={onCancel}>
                Cancel
              </PrimaryButton>
              <PrimaryButton
                variant={destructive ? 'danger' : 'primary'}
                onClick={onConfirm}
              >
                {confirmLabel}
              </PrimaryButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
