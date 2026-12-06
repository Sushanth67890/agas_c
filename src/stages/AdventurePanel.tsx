import { useState } from 'react';
import {
  GitBranch,
  Loader2,
  RotateCcw,
  ChevronRight,
  Map as MapIcon,
} from 'lucide-react';
import { makeSafeId, type AdventureNode } from '@/types/story';
import { useStoryStore } from '@/store/storyStore';
import { compactStoryContextForAdventure, generateBranchContinuation } from '@/services/storyApi';
import { ApiFailure } from '@/services/apiClient';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ErrorState } from '@/components/ErrorState';

export function AdventurePanel() {
  const project = useStoryStore((s) => s.project);
  const addAdventureNode = useStoryStore((s) => s.addAdventureNode);
  const setActiveAdventureNode = useStoryStore((s) => s.setActiveAdventureNode);
  const resetAdventureFrom = useStoryStore((s) => s.resetAdventureFrom);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestInFlight, setRequestInFlight] = useState(false);

  const story = project?.story;
  const adventure = project?.adventure;
  const activeNode = adventure?.nodes.find((n) => n.id === adventure?.activeNodeId) ?? null;
  // Displayed path: from root to the active node (following parent links).
  const pathNodes: AdventureNode[] = [];
  let cursor: AdventureNode | null = activeNode;
  while (cursor) {
    pathNodes.unshift(cursor);
    cursor = adventure!.nodes.find((n) => n.id === cursor!.parentId) ?? null;
  }

  if (!story) {
    return (
      <p className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-ink-muted">
        Generate your story first — then you can explore “what happens next?” branching choices here.
      </p>
    );
  }

  const begin = () => {
    if (!project || requestInFlight) return;
    setError(null);
    setLoading(true);
    setRequestInFlight(true);
    void (async () => {
      try {
        const storyContext = compactStoryContextForAdventure(project.story!);
        const continuation = await generateBranchContinuation({
          storyContext,
          characterNames: project.characterBible.map((c) => c.name),
          establishedSummary: story.synopsis,
          choiceLabel: 'Start the adventure from the beginning of the story',
        });
        const nodeId = makeSafeId('branch');
        addAdventureNode({
          id: nodeId,
          parentId: null,
          choiceLabel: 'The story begins',
          title: continuation.segmentTitle,
          storySegment: continuation.storySegment,
          choices: continuation.choices.map((label) => ({ id: makeSafeId('choice'), label })),
        });
      } catch (err) {
        setError(err instanceof ApiFailure ? err.message : 'Could not start the adventure. Please try again.');
      } finally {
        setLoading(false);
        setRequestInFlight(false);
      }
    })();
  };

  const choose = (choiceId: string) => {
    if (!project || !activeNode || requestInFlight) return;
    const choice = activeNode.choices.find((c) => c.id === choiceId);
    if (!choice) return;
    setError(null);
    setLoading(true);
    setRequestInFlight(true);
    void (async () => {
      try {
        const storyContext = compactStoryContextForAdventure(project.story!);
        const establishedSummary = pathNodes
          .map((n) => `${n.title}: ${n.storySegment}`)
          .join(' ')
          .slice(0, 1200);
        const continuation = await generateBranchContinuation({
          storyContext,
          characterNames: project.characterBible.map((c) => c.name),
          establishedSummary,
          choiceLabel: choice.label,
        });
        addAdventureNode({
          id: makeSafeId('branch'),
          parentId: activeNode.id,
          choiceLabel: choice.label,
          title: continuation.segmentTitle,
          storySegment: continuation.storySegment,
          choices: continuation.choices.map((label) => ({ id: makeSafeId('choice'), label })),
        });
      } catch (err) {
        setError(err instanceof ApiFailure ? err.message : 'Could not continue the adventure. Please try again.');
      } finally {
        setLoading(false);
        setRequestInFlight(false);
      }
    })();
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Choose Your Adventure</h3>
          <p className="text-xs text-ink-muted">
            Make choices at decision points and watch your story branch. AI writes only when you pick.
          </p>
        </div>
        {adventure && adventure.nodes.length > 0 && (
          <PrimaryButton
            variant="secondary"
            onClick={() => setActiveAdventureNode(adventure.nodes[0].id)}
            className="px-3 py-2 text-xs"
          >
            <MapIcon size={13} /> Jump to Start
          </PrimaryButton>
        )}
      </div>

      {(!adventure || adventure.nodes.length === 0) && (
        <div className="flex flex-col items-center gap-4 rounded-xl bg-white/5 px-4 py-8 text-center">
          <GitBranch size={28} className="text-primary-bright" />
          <p className="max-w-md text-sm text-ink-muted">
            Start a branching adventure based on “{story.title}”. At each decision point you pick a
            path, and the AI continues the story from your choice.
          </p>
          <PrimaryButton onClick={begin} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <GitBranch size={15} />}
            Start Branching Adventure
          </PrimaryButton>
        </div>
      )}

      {error && <ErrorState message={error} />}

      {adventure && pathNodes.length > 0 && (
        <>
          {/* Branch path timeline */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/5 px-3 py-2.5">
            {pathNodes.map((node, i) => (
              <span key={node.id} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight size={11} className="text-ink-muted/50" />}
                <button
                  onClick={() => setActiveAdventureNode(node.id)}
                  className={`max-w-[180px] truncate rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    node.id === adventure.activeNodeId
                      ? 'bg-primary/25 text-primary-bright'
                      : 'bg-white/5 text-ink-muted hover:text-ink'
                  }`}
                  title={node.choiceLabel}
                >
                  {i + 1}. {node.title}
                </button>
              </span>
            ))}
          </div>

          {/* Active segment */}
          <GlassPanel strong className="p-6">
            <h4 className="text-xl font-bold text-glow">{activeNode?.title}</h4>
            {activeNode && pathNodes.length > 1 && (
              <p className="mt-1 text-[11px] text-ink-muted">
                You chose: “{activeNode.choiceLabel}”
              </p>
            )}
            <div className="mt-3 flex flex-col gap-3">
              {activeNode?.storySegment
                .split(/\n{2,}|\n/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i} className="text-sm leading-relaxed text-ink">{para}</p>
                ))}
            </div>
          </GlassPanel>

          {/* Choices */}
          {activeNode && activeNode.choices.length > 0 && !loading && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeNode.choices.map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => choose(choice.id)}
                  disabled={requestInFlight}
                  className="group flex min-h-[64px] flex-col justify-center rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm font-medium text-ink transition hover:border-primary/50 hover:bg-primary/10 disabled:opacity-50"
                >
                  <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-primary-bright">
                    Decision
                  </span>
                  {choice.label}
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-white/5 px-4 py-5 text-sm text-ink-muted">
              <Loader2 size={15} className="animate-spin" /> Writing the next part of your adventure…
            </div>
          )}

          {/* Revisit earlier decisions */}
          {pathNodes.length > 1 && !loading && (
            <div className="rounded-xl bg-white/5 p-4">
              <p className="mb-2 text-xs font-semibold text-ink-muted">
                Revisit an earlier decision to explore a different path
              </p>
              <div className="flex flex-wrap gap-2">
                {pathNodes.slice(0, -1).map((node) => (
                  <button
                    key={node.id}
                    onClick={() => resetAdventureFrom(node.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-ink-muted hover:bg-white/10 hover:text-ink"
                  >
                    <RotateCcw size={10} /> Redo “{node.choiceLabel.slice(0, 30)}{node.choiceLabel.length > 30 ? '…' : ''}”
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-ink-muted/70">
                Revisiting continues the story from that point with a new choice. The later part of
                the current path is replaced.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
