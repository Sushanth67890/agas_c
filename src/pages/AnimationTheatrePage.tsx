import { useNavigate } from 'react-router-dom';
import { Popcorn } from 'lucide-react';
import { useStoryStore } from '@/store/storyStore';
import { AnimationStage } from '@/stages/AnimationStage';
import { PrimaryButton } from '@/components/PrimaryButton';
import { assets } from '@/assetManifest';

export function AnimationTheatrePage() {
  const navigate = useNavigate();
  const project = useStoryStore((s) => s.project);
  const hasScenes = (project?.scenes.length ?? 0) > 0;

  if (!hasScenes) {
    return (
      <div className="relative min-h-[70vh]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15"
          style={{ backgroundImage: `url(${assets.controlRoom})` }}
        />
        <div className="relative flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
          <Popcorn className="mb-5 h-14 w-14 text-primary-bright" />
          <h1 className="text-3xl font-bold sm:text-4xl">The theatre is waiting for your story</h1>
          <p className="mt-3 max-w-md text-ink-muted">
            Create a story in the AI Studio first. Once your scenes exist, this page
            becomes your personal cinema.
          </p>
          <PrimaryButton onClick={() => navigate('/studio?stage=1')} className="mt-8 px-8 py-4 text-base">
            Create My Story
          </PrimaryButton>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <AnimationStage heading={project?.story?.title ?? 'Lights, Camera, Your Story!'} />
    </div>
  );
}
