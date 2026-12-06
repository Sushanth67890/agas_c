import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

const STAGES = [
  { num: '01', label: 'Story Creator', path: '/studio?stage=1' },
  { num: '02', label: 'AI Story Director', path: '/studio?stage=2' },
  { num: '03', label: 'AI Illustration', path: '/studio?stage=3' },
  { num: '04', label: 'Animation Theatre', path: '/studio?stage=4' },
];

export function StageTracker({ current, availableThrough, onNavigate }: { current: number; availableThrough: number; onNavigate: (stage: number) => void }) {
  return (
    <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar px-1 py-2">
      {STAGES.map((stage, i) => {
        const active = current === i + 1;
        const done = current > i + 1;
        return (
          <div key={stage.num} className="flex items-center flex-shrink-0">
            <button
              type="button"
              disabled={i + 1 > availableThrough}
              onClick={() => onNavigate(i + 1)}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-full px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                active
                  ? 'bg-primary/20 text-primary-bright border border-primary/40'
                  : done
                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-400/20'
                    : 'bg-white/5 text-ink-muted border border-white/10'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                  active
                    ? 'bg-primary text-white'
                    : done
                      ? 'bg-emerald-400 text-base'
                      : 'bg-white/10 text-ink-muted'
                }`}
              >
                {done ? <Check size={11} /> : stage.num}
              </span>
              <span className="hidden sm:inline">{stage.label}</span>
              <span className="sm:hidden">{stage.num}</span>
            </button>
            {i < STAGES.length - 1 && (
              <motion.div
                className="h-px w-3 sm:w-6 bg-gradient-to-r from-white/20 to-white/5 flex-shrink-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
