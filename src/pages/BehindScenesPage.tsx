import { useState } from 'react';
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
  ChevronRight,
  Info,
} from 'lucide-react';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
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
    title: 'Story Structure',
    student: 'Your idea becomes a real story with a title and full text.',
    input: 'The story plan',
    output: 'Title, synopsis, characters, and full story text you can download.',
    how: 'The AI returns structured JSON (a labelled data format). The app checks it is complete before showing it to you.',
  },
  {
    id: 'bible',
    icon: Users,
    title: 'Character Bible',
    student: 'Each character gets a fixed look: hair, clothes, colors, personality.',
    input: 'The finished story',
    output: 'An identity card for every character, reused in every scene.',
    how: 'The same visual description is pasted into every scene prompt so the AI draws the same character each time. It guides the images, but is not pixel-perfect.',
  },
  {
    id: 'scenes',
    icon: Clapperboard,
    title: 'Scene Planning',
    student: 'The story is split into 4, 6 or 8 movie scenes.',
    input: 'Story + character bible',
    output: 'Scene cards with camera framing, lighting, dialogue and narration.',
    how: 'The AI acts like a film director, planning each shot. You can edit, reorder, add or delete scenes.',
  },
  {
    id: 'images',
    icon: ImageIcon,
    title: 'Image Generation',
    student: 'Every scene gets one beautiful 16:9 illustration.',
    input: 'Scene description + character looks + chosen visual style',
    output: 'A still image for each scene, stored safely on your device.',
    how: 'A Gemini image model creates still pictures. If the image quota runs out, the app shows clearly-labelled sample images instead — it never pretends a sample was AI-generated.',
  },
  {
    id: 'animation',
    icon: MonitorPlay,
    title: 'Browser Animation',
    student: 'The still images start to move like a film.',
    input: 'Scene images + durations + narration text',
    output: 'Ken Burns zooms, cross-dissolves, subtitles and spoken narration.',
    how: 'Important: this is not AI-generated video. A browser animation engine adds camera movement and transitions to the still images — like a moving picture book.',
  },
  {
    id: 'final',
    icon: PartyPopper,
    title: 'Final Story',
    student: 'Play your movie in the Animation Theatre!',
    input: 'Everything you made',
    output: 'A playable, narrated animated story you can replay and download as a script.',
    how: 'The theatre plays your whole story end to end. When you finish, reset the kiosk so the next student starts fresh.',
  },
];

export function BehindScenesPage() {
  const [active, setActive] = useState<string>('gemini');
  const node = NODES.find((n) => n.id === active)!;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
          Discover How AI Brings Stories To Life
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-ink-muted">
          Tap any step in the pipeline to see what happens behind the scenes.
        </p>
      </div>

      {/* Pipeline */}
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
            {i < NODES.length - 1 && <ChevronRight size={14} className="text-ink-muted/40" />}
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
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                Example input
              </p>
              <p className="text-sm leading-relaxed text-ink">{node.input}</p>
            </div>
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-4">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                Example output
              </p>
              <p className="text-sm leading-relaxed text-ink">{node.output}</p>
            </div>
            {node.id === 'images' && (
              <div className="overflow-hidden rounded-xl">
                <img
                  src={assets.storyScenes.glowingForest}
                  alt="Sample scene illustration"
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />
                <p className="bg-black/50 p-2 text-center text-[11px] text-amber-300">
                  Sample image — shown to explain the pipeline
                </p>
              </div>
            )}
          </div>
        </GlassPanel>
      </motion.div>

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
