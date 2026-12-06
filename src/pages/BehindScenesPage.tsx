import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Lightbulb,
  Brain,
  BookOpen,
  Users,
  Clapperboard,
  ImageIcon,
  MonitorPlay,
  PartyPopper,
  ArrowRight,
  Info,
  Loader2,
  CheckCircle2,
  XCircle,
  Volume2,
  Waves,
} from 'lucide-react';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { AIPipeline3D, type PipelineNodeDef } from '@/three/AIPipeline3D';
import { testGeminiConnection, testAgnesConnection, testAudioConnection, ApiFailure } from '@/services/diagnosticsApi';
import { useStoryStore } from '@/store/storyStore';
import { assets } from '@/assetManifest';

interface Node {
  id: string;
  icon: typeof Lightbulb;
  title: string;
  student: string;
  input: string;
  output: string;
  how: string;
}

const NODES: Node[] = [
  {
    id: 'idea',
    icon: Lightbulb,
    title: 'Student Idea',
    student: 'You type one big idea — a character, a place, a "what if".',
    input: '"A little robot discovers a magical forest."',
    output: 'A filled-in idea form with genre, mood and story length.',
    how: 'Your idea stays on your device. Nothing is saved to an account — the kiosk forgets it after your session.',
  },
  {
    id: 'gemini',
    icon: Brain,
    title: 'Gemini Text Model',
    student: 'The AI reads your idea and brainstorms the story world.',
    input: 'Your idea + genre + mood + length',
    output: 'A story plan with a beginning, middle, climax and ending.',
    how: 'A large language model (Google Gemini) is asked to write an age-appropriate story. It runs on a secure server — the API key never touches your browser.',
  },
  {
    id: 'structure',
    icon: BookOpen,
    title: 'Story Context Summary',
    student: 'The story becomes a compact summary before the next AI step.',
    input: 'The finished story',
    output: 'A short title, synopsis, characters and four plot beats.',
    how: 'Instead of sending the whole story again, the app sends only a compact summary. It is faster, cheaper and protects your work.',
  },
  {
    id: 'bible',
    icon: Users,
    title: 'Character Consistency',
    student: 'Each character gets a fixed look: hair, clothes, colors, personality.',
    input: 'The story summary',
    output: 'An identity card for every character, reused in every scene.',
    how: 'The same visual description is pasted into every scene prompt so the AI draws the same character each time. It guides the images, but is not pixel-perfect.',
  },
  {
    id: 'scenes',
    icon: Clapperboard,
    title: 'Storyboard Generation',
    student: 'The story is split into 4, 6 or 8 movie scenes.',
    input: 'Story summary + character bible',
    output: 'Scene cards with camera framing, lighting, dialogue and narration.',
    how: 'Gemini acts like a film director, planning each shot as structured JSON. You can edit, reorder, add or delete scenes.',
  },
  {
    id: 'images',
    icon: ImageIcon,
    title: 'Agnes Image Generation',
    student: 'Every scene gets one beautiful 16:9 illustration.',
    input: 'Scene visual prompt + character looks + chosen visual style',
    output: 'A still image for each scene, stored safely on your device.',
    how: 'The Node.js backend forwards the prompt to the Agnes image model. If the quota runs out, clearly-labelled sample images are shown instead — never pretending a sample was AI-generated.',
  },
  {
    id: 'audio',
    icon: Volume2,
    title: 'HeadTTS Narration',
    student: 'Each scene is narrated by a local voice engine.',
    input: 'Scene narration text',
    output: 'WAV audio plus word-by-word timestamps.',
    how: 'The HeadTTS / Kokoro engine runs locally and returns word timings, so subtitles highlight each word in sync with the voice.',
  },
  {
    id: 'animation',
    icon: MonitorPlay,
    title: 'Animation Engine',
    student: 'The still images start to move like a film.',
    input: 'Scene images + durations + narration audio',
    output: 'Ken Burns zooms, cross-dissolves, subtitles and spoken narration.',
    how: 'Important: this is not AI-generated video. A browser animation engine adds camera movement and transitions to the still images — like a moving picture book.',
  },
  {
    id: 'final',
    icon: PartyPopper,
    title: 'Final Story Experience',
    student: 'Play your movie in the Animation Theatre!',
    input: 'Everything you made',
    output: 'A playable, narrated animated story you can replay and download as a script.',
    how: 'The theatre plays your whole story end to end. When you finish, reset the kiosk so the next student starts fresh.',
  },
];

const PIPELINE_DEFS: PipelineNodeDef[] = NODES.map((n) => ({
  id: n.id,
  label: n.title,
  hue: n.id === 'gemini' ? '#8B7CFF' : n.id === 'images' ? '#44D9FF' : n.id === 'audio' ? '#4ADE80' : '#7C8CF8',
}));

type DiagState =
  | { kind: 'idle' }
  | { kind: 'running' }
  | { kind: 'ok'; message: string; detail: string; ms: number }
  | { kind: 'fail'; message: string };

function DiagResult({ state }: { state: DiagState }) {
  if (state.kind === 'idle') return null;
  if (state.kind === 'running') {
    return (
      <p className="flex items-center gap-2 text-xs text-cyan-accent">
        <Loader2 size={13} className="animate-spin" /> Contacting the real service…
      </p>
    );
  }
  if (state.kind === 'ok') {
    return (
      <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 text-xs text-emerald-200">
        <p className="flex items-center gap-1.5 font-bold"><CheckCircle2 size={13} /> Connected ({state.ms} ms)</p>
        <p className="mt-1 leading-relaxed">{state.message}</p>
        <p className="mt-1 text-emerald-200/70">{state.detail}</p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-xs text-amber-200">
      <p className="flex items-center gap-1.5 font-bold"><XCircle size={13} /> Not available</p>
      <p className="mt-1 leading-relaxed">{state.message}</p>
    </div>
  );
}

function useDiag(runner: () => Promise<{ message: string; detail: string }>) {
  const [state, setState] = useState<DiagState>({ kind: 'idle' });
  const run = async () => {
    setState({ kind: 'running' });
    const started = Date.now();
    try {
      const { message, detail } = await runner();
      setState({ kind: 'ok', message, detail, ms: Date.now() - started });
    } catch (err) {
      setState({
        kind: 'fail',
        message: err instanceof ApiFailure
          ? err.message
          : 'Could not reach the service. Check that the CINEMORA server is running.',
      });
    }
  };
  return { state, run };
}

function GeminiExplorer() {
  const diag = useDiag(async () => {
    const result = await testGeminiConnection();
    return { message: result.message, detail: `Model: ${result.model} · Sample reply: "${result.sample.slice(0, 60)}"` };
  });

  return (
    <GlassPanel className="flex flex-col gap-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold"><Brain size={18} className="text-primary-bright" /> Gemini Explorer</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          A language model reads your idea and returns structured story data. The demo below shows a
          real example of idea → outline.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">Input</p>
          <p className="text-sm text-ink">"A lonely dragon learns friendship."</p>
        </div>
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-primary-bright">Demo output</p>
          <p className="text-xs leading-relaxed text-ink-muted">
            Title: <span className="text-ink">Ember's Friend</span> · Synopsis: a shy dragon and a
            village girl slowly build trust through one stormy winter. · Beats: beginning → middle →
            climax → ending.
          </p>
          <p className="mt-1 text-[10px] text-amber-300">Demonstration example, not a live API call.</p>
        </div>
      </div>
      <div>
        <PrimaryButton variant="secondary" onClick={() => void diag.run()} disabled={diag.state.kind === 'running'} className="px-4 py-2 text-xs">
          {diag.state.kind === 'running' ? <Loader2 size={13} className="animate-spin" /> : <Waves size={13} />}
          Test Gemini Connection
        </PrimaryButton>
        <div className="mt-3"><DiagResult state={diag.state} /></div>
      </div>
    </GlassPanel>
  );
}

function AgnesExplorer() {
  const diag = useDiag(async () => {
    const result = await testAgnesConnection();
    return { message: `Test image generated. Model: ${result.model}`, detail: `${Math.round(result.imageBytes / 1024)} KB (${result.mimeType})` };
  });

  return (
    <GlassPanel className="flex flex-col gap-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold"><ImageIcon size={18} className="text-cyan-accent" /> Agnes Image Explorer</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          Gemini writes the visual prompt, the backend forwards it to the Agnes image model, and one
          16:9 illustration comes back for each scene.
        </p>
      </div>
      <div className="overflow-hidden rounded-xl">
        <img src={assets.storyScenes.glowingForest} alt="Sample scene illustration" className="aspect-video w-full object-cover" loading="lazy" />
        <p className="bg-black/50 p-2 text-center text-[11px] text-amber-300">
          Sample image — shown to explain the workflow, not generated live.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-2 text-[11px] text-ink-muted sm:grid-cols-3">
        <li className="rounded-lg bg-white/5 px-2.5 py-2">Resolution: 1K</li>
        <li className="rounded-lg bg-white/5 px-2.5 py-2">Aspect ratio: 16:9</li>
        <li className="rounded-lg bg-white/5 px-2.5 py-2">One image per scene</li>
      </ul>
      <div>
        <PrimaryButton variant="secondary" onClick={() => void diag.run()} disabled={diag.state.kind === 'running'} className="px-4 py-2 text-xs">
          {diag.state.kind === 'running' ? <Loader2 size={13} className="animate-spin" /> : <Waves size={13} />}
          Test Image Connection
        </PrimaryButton>
        <p className="mt-1.5 text-[10px] text-ink-muted">Generates one real test image (uses quota) — only when you click.</p>
        <div className="mt-3"><DiagResult state={diag.state} /></div>
      </div>
    </GlassPanel>
  );
}

function AudioExplorer() {
  const diag = useDiag(async () => {
    const result = await testAudioConnection();
    return {
      message: result.message,
      detail: `Provider: ${result.provider}${result.baseUrl ? ` · ${result.baseUrl}` : ''}`,
    };
  });
  const [playing, setPlaying] = useState(false);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      bars.current.forEach((bar, i) => {
        if (!bar) return;
        const scale = 0.4 + Math.abs(Math.sin(Date.now() / 180 + i * 0.9)) * 1.1;
        bar.style.transform = `scaleY(${scale})`;
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [playing]);

  return (
    <GlassPanel className="flex flex-col gap-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold"><Volume2 size={18} className="text-emerald-400" /> Audio Engine Explorer</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          Narration text goes to the local HeadTTS engine, comes back as WAV audio with word
          timestamps, and those timestamps drive the synchronized subtitles in the Animation Theatre.
        </p>
      </div>
      <div className="flex h-16 items-center justify-center gap-1 rounded-xl bg-white/5 px-4">
        {[...Array(16)].map((_, i) => (
          <span
            key={i}
            ref={(el) => { bars.current[i] = el; }}
            className="h-8 w-1.5 origin-center rounded-full bg-gradient-to-t from-primary to-cyan-accent transition-transform"
            style={{ transform: 'scaleY(0.4)' }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <PrimaryButton
          variant="secondary"
          onClick={() => setPlaying((p) => !p)}
          className="px-4 py-2 text-xs"
        >
          <Volume2 size={13} /> {playing ? 'Stop demo waveform' : 'Play demo waveform'}
        </PrimaryButton>
        <PrimaryButton variant="secondary" onClick={() => void diag.run()} disabled={diag.state.kind === 'running'} className="px-4 py-2 text-xs">
          {diag.state.kind === 'running' ? <Loader2 size={13} className="animate-spin" /> : <Waves size={13} />}
          Check Local Audio Engine
        </PrimaryButton>
      </div>
      <div><DiagResult state={diag.state} /></div>
      {diag.state.kind === 'fail' && (
        <p className="text-[11px] leading-relaxed text-ink-muted">
          The local audio engine runs on this machine. Ask the host to start it with the TTS start
          command if it is not running. Browser speech is used as a fallback in the theatre.
        </p>
      )}
    </GlassPanel>
  );
}

export function BehindScenesPage() {
  const project = useStoryStore((s) => s.project);
  const [active, setActive] = useState<string>('gemini');
  const node = NODES.find((n) => n.id === active)!;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Inside The World Of Artificial Intelligence</h1>
        <p className="mx-auto mt-4 max-w-2xl text-ink-muted">
          Discover how different AI technologies work together to bring stories to life. Tap any
          glowing node — or the buttons below — to explore the real pipeline.
        </p>
      </div>

      {/* 3D pipeline */}
      {project === null || true ? (
        <div className="relative mb-8 h-[340px] overflow-hidden rounded-2xl border border-white/10 bg-surface/40 sm:h-[400px]">
          <AIPipeline3D
            nodes={PIPELINE_DEFS}
            activeId={active}
            onSelect={setActive}
            className="absolute inset-0"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-base/90 to-transparent p-3 text-center text-[11px] text-ink-muted">
            Live 3D pipeline — every glowing sphere is one real step of the CINEMORA workflow
          </div>
        </div>
      ) : null}

      {/* Accessible pipeline buttons (also the 2D fallback) */}
      <div className="no-scrollbar mb-8 flex items-center gap-1 overflow-x-auto pb-2">
        {NODES.map((n, i) => (
          <div key={n.id} className="flex flex-shrink-0 items-center">
            <button
              onClick={() => setActive(n.id)}
              aria-pressed={active === n.id}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                active === n.id
                  ? 'border-primary/60 bg-primary/20 text-primary-bright shadow-lg shadow-primary/10'
                  : 'border-white/10 bg-white/5 text-ink-muted hover:text-ink'
              }`}
            >
              <n.icon size={14} />
              {n.title}
            </button>
            {i < NODES.length - 1 && <ArrowRight size={12} className="text-ink-muted/40" />}
          </div>
        ))}
      </div>

      {/* Detail */}
      <motion.div
        key={node.id}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <GlassPanel strong className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/25 to-cyan-accent/15 text-primary-bright">
              <node.icon size={22} />
            </span>
            <h2 className="mt-4 text-2xl font-bold">{node.title}</h2>
            <p className="mt-3 leading-relaxed text-ink-muted">{node.student}</p>
            <div className="mt-5 flex items-start gap-2 rounded-xl bg-cyan-accent/10 p-4 text-sm text-cyan-accent">
              <Info size={16} className="mt-0.5 flex-shrink-0" />
              <p>{node.how}</p>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">Input it receives</p>
              <p className="text-sm leading-relaxed text-ink">{node.input}</p>
            </div>
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-4">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">Output it produces</p>
              <p className="text-sm leading-relaxed text-ink">{node.output}</p>
            </div>
            <p className="text-[11px] text-ink-muted">
              {node.id === 'final'
                ? 'The finished story plays in the Animation Theatre with narration and captions.'
                : `The next stage — "${NODES[NODES.findIndex((n) => n.id === node.id) + 1]?.title ?? '—'}" — uses this output as its input.`}
            </p>
          </div>
        </GlassPanel>
      </motion.div>

      {/* Service explorers */}
      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        <GeminiExplorer />
        <AgnesExplorer />
        <AudioExplorer />
      </div>

      <div className="mt-10 text-center">
        <Link to="/studio?stage=1">
          <PrimaryButton className="px-8 py-4 text-base">
            Try it yourself <ArrowRight size={17} />
          </PrimaryButton>
        </Link>
      </div>
    </div>
  );
}
