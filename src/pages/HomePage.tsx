import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Film,
  Palette,
  Play,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Clock,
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
    desc: 'Type one big idea. The AI writes a full story with characters, a conflict, and a happy ending.',
    to: '/studio?stage=1',
    cta: 'Start writing',
  },
  {
    num: '02',
    icon: Film,
    title: 'AI Story Director',
    desc: 'The AI becomes your film director: a character bible and a scene-by-scene storyboard with camera moves.',
    to: '/studio?stage=2',
    cta: 'Direct scenes',
  },
  {
    num: '03',
    icon: Palette,
    title: 'AI Illustration Studio',
    desc: 'Every scene gets a cinematic illustration in one consistent visual style, ready for the big screen.',
    to: '/studio?stage=3',
    cta: 'Illustrate',
  },
  {
    num: '04',
    icon: Play,
    title: 'Animation Theatre',
    desc: 'Your story plays like a film: Ken Burns camera moves, cross-dissolves, narration, and subtitles.',
    to: '/theatre',
    cta: 'Watch it play',
  },
];

export function HomePage() {
  const project = useStoryStore((s) => s.project);
  const [heroImgExists, setHeroImgExists] = useState(false);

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
              <Link to={card.to} className="group block h-full">
                <GlassPanel className="flex h-full flex-col p-6 transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-primary/40 group-hover:shadow-xl group-hover:shadow-primary/10">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/25 to-cyan-accent/15 text-primary-bright">
                      <card.icon size={20} />
                    </span>
                    <span className="text-3xl font-black text-white/5 transition group-hover:text-primary/25">
                      {card.num}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold">{card.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                    {card.desc}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-bright">
                    {card.cta}
                    <ArrowRight
                      size={15}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </span>
                </GlassPanel>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
