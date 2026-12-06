import { useMemo, useState } from 'react';
import { Trophy, Loader2, Send, Award, Sparkles } from 'lucide-react';
import { makeSafeId, type ChallengeEntry } from '@/types/story';
import { useStoryStore } from '@/store/storyStore';
import { evaluateChallengeResponse } from '@/services/storyApi';
import { ApiFailure } from '@/services/apiClient';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ErrorState } from '@/components/ErrorState';

interface ChallengeDef {
  id: string;
  instruction: string;
  difficulty: 'Easy' | 'Medium' | 'Tricky';
  minutes: number;
}

const CHALLENGES: ChallengeDef[] = [
  { id: 'three-words', instruction: 'Write a short story using these three words: lantern, whisper, jump.', difficulty: 'Easy', minutes: 5 },
  { id: 'unusual-ability', instruction: 'Create an interesting character with an unusual ability. Describe them and their ability.', difficulty: 'Easy', minutes: 5 },
  { id: 'surprise-ending', instruction: 'Give the familiar story of the tortoise and the hare a surprising ending.', difficulty: 'Medium', minutes: 6 },
  { id: 'five-senses', instruction: 'Describe a busy market place using all five senses: sight, sound, smell, touch and taste.', difficulty: 'Medium', minutes: 6 },
  { id: 'everyday-object', instruction: 'Turn an everyday object, like an umbrella or a pencil, into an important story element.', difficulty: 'Medium', minutes: 6 },
  { id: 'emotion-scene', instruction: 'Write a scene using one strong emotion — for example jealousy, joy or courage — without naming the emotion.', difficulty: 'Tricky', minutes: 7 },
  { id: 'two-viewpoints', instruction: 'Write dialogue between two characters who see the same event in completely different ways.', difficulty: 'Tricky', minutes: 7 },
  { id: 'beginning-middle-end', instruction: 'Design a very short story with a clear beginning, middle and ending. Label each part.', difficulty: 'Medium', minutes: 8 },
];

const DIFFICULTY_STYLE: Record<ChallengeDef['difficulty'], string> = {
  Easy: 'bg-emerald-500/15 text-emerald-300',
  Medium: 'bg-amber-500/15 text-amber-300',
  Tricky: 'bg-red-500/15 text-red-300',
};

function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 text-[11px] text-ink-muted">{label}</span>
      <div className="flex flex-1 gap-1" aria-label={`${label}: ${score} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-1.5 flex-1 rounded-full ${n <= score ? 'bg-primary' : 'bg-white/10'}`}
          />
        ))}
      </div>
      <span className="w-8 text-right text-[11px] font-bold text-ink">{score}/5</span>
    </div>
  );
}

export function ChallengePanel() {
  const project = useStoryStore((s) => s.project);
  const addChallengeEntry = useStoryStore((s) => s.addChallengeEntry);

  const [selected, setSelected] = useState<ChallengeDef | null>(null);
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completedIds = useMemo(
    () => new Set((project?.challenges ?? []).map((entry: ChallengeEntry) => entry.challengeId)),
    [project?.challenges],
  );
  const latestForSelected = useMemo(() => {
    if (!selected || !project) return null;
    const entries = project.challenges
      .filter((e: ChallengeEntry) => e.challengeId === selected.id)
      .sort((a, b) => b.completedAt - a.completedAt);
    return entries[0] ?? null;
  }, [selected, project]);

  const submit = async () => {
    if (!selected || response.trim().length < 10) {
      setError('Write your response first (at least a sentence).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const feedback = await evaluateChallengeResponse({
        instruction: selected.instruction,
        response: response.trim(),
      });
      const entry: ChallengeEntry = {
        id: makeSafeId('challenge'),
        challengeId: selected.id,
        response: response.trim(),
        feedback,
        completedAt: Date.now(),
      };
      addChallengeEntry(entry);
      setResponse('');
    } catch (err) {
      setError(err instanceof ApiFailure ? err.message : 'Could not get feedback. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="text-lg font-bold">CINEMORA Creative Challenge</h3>
        <p className="text-xs text-ink-muted">
          Practise storytelling skills. The AI gives friendly feedback when you submit — never a grade
          to worry about.
        </p>
      </div>

      {(project?.challenges.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-400/10 px-4 py-3">
          <Award size={15} className="text-amber-300" />
          <span className="text-xs font-semibold text-amber-200">
            Badges earned this session: {project!.challenges.length}
          </span>
          <span className="text-[10px] text-amber-200/60">(cleared when the session ends)</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {CHALLENGES.map((challenge) => {
          const done = completedIds.has(challenge.id);
          return (
            <button
              key={challenge.id}
              onClick={() => { setSelected(challenge); setError(null); }}
              aria-pressed={selected?.id === challenge.id}
              className={`rounded-2xl border p-4 text-left transition min-h-[44px] ${
                selected?.id === challenge.id
                  ? 'border-primary/60 bg-primary/15'
                  : 'border-white/10 bg-white/5 hover:border-white/25'
              }`}
            >
              <div className="mb-1.5 flex items-center gap-2">
                <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${DIFFICULTY_STYLE[challenge.difficulty]}`}>
                  {challenge.difficulty}
                </span>
                <span className="text-[10px] text-ink-muted">~{challenge.minutes} min</span>
                {done && <Trophy size={13} className="ml-auto text-amber-300" />}
              </div>
              <p className="text-xs leading-relaxed text-ink">{challenge.instruction}</p>
            </button>
          );
        })}
      </div>

      {selected && (
        <GlassPanel strong className="p-5">
          <h4 className="font-bold">Your response</h4>
          <p className="mt-1 text-xs text-ink-muted">{selected.instruction}</p>
          <textarea
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            rows={5}
            maxLength={4000}
            placeholder="Let your imagination flow..."
            className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted/50 focus:border-primary/50 focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-ink-muted">{response.length}/4000</span>
            <PrimaryButton onClick={() => void submit()} disabled={loading} className="px-4 py-2 text-xs">
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Submit for Feedback
            </PrimaryButton>
          </div>

          {error && <ErrorState message={error} />}

          {latestForSelected?.feedback && (
            <div className="mt-4 rounded-xl bg-emerald-500/10 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Sparkles size={13} /> Great work — here is your feedback
              </p>
              <ul className="mb-3 list-disc pl-5 text-xs leading-relaxed text-ink">
                {latestForSelected.feedback.strengths.map((strength, i) => (
                  <li key={i}>{strength}</li>
                ))}
              </ul>
              <p className="mb-3 text-xs leading-relaxed text-ink-muted">
                <span className="font-semibold text-ink">Try next time: </span>
                {latestForSelected.feedback.improvement}
              </p>
              <div className="flex flex-col gap-1.5">
                <ScoreBar label="Creativity" score={latestForSelected.feedback.scores.creativity} />
                <ScoreBar label="Clarity" score={latestForSelected.feedback.scores.clarity} />
                <ScoreBar label="Structure" score={latestForSelected.feedback.scores.structure} />
                <ScoreBar label="Characters" score={latestForSelected.feedback.scores.characters} />
                <ScoreBar label="Originality" score={latestForSelected.feedback.scores.originality} />
              </div>
            </div>
          )}
        </GlassPanel>
      )}
    </div>
  );
}
