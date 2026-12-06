import { useState } from 'react';
import { Wand2, Eraser, Sparkles, ArrowRight, Lightbulb } from 'lucide-react';
import {
  GENRES,
  MOODS,
  LENGTH_OPTIONS,
  SAMPLE_IDEAS,
  SAFETY_MESSAGE,
  type StoryIdea,
} from '@/types/story';
import { useStoryStore } from '@/store/storyStore';
import { generateStory } from '@/services/storyApi';
import { ApiFailure } from '@/services/apiClient';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { ConfirmDialog } from '@/components/ConfirmDialog';

function Chip({
  selected,
  label,
  onClick,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-all min-h-[44px] ${
        selected
          ? 'border-primary/60 bg-primary/20 text-primary-bright shadow-md shadow-primary/10'
          : 'border-white/10 bg-white/5 text-ink-muted hover:border-white/25 hover:text-ink'
      }`}
    >
      {label}
    </button>
  );
}

export function StoryCreatorStage({ onContinue }: { onContinue: () => void }) {
  const project = useStoryStore((s) => s.project);
  const updateIdea = useStoryStore((s) => s.updateIdea);
  const setStory = useStoryStore((s) => s.setStory);
  const [form, setForm] = useState<StoryIdea>(
    project?.idea ?? {
      idea: '',
      mainCharacter: '',
      setting: '',
      genre: 'Fantasy Adventure',
      mood: 'Magical',
      length: 'short',
    },
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const story = project?.story;

  const set = (patch: Partial<StoryIdea>) => setForm((f) => ({ ...f, ...patch }));

  const surprise = () => {
    const sample = SAMPLE_IDEAS[Math.floor(Math.random() * SAMPLE_IDEAS.length)];
    setForm(sample);
  };

  const generate = async () => {
    if (form.idea.trim().length < 4) {
      setError('Please write your story idea first (at least a few words).');
      return;
    }
    setLoading(true);
    setError(null);
    updateIdea(form);
    try {
      const story = await generateStory(form, project?.visualStyle ?? '');
      setStory(story);
    } catch (err) {
      if (err instanceof ApiFailure && err.code === 'AI_NOT_CONFIGURED') {
        setError(
          'AI is not configured for this kiosk yet. Ask the host to add the Gemini API key in the server settings. You can still explore the studio.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Could not generate the story. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <LoadingState
        title="Writing your story..."
        subtitle="The AI is shaping your idea into a real story with characters, a beginning, an exciting middle, and a great ending."
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Every Great Story Begins With An Idea
        </h2>
        <p className="mt-2 text-ink-muted">Tell us what you imagine.</p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-4 py-1.5 text-xs text-emerald-300">
          <Lightbulb size={13} /> {SAFETY_MESSAGE}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <GlassPanel className="flex flex-col gap-5 p-6">
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-ink">Your story idea *</span>
            <textarea
              value={form.idea}
              onChange={(e) => set({ idea: e.target.value })}
              rows={4}
              maxLength={1200}
              placeholder="A little robot discovers a magical forest..."
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted/50 focus:border-primary/50 focus:outline-none"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-ink">Main character</span>
              <input
                value={form.mainCharacter}
                onChange={(e) => set({ mainCharacter: e.target.value })}
                placeholder="e.g. a brave girl named Asha"
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary/50 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-ink">Story setting</span>
              <input
                value={form.setting}
                onChange={(e) => set({ setting: e.target.value })}
                placeholder="e.g. a glowing rainforest"
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary/50 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-ink">Genre</span>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => (
                <Chip key={g} label={g} selected={form.genre === g} onClick={() => set({ genre: g })} />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-ink">Mood</span>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <Chip key={m} label={m} selected={form.mood === m} onClick={() => set({ mood: m })} />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-ink">Story length</span>
            <div className="flex flex-wrap gap-2">
              {LENGTH_OPTIONS.map((o) => (
                <Chip
                  key={o.value}
                  label={`${o.label} — ${o.scenes} scenes`}
                  selected={form.length === o.value}
                  onClick={() => set({ length: o.value })}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <PrimaryButton variant="secondary" onClick={surprise}>
              <Wand2 size={16} /> Surprise Me
            </PrimaryButton>
            <PrimaryButton variant="ghost" onClick={() => setConfirmClear(true)}>
              <Eraser size={16} /> Clear All
            </PrimaryButton>
            <PrimaryButton onClick={generate} disabled={loading} className="flex-1 min-w-[180px]">
              <Sparkles size={16} /> Generate My Story
            </PrimaryButton>
          </div>

          {error && <ErrorState message={error} onRetry={generate} />}
        </GlassPanel>

        <div className="flex flex-col gap-6">
          <GlassPanel className="p-6">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-ink-muted">
              Need inspiration?
            </h3>
            <ul className="flex flex-col gap-2.5">
              {SAMPLE_IDEAS.slice(0, 4).map((s) => (
                <li key={s.idea}>
                  <button
                    onClick={() => setForm(s)}
                    className="w-full rounded-lg border border-white/5 bg-white/5 px-3 py-2.5 text-left text-xs leading-relaxed text-ink-muted transition hover:border-primary/30 hover:text-ink"
                  >
                    {s.idea}
                  </button>
                </li>
              ))}
            </ul>
          </GlassPanel>

          {story && (
            <GlassPanel strong className="p-6">
              <div className="mb-3 flex items-center gap-2">
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  STORY READY
                </span>
              </div>
              <h3 className="text-2xl font-bold text-glow">{story.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{story.synopsis}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-md bg-primary/15 px-2 py-1 text-primary-bright">{story.genre}</span>
                <span className="rounded-md bg-cyan-accent/15 px-2 py-1 text-cyan-accent">{story.mood}</span>
                <span className="rounded-md bg-white/10 px-2 py-1 text-ink-muted">{story.setting}</span>
              </div>
              <PrimaryButton onClick={onContinue} className="mt-5 w-full">
                Build My Storyboard <ArrowRight size={16} />
              </PrimaryButton>
            </GlassPanel>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear this form?"
        message="This clears your story idea and choices. An already generated story stays saved."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          setForm({ idea: '', mainCharacter: '', setting: '', genre: 'Fantasy Adventure', mood: 'Magical', length: 'short' });
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
