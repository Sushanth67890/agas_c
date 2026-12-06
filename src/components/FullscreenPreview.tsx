import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';

export function FullscreenPreview({
  url,
  caption,
  open,
  onClose,
}: {
  url: string | null;
  caption: string;
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && url && (
        <motion.div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/95 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-lg bg-white/10 p-2.5 hover:bg-white/20"
            aria-label="Close preview"
          >
            <X size={22} />
          </button>
          <motion.img
            src={url}
            alt={caption}
            className="max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl"
            initial={{ scale: 0.92 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.92 }}
            onClick={(e) => e.stopPropagation()}
          />
          <p className="mt-4 text-sm text-ink-muted">{caption}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
