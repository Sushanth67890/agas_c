import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  VolumeX,
  Volume2,
  Maximize,
  Minimize,
  Settings,
  Loader2,
} from 'lucide-react';
import type { Scene } from '@/types/story';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { checkNarrationHealth, generateSceneNarration, type GeneratedNarration } from '@/services/audioApi';

export interface PlayerScene {
  scene: Scene;
  imageUrl: string | null;
}

interface CachedNarration extends GeneratedNarration {
  objectUrl: string;
}

export function StoryPlayer({
  scenes,
  heading,
  onExit,
}: {
  scenes: PlayerScene[];
  heading?: string;
  onExit?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [ttsHealth, setTtsHealth] = useState<{ available: boolean; message: string } | null>(null);
  const [ttsVoice, setTtsVoice] = useState('af_bella');
  const [browserVoiceURI, setBrowserVoiceURI] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [activeNarration, setActiveNarration] = useState<CachedNarration | null>(null);
  const [activeNarrationSceneId, setActiveNarrationSceneId] = useState<string | null>(null);
  const [durationOverrides, setDurationOverrides] = useState<Record<string, number>>({});

  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const narrationCacheRef = useRef<Map<string, CachedNarration>>(new Map());
  const requestTokenRef = useRef(0);
  const playSceneAtRef = useRef<((targetIndex: number) => Promise<void>) | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const speechStopRef = useRef<() => void>(() => undefined);
  const speechSpeakRef = useRef<((text: string, options: { rate: number; voiceURI: string | null; volume?: number }, onEnd?: () => void) => void) | null>(null);
  const isBrowserFallbackRef = useRef(false);
  const { voices, speak, stop, supported } = useSpeechSynthesis();
  const current = scenes[index];

  useEffect(() => {
    speechStopRef.current = stop;
    speechSpeakRef.current = speak;
  }, [speak, stop]);

  const durations = useMemo(
    () => scenes.map((item) => Math.max(3, durationOverrides[item.scene.id] ?? item.scene.durationSeconds)),
    [scenes, durationOverrides],
  );
  const totalDuration = useMemo(() => durations.reduce((sum, value) => sum + value, 0), [durations]);
  const elapsedBefore = useMemo(() => durations.slice(0, index).reduce((sum, value) => sum + value, 0), [durations, index]);

  useEffect(() => {
    let active = true;
    void checkNarrationHealth().then((health) => {
      if (active) setTtsHealth({ available: health.available, message: health.message });
    });
    return () => { active = false; };
  }, []);

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const stopEngines = useCallback(() => {
    requestTokenRef.current += 1;
    clearFallbackTimer();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    speechStopRef.current();
    setPlaying(false);
    setAudioLoading(false);
  }, [clearFallbackTimer]);

  const ensureNarration = useCallback(async (scene: Scene): Promise<CachedNarration> => {
    const key = `${scene.id}|${ttsVoice}|${rate.toFixed(1)}`;
    const cached = narrationCacheRef.current.get(key);
    if (cached) return cached;

    const text = (scene.narration || scene.description || scene.dialogue || '').trim();
    if (!text) throw new Error('This scene has no narration text. Add narration in Story Director first.');

    const generated = await generateSceneNarration(scene.id, text, ttsVoice, rate);
    const objectUrl = URL.createObjectURL(generated.blob);
    const entry: CachedNarration = { ...generated, objectUrl };
    narrationCacheRef.current.set(key, entry);
    if (generated.durationMs > 0) {
      setDurationOverrides((previous) => ({ ...previous, [scene.id]: generated.durationMs / 1000 }));
    }
    return entry;
  }, [rate, ttsVoice]);

  const advanceAfterScene = useCallback((finishedIndex: number, token: number) => {
    if (token !== requestTokenRef.current) return;
    clearFallbackTimer();
    if (finishedIndex < scenes.length - 1) {
      void playSceneAtRef.current?.(finishedIndex + 1);
    } else {
      setPlaying(false);
      setAudioLoading(false);
    }
  // playSceneAt is intentionally held in a ref to avoid stale closures in audio callbacks.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearFallbackTimer, scenes.length]);

  const playSceneAt = useCallback(async (targetIndex: number) => {
    const safeIndex = Math.max(0, Math.min(scenes.length - 1, targetIndex));
    const item = scenes[safeIndex];
    if (!item) return;

    const token = requestTokenRef.current + 1;
    requestTokenRef.current = token;
    clearFallbackTimer();
    audioRef.current?.pause();
    speechStopRef.current();
    setIndex(safeIndex);
    setElapsed(0);
    setAudioError(null);
    setActiveNarration(null);
    setActiveNarrationSceneId(null);
    setPlaying(true);

    const text = (item.scene.narration || item.scene.description || item.scene.dialogue || '').trim();

    if (ttsHealth?.available && text) {
      setAudioLoading(true);
      try {
        const narration = await ensureNarration(item.scene.scene);
        if (token !== requestTokenRef.current) return;

        setActiveNarration(narration);
        setActiveNarrationSceneId(item.scene.id);
        setAudioLoading(false);

        const audio = audioRef.current;
        if (!audio) throw new Error('The audio player is not ready.');
        if (audio.src !== narration.objectUrl) audio.src = narration.objectUrl;
        audio.dataset.sceneId = item.scene.id;
        audio.currentTime = 0;
        audio.muted = muted;
        audio.playbackRate = 1;
        try {
          await audio.play();
          setPlaying(true);
          // Generate the next scene while this scene is playing, avoiding a pause at the cut.
          const next = scenes[safeIndex + 1];
          if (next) void ensureNarration(next.scene).catch((error) => {
            console.warn('[CINEMORA TTS] Next scene pre-generation failed; it will retry at playback:', error);
          });
        } catch (playError) {
          setPlaying(false);
          setAudioError('Narration is ready. Press Play again to allow the browser to start audio playback.');
        }
        return;
      } catch (error) {
        if (token !== requestTokenRef.current) return;
        setAudioLoading(false);
        setAudioError(error instanceof Error ? `${error.message} Using browser narration as a fallback.` : 'Local narration failed. Using browser narration as a fallback.');
      }
    }

    // Browser speech is a fallback when the local HeadTTS companion is not installed or reachable.
    setActiveNarration(null);
    setActiveNarrationSceneId(null);
    const sceneDuration = Math.max(3, item.scene.durationSeconds);
    const startTime = Date.now();
    const silentFallback = muted || !supported || !text;
    fallbackTimerRef.current = window.setInterval(() => {
      const value = Math.min(sceneDuration, (Date.now() - startTime) / 1000);
      setElapsed(value);
      if (silentFallback && value >= sceneDuration) {
        clearFallbackTimer();
        advanceAfterScene(safeIndex, token);
      }
    }, 100);

    if (!muted && supported && text) {
      speechSpeakRef.current?.(text, { rate, voiceURI: browserVoiceURI, volume: 1 }, () => {
        advanceAfterScene(safeIndex, token);
      });
    } else if (!supported && !muted) {
      setAudioError('Neither local HeadTTS nor browser speech is available. Captions and visual playback remain available.');
    }
  }, [advanceAfterScene, browserVoiceURI, clearFallbackTimer, ensureNarration, muted, rate, scenes, supported, ttsHealth?.available]);

  useEffect(() => { playSceneAtRef.current = playSceneAt; }, [playSceneAt]);

  const goToScene = useCallback((targetIndex: number) => {
    const safeIndex = Math.max(0, Math.min(scenes.length - 1, targetIndex));
    stopEngines();
    setIndex(safeIndex);
    setElapsed(0);
    setActiveNarration(null);
    setActiveNarrationSceneId(null);
    setAudioError(null);
  }, [scenes.length, stopEngines]);

  const handlePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (playing) {
      if (audioLoading) {
        requestTokenRef.current += 1;
        setAudioLoading(false);
      }
      if (activeNarrationSceneId && audio && !audio.paused) audio.pause();
      else if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.pause();
      setPlaying(false);
      clearFallbackTimer();
      return;
    }

    if (activeNarrationSceneId === current?.scene.id && audio?.src && audio.dataset.sceneId === current?.scene.id && audio.readyState >= 2) {
      audio.muted = muted;
      void audio.play().then(() => setPlaying(true)).catch(() => setAudioError('Press Play once more to start audio playback.'));
      return;
    }

    if (audioError && activeNarration && audio?.src) {
      audio.muted = muted;
      void audio.play().then(() => { setPlaying(true); setAudioError(null); }).catch(() => setAudioError('The browser blocked playback. Press Play again.'));
      return;
    }

    if (isBrowserFallbackRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPlaying(true);
      const sceneDuration = Math.max(3, current?.scene.durationSeconds ?? 3);
      let lastTick = Date.now();
      const token = requestTokenRef.current;
      fallbackTimerRef.current = window.setInterval(() => {
        const now = Date.now();
        const delta = (now - lastTick) / 1000;
        lastTick = now;
        setElapsed((value) => {
          const next = Math.min(sceneDuration, value + delta);
          if (muted && value < sceneDuration && next >= sceneDuration) {
            advanceAfterScene(index, token);
          }
          return next;
        });
      }, 100);
      return;
    }

    void playSceneAtRef.current?.(index);
  }, [activeNarration, activeNarrationSceneId, advanceAfterScene, audioError, audioLoading, clearFallbackTimer, current, index, muted, playing]);

  const restart = useCallback(() => {
    void playSceneAtRef.current?.(0);
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    return () => {
      requestTokenRef.current += 1;
      clearFallbackTimer();
      speechStopRef.current();
      audioRef.current?.pause();
      narrationCacheRef.current.forEach((entry) => URL.revokeObjectURL(entry.objectUrl));
      narrationCacheRef.current.clear();
    };
  }, [clearFallbackTimer]);

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      void stageRef.current.requestFullscreen?.().then(() => setFullscreen(true));
    } else {
      void document.exitFullscreen?.().then(() => setFullscreen(false));
    }
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)) return;
      if (event.key === ' ') {
        event.preventDefault();
        handlePlayPause();
      } else if (event.key === 'ArrowRight') goToScene(index + 1);
      else if (event.key === 'ArrowLeft') goToScene(index - 1);
      else if (event.key === 'Escape' && onExit) onExit();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goToScene, handlePlayPause, index, onExit]);

  // This ref lets playback controls distinguish local WAV audio from Web Speech fallback.
  useEffect(() => { isBrowserFallbackRef.current = !ttsHealth?.available || Boolean(audioError && !activeNarration); }, [activeNarration, audioError, ttsHealth?.available]);

  const onAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.currentTime)) setElapsed(audio.currentTime);
  };

  const onAudioMetadata = () => {
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && current) {
      setDurationOverrides((previous) => ({ ...previous, [current.scene.id]: audio.duration }));
    }
  };

  const onAudioEnded = () => {
    advanceAfterScene(index, requestTokenRef.current);
  };

  if (!current) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl bg-surface text-ink-muted">
        No scenes to play yet.
      </div>
    );
  }

  const subtitle = current.scene.narration || current.scene.dialogue || '';
  const currentWordIndex = activeNarration && activeNarrationSceneId === current.scene.id
    ? activeNarration.wtimes.findIndex((start, wordIndex) => {
        const end = start + (activeNarration.wdurations[wordIndex] || 0);
        return elapsed * 1000 >= start && elapsed * 1000 < end;
      })
    : -1;

  return (
    <div className="flex w-full flex-col gap-4" ref={stageRef}>
      <audio ref={audioRef} preload="none" onTimeUpdate={onAudioTimeUpdate} onLoadedMetadata={onAudioMetadata} onEnded={onAudioEnded} onError={() => { if (audioRef.current?.src) setAudioError('The generated narration audio could not be decoded by this browser. Try generating the scene narration again.'); }} />
      {heading && (
        <div className="text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
        </div>
      )}
      <div
        className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl shadow-primary/10"
        role="region"
        aria-label="Animation stage"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={current.scene.id}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeInOut' }}
          >
            {current.imageUrl ? (
              <motion.img
                src={current.imageUrl}
                alt={`Scene ${current.scene.sequence}: ${current.scene.title}`}
                className="h-full w-full object-cover"
                initial={{ scale: 1.08, x: '-1.5%' }}
                animate={playing ? { scale: 1.18, x: '1.5%' } : { scale: 1.1, x: '0%' }}
                transition={{ duration: durations[index] + 1.2, ease: 'linear' }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/25 via-surface to-cyan-accent/15">
                <p className="px-8 text-center text-lg font-medium text-ink">{current.scene.title}</p>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
          </motion.div>
        </AnimatePresence>

        {subtitle && showCaptions && (
          <div className="pointer-events-none absolute inset-x-0 bottom-12 z-[5] flex justify-center px-6 sm:bottom-14">
            <p
              className="max-w-4xl text-center text-base font-extrabold leading-relaxed sm:text-xl"
              style={{
                color: '#FFFFFF',
                background: 'transparent',
                textShadow: '0 2px 3px rgba(0,0,0,0.98), 0 4px 10px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,1)',
                WebkitTextStroke: '0.25px rgba(0,0,0,0.45)',
              }}
            >
              {activeNarration && activeNarrationSceneId === current.scene.id && activeNarration.words.length
                ? activeNarration.words.map((word, wordIndex) => (
                    <span key={`${wordIndex}-${word}`} className={wordIndex === currentWordIndex ? 'text-white' : 'text-white/90'}>
                      {word}
                    </span>
                  ))
                : subtitle}
            </p>
          </div>
        )}

        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <span className="rounded-lg bg-black/50 px-3 py-1 text-xs font-medium text-white/90">
            Scene {current.scene.sequence} of {scenes.length} — {current.scene.title}
          </span>
          <button
            onClick={() => setShowSettings((value) => !value)}
            className="rounded-lg bg-black/50 p-2 text-white hover:bg-black/70"
            aria-label="Narration settings"
          >
            <Settings size={18} />
          </button>
        </div>

        {showSettings && (
          <div className="glass-strong absolute right-4 top-14 z-10 w-72 rounded-xl p-4 text-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="font-semibold text-ink">Narration settings</p>
              <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${ttsHealth?.available ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-200'}`}>
                {ttsHealth === null ? 'Checking…' : ttsHealth.available ? 'NEURAL AUDIO READY' : 'BROWSER FALLBACK'}
              </span>
            </div>
            {ttsHealth?.available ? (
              <label className="mb-3 block text-xs text-ink-muted">
                Neural voice
                <select
                  value={ttsVoice}
                  onChange={(event) => setTtsVoice(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-surface px-2 py-2 text-ink"
                  disabled={playing || audioLoading}
                >
                  <option value="af_bella">Bella – warm female voice</option>
                  <option value="am_fenrir">Fenrir – male voice</option>
                </select>
              </label>
            ) : (
              <>
                <p className="mb-2 text-xs leading-relaxed text-amber-200">Local Kokoro audio is not running. Browser speech will be used where available.</p>
                {supported && (
                  <label className="mb-3 block text-xs text-ink-muted">
                    Browser voice
                    <select
                      value={browserVoiceURI ?? ''}
                      onChange={(event) => setBrowserVoiceURI(event.target.value || null)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-surface px-2 py-2 text-ink"
                    >
                      <option value="">Default browser voice</option>
                      {voices.filter((voice) => voice.lang.toLowerCase().startsWith('en')).map((voice) => (
                        <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
            <label className="block text-xs text-ink-muted">
              Speaking speed: {rate.toFixed(1)}x
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.1}
                value={rate}
                onChange={(event) => setRate(Number(event.target.value))}
                className="mt-2 w-full accent-primary"
                disabled={playing || audioLoading}
              />
            </label>
            {ttsHealth && <p className="mt-3 text-[10px] leading-relaxed text-ink-muted">{ttsHealth.message}</p>}
            <button
              type="button"
              onClick={async () => {
                setTtsHealth(null);
                const health = await checkNarrationHealth();
                setTtsHealth({ available: health.available, message: health.message });
              }}
              className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              Retry local audio connection
            </button>
          </div>
        )}

        {audioLoading && (
          <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center">
            <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/55 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xl">
              <Loader2 size={14} className="animate-spin" /> Preparing scene narration…
            </div>
          </div>
        )}

        {!playing && !audioLoading && (
          <button
            onClick={handlePlayPause}
            className="absolute inset-0 m-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/90 text-white shadow-2xl shadow-primary/40 transition hover:scale-105"
            aria-label="Play"
          >
            <Play size={32} className="ml-1" fill="currentColor" />
          </button>
        )}
      </div>

      {audioError && (
        <p className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-center text-xs text-amber-200">
          {audioError}
        </p>
      )}
      {!ttsHealth?.available && ttsHealth !== null && !audioError && (
        <p className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-center text-xs text-amber-200">
          Local neural audio is not connected. Start HeadTTS with <strong>npm run tts:start</strong>; browser narration is available as a fallback.
        </p>
      )}

      {/* Timeline */}
      <div>
        <div className="mb-1.5 flex justify-between text-xs text-ink-muted">
          <span>{Math.round(elapsedBefore + elapsed)}s / {Math.round(totalDuration)}s</span>
          <span>{audioLoading ? 'Preparing audio' : playing ? 'Playing' : 'Paused'}</span>
        </div>
        <div className="flex gap-1">
          {scenes.map((item, sceneIndex) => (
            <button
              key={item.scene.id}
              onClick={() => goToScene(sceneIndex)}
              className="group relative h-6 overflow-hidden rounded-md transition-all"
              style={{ flexGrow: durations[sceneIndex] }}
              aria-label={`Go to scene ${sceneIndex + 1}: ${item.scene.title}`}
            >
              <div className={`absolute inset-0 rounded-md transition-colors ${sceneIndex < index ? 'bg-emerald-400/50' : sceneIndex === index ? 'bg-primary' : 'bg-white/10 group-hover:bg-white/25'}`} />
              {sceneIndex === index && playing && (
                <div className="absolute inset-y-0 left-0 rounded-md bg-white/30" style={{ width: `${Math.min(100, (elapsed / Math.max(0.1, durations[sceneIndex])) * 100)}%` }} />
              )}
              <span className="relative z-10 text-[10px] font-bold text-white">{sceneIndex + 1}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button onClick={restart} aria-label="Restart" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10"><RotateCcw size={18} /></button>
        <button onClick={() => goToScene(index - 1)} disabled={index === 0} aria-label="Previous scene" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10 disabled:opacity-30"><SkipBack size={18} /></button>
        <button onClick={handlePlayPause} disabled={audioLoading} aria-label={playing ? 'Pause' : 'Play'} className="flex min-h-[44px] min-w-[64px] items-center justify-center rounded-xl bg-gradient-to-r from-primary to-primary-dim px-6 text-white shadow-lg shadow-primary/25 disabled:opacity-60">
          {playing ? <Pause size={22} /> : <Play size={22} fill="currentColor" />}
        </button>
        <button onClick={() => goToScene(index + 1)} disabled={index === scenes.length - 1} aria-label="Next scene" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10 disabled:opacity-30"><SkipForward size={18} /></button>
        <button onClick={() => setMuted((value) => !value)} aria-label={muted ? 'Unmute narration' : 'Mute narration'} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        <button onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10">{fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}</button>
        <button
          type="button"
          onClick={() => setShowCaptions((visible) => !visible)}
          aria-label={showCaptions ? 'Turn captions off' : 'Turn captions on'}
          aria-pressed={showCaptions}
          title={showCaptions ? 'Captions on' : 'Captions off'}
          className={`flex min-h-[44px] min-w-[48px] items-center justify-center rounded-xl border px-3 text-sm font-black tracking-tight transition-all ${showCaptions ? 'border-primary/60 bg-primary/20 text-white shadow-lg shadow-primary/15' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10'}`}
        >CC</button>
        {onExit && <button onClick={onExit} className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-ink hover:bg-white/10">Exit Theatre</button>}
      </div>
      <div className="flex items-center justify-center gap-2 text-[11px] text-ink-muted">
        <Volume2 size={13} />
        {ttsHealth?.available ? 'Kokoro neural narration with word-level subtitle timing' : 'Browser speech fallback; subtitles remain available'}
      </div>
    </div>
  );
}
