import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clapperboard, Plus, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { useStoryStore } from '@/store/storyStore';
import { ConfirmDialog } from './ConfirmDialog';

const LINKS = [
  { to: '/', label: 'How It Works' },
  { to: '/behind-scenes', label: 'Behind Scenes' },
  { to: '/studio', label: 'AI Studio' },
  { to: '/theatre', label: 'Animation Theatre' },
];

export function Navbar() {
  const navigate = useNavigate();
  const project = useStoryStore((s) => s.project);
  const endSession = useStoryStore((s) => s.endSession);
  const [fullscreen, setFullscreen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setFullscreen(true));
    } else {
      document.exitFullscreen?.().then(() => setFullscreen(false));
    }
  };

  const reset = async () => {
    await endSession();
    setConfirmReset(false);
    navigate('/');
    window.location.reload();
  };

  return (
    <header className="glass-strong sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex flex-shrink-0 items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-cyan-accent shadow-lg shadow-primary/30">
            <Clapperboard size={18} className="text-white" />
          </span>
          <span className="bg-gradient-to-r from-primary-bright via-primary to-cyan-accent bg-clip-text text-lg font-black tracking-tight text-transparent">
            CINEMORA AI
          </span>
        </Link>

        <nav className="no-scrollbar ml-2 hidden flex-1 items-center gap-1 overflow-x-auto md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `relative rounded-lg px-3.5 py-2 text-sm font-medium transition min-h-[44px] flex items-center ${
                  isActive
                    ? 'text-primary-bright'
                    : 'text-ink-muted hover:bg-white/5 hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      className="absolute inset-0 rounded-lg bg-primary/20"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{l.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex flex-shrink-0 items-center gap-2">
          <button
            onClick={() => navigate('/theatre')}
            className="hidden min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-medium text-ink transition hover:bg-white/10 sm:flex"
            aria-label="Open Animation Theatre"
          >
            Theatre {project?.story ? '●' : '○'}
          </button>
          <button
            onClick={() => navigate('/studio?stage=1&new=1')}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-dim px-4 text-sm font-semibold text-white shadow-lg shadow-primary/25 transition hover:brightness-110"
          >
            <Plus size={16} /> <span className="hidden sm:inline">New Story</span>
          </button>
          <button
            onClick={toggleFullscreen}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10"
            aria-label={fullscreen ? 'Exit fullscreen' : 'Kiosk fullscreen'}
          >
            {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <button
            onClick={() => setConfirmReset(true)}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink-muted transition hover:bg-red-500/15 hover:text-red-300"
            aria-label="Reset kiosk session"
          >
            <RotateCcw size={17} />
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      <nav className="no-scrollbar flex gap-1 overflow-x-auto border-t border-white/5 px-3 py-2 md:hidden" aria-label="Mobile">
        {LINKS.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            className={({ isActive }) =>
              `flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
                isActive ? 'bg-primary/20 text-primary-bright' : 'text-ink-muted'
              }`
            }
          >
            {l.label}
          </NavLink>
        ))}
      </nav>

      <ConfirmDialog
        open={confirmReset}
        title="Reset the kiosk?"
        message="This ends the session and deletes the current story, storyboard and illustrations from this device. This cannot be undone."
        confirmLabel="Reset Kiosk"
        destructive
        onConfirm={() => void reset()}
        onCancel={() => setConfirmReset(false)}
      />
    </header>
  );
}
