import { useEffect, useState } from 'react';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

export function useIdleSession(options: {
  onWarn: () => void;
  onExpire: () => void;
  warningSeconds?: number;
  timeoutMinutes?: number;
}): { ActivityHeartbeat: () => React.ReactNode } {
  const { onWarn, onExpire, warningSeconds = 60, timeoutMinutes = 15 } = options;
  const [Heartbeat] = useState(() => {
    let warned = false;
    let timer: number | null = null;

    const reset = () => {
      warned = false;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!warned) {
          warned = true;
          onWarn();
          timer = window.setTimeout(() => {
            onExpire();
          }, warningSeconds * 1000);
        }
      }, timeoutMinutes * 60_000);
    };

    const HeartbeatComponent = (): React.ReactNode => {
      useEffect(() => {
        const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
        const handler = () => reset();
        events.forEach((e) => window.addEventListener(e, handler, { passive: true }));
        reset();
        return () => {
          events.forEach((e) => window.removeEventListener(e, handler));
          if (timer) window.clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return null;
    };
    return HeartbeatComponent;
  });
  return { ActivityHeartbeat: Heartbeat };
}
