import { useState } from 'react';
import {
  Wand2,
  Users,
  Film,
  ArrowRight,
  RotateCw,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { SCENE_COUNT } from '@/types/story';
import type { Character, Scene } from '@/types/story';
import { useStoryStore } from '@/store/storyStore';
import { generateStoryboard, regenerateScene } from '@/services/storyApi';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SceneCard, SceneEditDrawer } from '@/components/SceneCard';
import { FullscreenPreview } from '@/components/FullscreenPreview';

export function StoryDirectorStage({
  onBack,
  onContinue,
}: {
  onBack: () => void;
  onContinue: () => void;
}) {
  const project = useStoryStore((s) => s.project);
  const setStoryboard = useStoryStore((s) => s.setStoryboard);
  const updateScene = useStoryStore((s) => s.updateScene);
  const removeScene = useStoryStore((s) => s.removeScene);
  const addScene = useStoryStore((s) => s.addScene);
  const moveScene = useStoryStore((s) => s.moveScene);

  const [loading, setLoading] = useState(false);
  const [regenId, setRegenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Scene | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [sceneCount, setSceneCount] = useState(() => SCENE_COUNT[project?.idea?.length ?? 'short']);

  const story = project?.story;
  const hasBoard = (project?.scenes.length ?? 0) > 0;

  const build = async () => {
    if (!story) return;
    setLoading(true);
    setError(null);
    try {
      const { characterBible, scenes } = await generateStoryboard(story, sceneCount);
      setStoryboard(characterBible, scenes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build the storyboard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const regenOne = async (scene: Scene) => {
    if (!story || !project) return;
    setRegenId(scene.id);
    setError(null);
    try {
      const updated = await regenerateScene(story, project.characterBible, scene, '');
      updateScene(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate this scene.');
    } finally {
      setRegenId(null);
    }
  };

  if (!story) {
    return (
      <div className="mx-auto max-w-2xl py-10 text-center">
        <Film className="mx-auto mb-4 h-12 w-12 text-ink-muted" />
        <h2 className="text-2xl font-bold">No story yet</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Create your story first, then come back to direct it into scenes.
        </p>
        <PrimaryButton onClick={onBack} className="mt-6">
          <ArrowLeft size={16} /> Go to Story Creator
        </PrimaryButton>
      </div>
    );
  }

  if (loading) {
    return (
      <LoadingState
        title="Directing your movie..."
        subtitle="The AI is creating a character bible and planning every scene with camera moves, lighting, and dialogue."
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Your Story Is Becoming A Movie
        </h2>
        <p className="mt-2 text-ink-muted">
          Choose a compact storyboard to reduce generation time and token usage.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Storyboard scene count">
          {[2, 4, 6, 8].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setSceneCount(count)}
              aria-pressed={sceneCount === count}
              className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                sceneCount === count
                  ? 'border-primary/60 bg-primary/20 text-primary-bright'
                  : 'border-white/10 bg-white/5 text-ink-muted hover:text-ink'
              }`}
            >
              {count} scenes
            </button>
          ))}
        </div>
      </div>

      <GlassPanel strong className="mb-6 p-5">
        <div className="flex flex-col gap-2">
          <h3 className="text-xl font-bold">{story.title}</h3>
          <p className="text-sm leading-relaxed text-ink-muted">{story.synopsis}</p>
        </div>
      </GlassPanel>

      {!hasBoard && (
        <div className="flex justify-center">
          <PrimaryButton onClick={build} className="px-8 py-4 text-base">
            <Sparkles size={18} /> Build My Storyboard
          </PrimaryButton>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={build} />}

      {hasBoard && (
        <>
          {/* Character Bible */}
          <section className="mb-8">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <Users size={18} className="text-primary-bright" /> Character Bible
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {project!.characterBible.map((c: Character) => (
                <GlassPanel key={c.id} className="p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="font-bold text-ink">{c.name}</h4>
                    <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[10px] text-primary-bright">
                      {c.ageRange}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">{c.canonicalDescription}</p>
                  <div className="mt-3 flex flex-wrap gap-1 text-[10px] text-ink-muted/80">
                    <span className="rounded bg-white/5 px-1.5 py-0.5">{c.colorPalette}</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5">{c.hair}</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5">{c.clothing}</span>
                  </div>
                </GlassPanel>
              ))}
            </div>
          </section>

          {/* Storyboard */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <Film size={18} className="text-cyan-accent" /> Storyboard ({project!.scenes.length} scenes)
              </h3>
              <div className="flex flex-wrap gap-2">
                <PrimaryButton variant="secondary" onClick={onBack} className="px-3 py-2 text-xs">
                  <ArrowLeft size={14} /> Edit Story
                </PrimaryButton>
                <PrimaryButton
                  variant="secondary"
                  onClick={() => setConfirmRegen(true)}
                  className="px-3 py-2 text-xs"
                >
                  <RotateCw size={14} /> Regenerate Storyboard
                </PrimaryButton>
                <PrimaryButton
                  variant="secondary"
                  onClick={() => addScene(project!.scenes.length - 1)}
                  className="px-3 py-2 text-xs"
                >
                  <Wand2 size={14} /> Add Scene
                </PrimaryButton>
                <PrimaryButton onClick={onContinue}>
                  Generate Scene Illustrations <ArrowRight size={15} />
                </PrimaryButton>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {project!.scenes.map((scene: Scene) => (
                <SceneCard
                  key={scene.id}
                  scene={scene}
                  total={project!.scenes.length}
                  imageUrl={null}
                  isSample={false}
                  onEdit={() => setEditing(scene)}
                  onMove={(dir) => moveScene(scene.id, dir)}
                  onDelete={() => removeScene(scene.id)}
                  onRegenerate={() => regenOne(scene)}
                  onPreview={() => setPreviewUrl('')}
                  regenerating={regenId === scene.id}
                />
              ))}
            </div>
          </section>
        </>
      )}

      <SceneEditDrawer
        scene={editing}
        open={!!editing}
        onClose={() => setEditing(null)}
        onSave={updateScene}
      />
      <FullscreenPreview
        url={previewUrl}
        caption="Scene preview"
        open={previewUrl !== null}
        onClose={() => setPreviewUrl(null)}
      />
      <ConfirmDialog
        open={confirmRegen}
        title="Regenerate the whole storyboard?"
        message="This replaces all scenes and their details with a new AI plan. Your edited scenes will be lost."
        confirmLabel="Regenerate"
        destructive
        onConfirm={() => {
          setConfirmRegen(false);
          void build();
        }}
        onCancel={() => setConfirmRegen(false)}
      />
    </div>
  );

}
