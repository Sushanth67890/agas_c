import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cpu } from 'lucide-react';
import { useStoryStore } from '@/store/storyStore';
import { StageTracker } from '@/components/StageTracker';
import { StoryCreatorStage } from '@/stages/StoryCreatorStage';
import { StoryDirectorStage } from '@/stages/StoryDirectorStage';
import { IllustrationStage } from '@/stages/IllustrationStage';
import { AnimationStage } from '@/stages/AnimationStage';

export function AIStudioPage() {
  const [params, setParams] = useSearchParams();
  const project = useStoryStore((s) => s.project);
  const newStory = useStoryStore((s) => s.newStory);

  const stageParam = Number(params.get('stage') ?? '1');
  const maxStage = !project?.story ? 1 : project.scenes.length > 0 ? 4 : 2;
  const stage = Math.min(maxStage, Math.max(1, isNaN(stageParam) ? 1 : stageParam));

  useEffect(() => {
    if (params.get('new')) {
      void newStory();
      setParams({ stage: '1' }, { replace: true });
    }
  }, [params, newStory, setParams]);

  const go = (s: number) => setParams({ stage: String(s) });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <StageTracker current={stage} availableThrough={maxStage} onNavigate={go} />
        <span
          className="flex items-center gap-1.5 text-xs text-ink-muted"
          aria-live="polite"
        >
          {project ? (
            <>
              <Cpu size={13} className="text-emerald-400" /> Temporary session — cleared on refresh
            </>
          ) : null}
        </span>
      </div>

      <div className="glass rounded-2xl p-4 sm:p-8">
        {stage === 1 && <StoryCreatorStage onContinue={() => go(2)} />}
        {stage === 2 && (
          <StoryDirectorStage onBack={() => go(1)} onContinue={() => go(3)} />
        )}
        {stage === 3 && (
          <IllustrationStage onBack={() => go(2)} onContinue={() => go(4)} />
        )}
        {stage === 4 && <AnimationStage onBack={() => go(3)} />}
      </div>

      {stage < maxStage && (
        <p className="mt-4 text-center text-xs text-ink-muted">
          Stage {stage} of 4 — your work stays in memory and is cleared when this page is refreshed.
        </p>
      )}
    </div>
  );
}
