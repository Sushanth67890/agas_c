import { X, ChevronUp, ChevronDown, Trash2, RotateCw, ImageIcon, Maximize2, Download, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import type { Scene } from '@/types/story';
import { GlassPanel } from './GlassPanel';
import { PrimaryButton } from './PrimaryButton';

interface SceneCardProps {
  scene: Scene;
  total: number;
  imageUrl: string | null;
  isSample: boolean;
  onEdit: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  onRegenerate: () => void;
  onPreview: () => void;
  regenerating: boolean;
}

export function SceneCard({
  scene,
  total,
  imageUrl,
  isSample,
  onEdit,
  onMove,
  onDelete,
  onRegenerate,
  onPreview,
  regenerating,
}: SceneCardProps) {
  return (
    <GlassPanel className="flex h-full flex-col overflow-hidden">
      <div
        className="relative aspect-video w-full bg-gradient-to-br from-primary/20 via-surface to-cyan-accent/10"
        onClick={onPreview}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onPreview()}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={`Scene ${scene.sequence}: ${scene.title}`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <ImageIcon className="h-8 w-8 text-ink-muted/40" />
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-bold text-white">
          Scene {scene.sequence}
        </span>
        {isSample && (
          <span className="absolute right-2 top-2 rounded-md bg-amber-500/80 px-2 py-0.5 text-[10px] font-bold text-white">
            Sample image
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-semibold text-ink">{scene.title}</h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
          {scene.description || scene.narration || 'No description yet.'}
        </p>
        <p className="text-[11px] text-ink-muted/70">
          {scene.location} · {scene.timeOfDay} · {scene.durationSeconds}s · {scene.cameraFraming}
        </p>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
          <button
            onClick={onEdit}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10"
            aria-label={`Edit scene ${scene.sequence}`}
          >
            <Plus size={12} className="rotate-45" /> Edit
          </button>
          <button
            onClick={onPreview}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10"
            aria-label={`Preview scene ${scene.sequence}`}
          >
            <Maximize2 size={12} /> Preview
          </button>
          <button
            onClick={onRegenerate}
            disabled={regenerating}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10 disabled:opacity-40"
            aria-label={`Regenerate scene ${scene.sequence}`}
          >
            <RotateCw size={12} className={regenerating ? 'animate-spin' : ''} /> Regenerate
          </button>
          <button
            onClick={() => onMove(-1)}
            disabled={scene.sequence <= 1}
            className="rounded-lg bg-white/5 p-1.5 text-ink hover:bg-white/10 disabled:opacity-30"
            aria-label="Move scene up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            onClick={() => onMove(1)}
            disabled={scene.sequence >= total}
            className="rounded-lg bg-white/5 p-1.5 text-ink hover:bg-white/10 disabled:opacity-30"
            aria-label="Move scene down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
            aria-label="Delete scene"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </GlassPanel>
  );
}

export function SceneEditDrawer({
  scene,
  open,
  onClose,
  onSave,
}: {
  scene: Scene | null;
  open: boolean;
  onClose: () => void;
  onSave: (scene: Scene) => void;
}) {
  const [draft, setDraft] = useState<Scene | null>(scene);
  if (scene && (!draft || draft.id !== scene.id)) setDraft(scene);

  return (
    <AnimatePresence>
      {open && scene && draft && (
        <motion.div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="glass-strong h-full w-full max-w-lg overflow-y-auto p-6"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold">Edit Scene {scene.sequence}</h2>
              <button
                onClick={onClose}
                className="rounded-lg p-2 hover:bg-white/10"
                aria-label="Close editor"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {(
                [
                  ['title', 'Scene title'],
                  ['location', 'Location'],
                  ['timeOfDay', 'Time of day'],
                  ['cameraFraming', 'Camera framing'],
                  ['cameraMovement', 'Camera movement'],
                  ['lighting', 'Lighting'],
                  ['transition', 'Transition'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink-muted">{label}</span>
                  <input
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-ink focus:border-primary/50 focus:outline-none"
                  />
                </label>
              ))}
              {(
                [
                  ['action', 'Action'],
                  ['description', 'Description'],
                  ['dialogue', 'Dialogue'],
                  ['narration', 'Narration'],
                  ['imagePrompt', 'Image prompt'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink-muted">{label}</span>
                  <textarea
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    rows={3}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-ink focus:border-primary/50 focus:outline-none"
                  />
                </label>
              ))}
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink-muted">
                  Duration: {draft.durationSeconds}s
                </span>
                <input
                  type="range"
                  min={4}
                  max={20}
                  value={draft.durationSeconds}
                  onChange={(e) =>
                    setDraft({ ...draft, durationSeconds: Number(e.target.value) })
                  }
                  className="accent-primary"
                />
              </label>
              <div className="flex gap-3 pt-2">
                <PrimaryButton
                  onClick={() => {
                    onSave(draft);
                    onClose();
                  }}
                  className="flex-1"
                >
                  Save Scene
                </PrimaryButton>
                <PrimaryButton variant="secondary" onClick={onClose}>
                  Cancel
                </PrimaryButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
