import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { HomePage } from '@/pages/HomePage';
import { BehindScenesPage } from '@/pages/BehindScenesPage';
import { AIStudioPage } from '@/pages/AIStudioPage';
import { AnimationTheatrePage } from '@/pages/AnimationTheatrePage';
import { useStoryStore } from '@/store/storyStore';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { fetchConfig } from '@/services/apiClient';
import {
  IDLE_TIMEOUT_MINUTES,
  IDLE_WARNING_SECONDS,
  MAX_SESSION_HOURS,
  cleanupExpiredSessions,
} from '@/storage/sessionRepository';

function IdleSessionManager({ children }: { children: React.ReactNode }) {
  const project = useStoryStore((s) => s.project);
  const endSession = useStoryStore((s) => s.endSession);
  const { stop } = useSpeechSynthesis();
  const [warning, setWarning] = useState<null | 'idle' | 'lifetime'>(null);
  const [countdown, setCountdown] = useState(IDLE_WARNING_SECONDS);
  const [dismissedLifetime, setDismissedLifetime] = useState(false);

  useEffect(() => {
    if (!project) return;
    const startedAt = project.createdAt;
    const lifetime = window.setInterval(() => {
      if (Date.now() - startedAt > MAX_SESSION_HOURS * 3_600_000) {
        setWarning((w) => w ?? 'lifetime');
      }
    }, 60_000);

    let idleTimer: number | null = null;
    let countdownTimer: number | null = null;

    const scheduleIdle = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setWarning((w) => {
          if (w === 'lifetime') return w;
          setCountdown(IDLE_WARNING_SECONDS);
          return 'idle';
        });
      }, IDLE_TIMEOUT_MINUTES * 60_000);
    };

    const onActivity = () => {
      if (warning !== 'idle') scheduleIdle();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true }),
    );
    scheduleIdle();

    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      if (countdownTimer) window.clearInterval(countdownTimer);
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(lifetime);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.sessionId, project?.createdAt]);

  useEffect(() => {
    if (warning !== 'idle') return;
    const timer = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          window.clearInterval(timer);
          void (async () => {
            stop();
            await endSession();
            window.location.reload();
          })();
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [warning, stop, endSession]);

  useEffect(() => {
    void cleanupExpiredSessions();
  }, []);

  if (!warning || (warning === 'lifetime' && dismissedLifetime)) return <>{children}</>;

  return (
    <>
      {children}
      <div className="fixed inset-x-0 top-20 z-[80] flex justify-center px-4">
        <motion.div
          className="glass-strong flex max-w-lg items-start gap-3 rounded-2xl border-amber-400/30 p-5 shadow-2xl"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-300" />
          <div className="text-sm">
            {warning === 'idle' ? (
              <>
                <p className="font-bold text-ink">Are you still there?</p>
                <p className="mt-1 text-ink-muted">
                  The kiosk will reset in {countdown} seconds to keep your work
                  private. Touch the screen to keep going.
                </p>
              </>
            ) : (
              <>
                <p className="font-bold text-ink">Session time limit</p>
                <p className="mt-1 text-ink-muted">
                  Kiosk sessions last at most 2 hours. Save your story script and
                  wrap up soon — press dismiss if you still need a moment.
                </p>
                <button
                  onClick={() => setDismissedLifetime(true)}
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-ink hover:bg-white/20"
                >
                  <X size={13} /> Dismiss
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </>
  );
}

function AIStatusBanner() {
  const [config, setConfig] = useState<Awaited<ReturnType<typeof fetchConfig>> | null>(null);
  useEffect(() => {
    let active = true;
    void fetchConfig().then((value) => { if (active) setConfig(value); });
    return () => { active = false; };
  }, []);
  if (!config || config.configured) return null;
  return (
    <div className="border-b border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-center text-xs text-amber-200" role="status">
      {config.message || 'The CINEMORA AI backend is not configured. Check the Node.js server and root .env file.'}
      {' '}You can still explore the studio and sample content.
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const initSession = useStoryStore((s) => s.initSession);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void initSession().finally(() => setReady(true));
  }, [initSession]);

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-base">
        <ScrollToTop />
        <AIStatusBanner />
        <Navbar />
        <IdleSessionManager>
          <AnimatePresence mode="wait">
            <motion.main
              key="content"
              className="flex-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: ready ? 1 : 0.4 }}
              transition={{ duration: 0.4 }}
            >
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/behind-scenes" element={<BehindScenesPage />} />
                <Route path="/studio" element={<AIStudioPage />} />
                <Route path="/theatre" element={<AnimationTheatrePage />} />
                <Route path="*" element={<HomePage />} />
              </Routes>
            </motion.main>
          </AnimatePresence>
          <footer className="border-t border-white/5 py-6 text-center text-xs text-ink-muted/60">
            CINEMORA AI — Imagine It. Create It. Experience It. · Kiosk #12 ·
            Classes 6–10
          </footer>
        </IdleSessionManager>
      </div>
    </BrowserRouter>
  );
}
