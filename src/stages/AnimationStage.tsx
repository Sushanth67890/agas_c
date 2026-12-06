import { useEffect, useState } from 'react';
import { getImageBlob } from '@/storage/sessionRepository';
import { useStoryStore } from '@/store/storyStore';
import { SAMPLE_SCENE_IMAGES } from '@/assetManifest';
import { StoryPlayer, type PlayerScene } from '@/animation/StoryPlayer';
import { LoadingState } from '@/components/LoadingState';
import { FileText } from 'lucide-react';

export function AnimationStage({
  onBack,
  heading = 'Lights, Camera, Your Story!',
}: {
  onBack?: () => void;
  heading?: string;
}) {
  const project = useStoryStore((s) => s.project);
  const sessionId = useStoryStore((s) => s.sessionId);
  const [playerScenes, setPlayerScenes] = useState<PlayerScene[] | null>(null);

  useEffect(() => {
    let active = true;
    const createdObjectUrls: string[] = [];
    (async () => {
      const scenes = project?.scenes ?? [];
      const out: PlayerScene[] = [];
      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        let url: string | null = null;
        if (scene.status === 'completed') {
          const blob = await getImageBlob(sessionId, scene.id);
          if (blob) {
            url = URL.createObjectURL(blob);
            createdObjectUrls.push(url);
          }
        }
        if (!url) url = SAMPLE_SCENE_IMAGES[i % SAMPLE_SCENE_IMAGES.length];
        out.push({ scene, imageUrl: url });
      }
      if (active) setPlayerScenes(out);
      else createdObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    })();
    return () => {
      active = false;
      createdObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [project, sessionId]);

  const downloadScript = () => {
    if (!project?.story) return;
    const s = project.story;
    const text = [
      s.title.toUpperCase(),
      '',
      `Genre: ${s.genre} | Mood: ${s.mood}`,
      `Setting: ${s.setting}`,
      '',
      s.synopsis,
      '',
      'STORY',
      s.storyText,
      '',
      'STORYBOARD',
      ...project.scenes.map(
        (sc) =>
          `Scene ${sc.sequence} - ${sc.title} (${sc.durationSeconds}s)\nLocation: ${sc.location}, ${sc.timeOfDay}\nNarration: ${sc.narration}\nDialogue: ${sc.dialogue || '(none)'}\n`,
      ),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${s.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-script.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!playerScenes) {
    return <LoadingState title="Preparing the theatre..." />;
  }

  if (playerScenes.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-12 text-center">
        <h2 className="text-2xl font-bold">No scenes to play yet</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Build your story and storyboard first, then the theatre is all yours.
        </p>
        {onBack && (
          <button
            onClick={onBack}
            className="mt-6 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white"
          >
            Go to the Studio
          </button>
        )}
      </div>
    );
  }

  const missingImages = project?.scenes.some((s) => s.status !== 'completed') ?? false;

  return (
    <div className="mx-auto max-w-5xl">
      <StoryPlayer scenes={playerScenes} heading={heading} />
      {missingImages && (
        <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-center text-xs text-amber-300">
          Some scenes are showing clearly-labelled sample images because their AI
          illustrations have not been generated yet.
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          onClick={downloadScript}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 text-sm text-ink hover:bg-white/10"
        >
          <FileText size={16} /> Download Story Script (.txt)
        </button>

      </div>
    </div>
  );
}
