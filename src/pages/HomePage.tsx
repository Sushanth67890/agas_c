import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Film,
  Palette,
  Play,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Clock,
  ChevronDown,
} from 'lucide-react';
import { FloatingStorybook } from '@/three/FloatingStorybook';
import { assets } from '@/assetManifest';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useStoryStore } from '@/store/storyStore';

const STAGE_CARDS = [
  {
    num: '01',
    icon: BookOpen,
    title: 'Story Creator',
    desc: 'Start with an idea. Create an original story.',
    detail: 'You provide a story idea, pick a genre like Fantasy Adventure or Mystery, and choose a mood such as Magical or Exciting. The AI then writes a complete story with characters and plot beats — in seconds.',
    exampleIn: '"A little robot discovers a magical forest." — Genre: Fantasy Adventure · Mood: Magical',
    exampleOut: 'Title: "Bolt and the Glowing Woods" — a full story with a beginning, an exciting middle, and a warm ending.',
    to: '/studio?stage=1',
    cta: 'Explore Story Creation',
  },
  {
    num: '02',
    icon: Film,
    title: 'AI Story Director',
    desc: 'Watch AI organize your imagination into a movie storyboard.',
    detail: 'The AI acts like a film director. It splits your story into scenes, plans camera angles like close-ups and aerial views, chooses lighting, writes dialogue and narration — and builds a Character Bible so everyone looks consistent.',
    exampleIn: 'The finished story + "6 scenes, cinematic style"',
    exampleOut: 'Scene cards: "Scene 3 — Close-up, moonlight, Ember looks at the frozen waterfall..." with editable details.',
    to: '/studio?stage=2',
    cta: 'Explore AI Director',
  },
  {
    num: '03',
    icon: Palette,
    title: 'AI Illustration Studio',
    desc: 'Bring your characters and environments to life.',
    detail: 'Each scene gets a cinematic 16:9 illustration generated from its visual prompt. A basic prompt gives a simple picture; adding detail about lighting, mood and camera framing changes the result — try a before-and-after prompt yourself in the studio.',
    exampleIn: '"Ember at the waterfall, moonlight, mist, close-up"',
    exampleOut: 'A polished scene illustration in your chosen visual style (sample artwork shown in demos).',
    to: '/studio?stage=3',
    cta: 'Explore Illustration',
  },
  {
    num: '04',
    icon: Play,
    title: 'Animation Theatre',
    desc: 'Experience your story as an animated movie.',
    detail: 'Still images gain cinematic camera movement and cross-dissolves, while a local voice engine narrates every scene. Subtitles highlight each word using real audio timestamps, right in your browser — no video file needed.',
    exampleIn: 'Scene images + narration audio + word timings',
    exampleOut: 'A playable movie: Ken Burns moves, dissolves, narration, word-synced subtitles.',
    to: '/theatre',
    cta: 'Explore Animation',
  },
];

export function HomePage() {
  const project = useStoryStore((s) => s.project);
  const [heroImgExists, setHeroImgExists] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setHeroImgExists(true);
    img.src = assets.heroBackground;
  }, []);

  return (
    <div className="relative">
      {/* Hero */}
      <section className="relative overflow-hidden">
        {heroImgExists && (
          <div
            className="absolute inset-0 bg-cover bg-center opacity-25"
            style={{ backgroundImage: `url(${assets.heroBackground})` }}
          />
        )}
        <div className="aurora absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-base" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-24 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
          <div className="text-center lg:text-left">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary-bright">
                <Sparkles size={13} /> AI Story &amp; Animation Studio · Kiosk #12 · Classes 6–10
              </span>
            </motion.div>
            <motion.h1
              className="mt-6 text-4xl font-black leading-[120%] tracking-tight sm:text-5xl lg:text-6xl"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1 }}
            >
              Your Imagination Deserves{' '}
              <span className="bg-gradient-to-r from-primary-bright via-primary to-cyan-accent bg-clip-text text-transparent text-glow">
                The Big Screen.
              </span>
            </motion.h1>
            <motion.p
              className="mx-auto mt-6 max-w-xl text-lg leading-[150%] text-ink-muted lg:mx-0"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
            >
              Turn your simplest ideas into stories, illustrations and cinematic
              experiences with AI.
            </motion.p>
            <motion.div
              className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.3 }}
            >
              <Link to={project?.story ? '/studio?stage=2' : '/studio?stage=1'}>
                <PrimaryButton className="px-8 py-4 text-base">
                  {project?.story ? 'Continue My Story' : 'Create My Story'}
                  <ArrowRight size={18} />
                </PrimaryButton>
              </Link>
              <Link to="/behind-scenes">
                <PrimaryButton variant="secondary" className="px-8 py-4 text-base">
                  Explore How It Works
                </PrimaryButton>
              </Link>
            </motion.div>
            <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs text-ink-muted lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-400" /> Safe for students
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-cyan-accent" /> 15-minute auto-reset kiosk session
              </span>
            </div>
          </div>

          <motion.div
            className="h-[340px] sm:h-[420px]"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.2 }}
          >
            <FloatingStorybook className="h-full w-full" />
          </motion.div>
        </div>
      </section>

      {/* Four stages */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            One journey, four magical stages
          </h2>
          <p className="mt-3 text-ink-muted">
            From a single sentence to a cinematic story — all in one session.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STAGE_CARDS.map((card, i) => (
            <motion.div
              key={card.num}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              <GlassPanel
                className={`flex h-full flex-col p-6 transition-all duration-300 ${
                  expanded === card.num
                    ? 'border-primary/50 shadow-xl shadow-primary/15 -translate-y-1'
                    : 'hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10'
                }`}
              >
                <button
                  onClick={() => setExpanded(expanded === card.num ? null : card.num)}
                  aria-expanded={expanded === card.num}
                  className="flex h-full flex-1 flex-col text-left"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/25 to-cyan-accent/15 text-primary-bright">
                      <card.icon size={20} />
                    </span>
                    <span className="text-3xl font-black text-white/5 transition group-hover:text-primary/25">
                      {card.num}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{card.desc}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-primary-bright">
                    {expanded === card.num ? 'Hide details' : 'See how it works'}
                    <ChevronDown size={12} className={`transition-transform ${expanded === card.num ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                <AnimatePresence>
                  {expanded === card.num && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-col gap-2.5 pt-4">
                        <p className="text-xs leading-relaxed text-ink">{card.detail}</p>
                        <div className="rounded-lg bg-white/5 p-2.5 text-[11px] text-ink-muted">
                          <span className="font-bold text-ink-muted/70">In: </span>
                          <span className="whitespace-pre-line">{card.exampleIn}</span>
                        </div>
                        <div className="rounded-lg bg-emerald-500/5 p-2.5 text-[11px] text-ink-muted">
                          <span className="font-bold text-emerald-300">Out: </span>
                          <span className="whitespace-pre-line">{card.exampleOut}</span>
                        </div>
                        <Link to={card.to} className="mt-1">
                          <PrimaryButton className="w-full px-4 py-2.5 text-xs">
                            {card.cta} <ArrowRight size={13} />
                          </PrimaryButton>
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </GlassPanel>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
