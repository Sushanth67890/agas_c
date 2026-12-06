import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Play,
  Square,
  Download,
  Maximize2,
  ArrowRight,
  ArrowLeft,
  RotateCw,
  ImageIcon,
  Palette,
} from 'lucide-react';
import { VISUAL_STYLES, type VisualStyle } from '@/types/story';
import { useStoryStore } from '@/store/storyStore';
import { generateImage } from '@/services/storyApi';
import { ApiFailure } from '@/services/apiClient';
import {
  saveImageBlob,
  getImageBlob,
} from '@/storage/sessionRepository';
import { useSceneImage } from '@/storage/imageBlobRepository';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FullscreenPreview } from '@/components/FullscreenPreview';
import { ErrorState } from '@/components/ErrorState';

const SAMPLE_SCENE_IMAGES = [
  '/images/story-scenes/enchanted-forest-path.jpg',
  '/images/story-scenes/magical-glowing-forest.jpg',
  '/images/story-scenes/mystical-woodland-portal.jpg',
  '/images/story-scenes/sunlit-fantasy-forest.jpg',
];

function SceneTile({
  sceneId,
  index,
  total,
  title,
  prompt,
  status,
  error,
  isSampleImage,
  visualStyle,
  onGenerate,
  onRegenerate,
}: {
  sceneId: string;
  index: number;
  total: number;
  title: string;
  prompt: string;
  status: string;
  error?: string;
  isSampleImage?: boolean;
  visualStyle: string;
  onGenerate: () => void;
  onRegenerate: () => void;
}) {
  const sessionId = useStoryStore((s) => s.sessionId);
  const [url, setUrl] = useState<string | null>(null);
  const [showFull, setShowFull] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const refreshImage = async () => {
      const blob = await getImageBlob(sessionId, sceneId);
      if (!active || !blob) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    };
    void refreshImage();
    const onImageSaved = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (customEvent.detail === sceneId) void refreshImage();
    };
    window.addEventListener('cinemora-image-saved', onImageSaved);
    return () => {
      active = false;
      window.removeEventListener('cinemora-image-saved', onImageSaved);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sessionId, sceneId]);

  const done = status === 'completed' && url;
  const badge = {
    pending: 'bg-white/10 text-ink-muted',
    queued: 'bg-blue-500/20 text-blue-300',
    generating: 'bg-primary/25 text-primary-bright',
    completed: 'bg-emerald-500/15 text-emerald-300',
    failed: 'bg-red-500/15 text-red-300',
  }[status] ?? 'bg-white/10 text-ink-muted';

  const download = () => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `scene-${index + 1}.png`;
    a.click();
  };

  return (
    <GlassPanel className="flex flex-col overflow-hidden">
      <div className="relative aspect-video w-full bg-gradient-to-br from-primary/15 via-surface to-cyan-accent/10">
        {url ? (
          <img
            src={url}
            alt={`Illustration for ${title}`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-muted/50">
            <ImageIcon size={28} />
            <span className="text-[11px] uppercase tracking-wider">{status}</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-bold text-white">
          {index + 1}/{total}
        </span>
        {(isSampleImage && url) && (
          <span className="absolute right-2 top-2 rounded-md bg-amber-500/80 px-2 py-0.5 text-[10px] font-bold text-white">
            Sample image
          </span>
        )}
        {done && (
          <button
            onClick={() => setShowFull(true)}
            className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition hover:bg-black/30 hover:opacity-100"
            aria-label="Preview fullscreen"
          >
            <Maximize2 size={24} className="text-white" />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h4 className="font-semibold text-ink">{title}</h4>
        {error && <p className="text-xs leading-relaxed text-amber-300">{error}</p>}
        <div className="mt-auto flex flex-wrap gap-1.5">
          {(status === 'pending' || status === 'failed') && (
            <button
              onClick={onGenerate}
              className="inline-flex items-center gap-1 rounded-lg bg-primary/15 px-2.5 py-1.5 text-xs font-medium text-primary-bright hover:bg-primary/25"
            >
              <ImagePlus size={12} /> Generate This Scene
            </button>
          )}
          {status === 'completed' && (
            <>
              <button
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10"
              >
                <RotateCw size={12} /> Regenerate Image
              </button>
              <button
                onClick={download}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10"
              >
                <Download size={12} /> Download
              </button>
            </>
          )}
          <span className={`ml-auto rounded-md px-2 py-1 text-[10px] font-bold uppercase ${badge}`}>
            {status}
          </span>
        </div>
      </div>
      <FullscreenPreview
        url={url}
        caption={`Scene ${index + 1} — ${title} (style: ${visualStyle})`}
        open={showFull}
        onClose={() => setShowFull(false)}
      />
      <span className="hidden">{prompt.slice(0, 0)}</span>
    </GlassPanel>
  );
}

export function IllustrationStage({
  onBack,
  onContinue,
}: {
  onBack: () => void;
  onContinue: () => void;
}) {
  const project = useStoryStore((s) => s.project);
  const sessionId = useStoryStore((s) => s.sessionId);
  const setSceneStatus = useStoryStore((s) => s.setSceneStatus);
  const setVisualStyle = useStoryStore((s) => s.setVisualStyle);
  const [queueRunning, setQueueRunning] = useState(false);
  const [queueCancel, setQueueCancel] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const scenes = project?.scenes ?? [];
  const completed = scenes.filter((s) => s.status === 'completed').length;

  const generateOne = useCallback(
    async (sceneId: string) => {
      const p = useStoryStore.getState().project;
      const scene = p?.scenes.find((s) => s.id === sceneId);
      if (!scene || !p) return;
      if (scene.status === 'generating') return;
      setSceneStatus(sceneId, 'generating');
      try {
        const result = await generateImage(
          scene.imagePrompt || scene.description,
          sceneId,
          p.visualStyle,
        );
        await saveImageBlob(sessionId, sceneId, result.blob);
        setSceneStatus(sceneId, 'completed');
        // force tiles to re-read the blob
        window.dispatchEvent(new CustomEvent('cinemora-image-saved', { detail: sceneId }));
      } catch (err) {
        const code = err instanceof ApiFailure ? err.code : 'UNKNOWN';
        const message =
          err instanceof Error ? err.message : 'Could not generate this illustration.';
        setSceneStatus(sceneId, 'failed', message);
        if (code === 'RATE_LIMITED' || code === 'QUOTA_EXCEEDED' || code === 'AGNES_RATE_LIMITED' || code === 'AGNES_QUEUE_FULL') {
          setGlobalError(message || 'Agnes image quota or rate limit was reached. Wait before generating another image.');
          return 'stop' as const;
        }
        if (
          code === 'PERMISSION_DENIED' ||
          code === 'AI_NOT_CONFIGURED' ||
          code === 'INVALID_API_KEY' ||
          code === 'MODEL_NOT_FOUND' ||
          code === 'SERVICE_UNAVAILABLE' ||
          code === 'GEMINI_REQUEST_FAILED' ||
          code === 'AGNES_NOT_CONFIGURED' ||
          code === 'AGNES_INVALID_API_KEY' ||
          code === 'AGNES_PERMISSION_DENIED' ||
          code === 'AGNES_MODEL_NOT_FOUND' ||
          code === 'AGNES_SERVICE_ERROR' ||
          code === 'AGNES_QUEUE_FULL' ||
          code === 'AGNES_RATE_LIMITED' ||
          code === 'AGNES_REQUEST_FAILED' ||
          code === 'AGNES_TIMEOUT' ||
          code === 'AGNES_NETWORK_ERROR' ||
          code === 'AGNES_NO_IMAGE' ||
          code === 'BACKEND_UNAVAILABLE' ||
          code === 'TIMEOUT'
        ) {
          setGlobalError(message);
          return 'stop' as const;
        }
      }
    },
    [sessionId, setSceneStatus],
  );

  const runQueue = async () => {
    setQueueRunning(true);
    cancelRef.current = false;
    const queueScenes = useStoryStore.getState().project?.scenes ?? [];
    for (let index = 0; index < queueScenes.length; index++) {
      if (cancelRef.current) break;
      const scene = queueScenes[index];
      if (scene.status === 'completed') continue;
      setSceneStatus(scene.id, 'queued');
      const result = await generateOne(scene.id);
      if (result === 'stop') break;

      // Respect Agnes' queue and avoid sending back-to-back image requests.
      const hasMorePending = queueScenes.slice(index + 1).some((item) => item.status !== 'completed');
      if (hasMorePending && !cancelRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 4000));
      }
    }
    setQueueRunning(false);
  };

  useEffect(() => () => { cancelRef.current = true; }, []);

  if (!project?.story) {
    return (
      <ErrorState
        code="NO_STORY"
        message="Create a story and storyboard first, then come back to illustrate it."
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Bring Your Characters To Life
        </h2>
        <p className="mt-2 text-ink-muted">
          One cinematic illustration per scene, in a consistent style.
        </p>
      </div>

      {/* Style picker */}
      <GlassPanel className="mb-6 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Palette size={16} className="text-cyan-accent" />
          <h3 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
            Visual style
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {VISUAL_STYLES.map((style: VisualStyle) => (
            <button
              key={style}
              onClick={() => setVisualStyle(style)}
              aria-pressed={project.visualStyle === style}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition min-h-[44px] ${
                project.visualStyle === style
                  ? 'border-cyan-accent/60 bg-cyan-accent/15 text-cyan-accent'
                  : 'border-white/10 bg-white/5 text-ink-muted hover:text-ink'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </GlassPanel>

      {globalError && <ErrorState message={globalError} />}

      {/* Queue controls */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">
          {completed} of {scenes.length} illustrations ready
        </p>
        <div className="flex flex-wrap gap-2">
          {!queueRunning ? (
            <PrimaryButton onClick={runQueue} disabled={scenes.length === 0}>
              <ImagePlus size={16} /> Generate All Scenes
            </PrimaryButton>
          ) : (
            <PrimaryButton
              variant="danger"
              onClick={() => {
                cancelRef.current = true;
                setQueueCancel(true);
              }}
            >
              <Square size={15} /> Cancel Queue
            </PrimaryButton>
          )}
          <PrimaryButton variant="secondary" onClick={onBack}>
            <ArrowLeft size={15} /> Back to Storyboard
          </PrimaryButton>
          <PrimaryButton onClick={onContinue} disabled={scenes.length === 0}>
            Continue To Animation <ArrowRight size={15} />
          </PrimaryButton>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {scenes.map((scene, i) => (
          <SceneTile
            key={scene.id}
            sceneId={scene.id}
            index={i}
            total={scenes.length}
            title={scene.title}
            prompt={scene.imagePrompt}
            status={scene.status}
            error={scene.error}
            isSampleImage={scene.isSampleImage}
            visualStyle={project.visualStyle}
            onGenerate={() => void generateOne(scene.id)}
            onRegenerate={() => void generateOne(scene.id)}
          />
        ))}
      </div>

      <ConfirmDialog
        open={queueCancel}
        title="Cancel the illustration queue?"
        message="Scenes already finished keep their illustrations. Remaining scenes stay ungenerated."
        confirmLabel="Cancel queue"
        destructive
        onConfirm={() => {
          setQueueCancel(false);
          setQueueRunning(false);
        }}
        onCancel={() => setQueueCancel(false)}
      />

      {!queueRunning && completed === 0 && scenes.length > 0 && (
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-ink-muted">
          <Play size={12} /> Tip: you can continue to the Animation Theatre even without
          illustrations — sample images will be labelled clearly.
        </p>
      )}
    </div>
  );
}
