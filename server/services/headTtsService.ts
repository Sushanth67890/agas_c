import { aiLog } from './aiDebugLogger.js';

export class HeadTtsError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 502) {
    super(message);
    this.name = 'HeadTtsError';
    this.code = code;
    this.status = status;
  }
}

export interface HeadTtsResult {
  audio: string;
  words: string[];
  wtimes: number[];
  wdurations: number[];
  audioEncoding: 'wav';
  durationMs: number;
  voice: string;
  language: string;
  speed: number;
}

export interface HeadTtsOptions {
  sceneId: string;
  text: string;
  voice?: string;
  speed?: number;
  requestId: string;
}

export function getHeadTtsSettings() {
  return {
    baseUrl: (process.env.HEADTTS_BASE_URL?.trim() || 'http://127.0.0.1:8882').replace(/\/+$/, ''),
    defaultVoice: process.env.HEADTTS_DEFAULT_VOICE?.trim() || 'af_bella',
    language: process.env.HEADTTS_LANGUAGE?.trim() || 'en-us',
    defaultSpeed: readSpeed(process.env.HEADTTS_DEFAULT_SPEED, 1),
    timeoutMs: readPositiveInt(process.env.HEADTTS_TIMEOUT_MS, 180000),
  };
}

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readSpeed(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0.25 && parsed <= 4 ? parsed : fallback;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new HeadTtsError('HEADTTS_TIMEOUT', 'Local narration took too long. Check the HeadTTS service and try again.', 504);
    }
    throw new HeadTtsError('HEADTTS_UNAVAILABLE', 'Cannot connect to the local HeadTTS service. Start it with npm run tts:start or npm run dev after setup.', 503);
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHeadTtsHealth(): Promise<{ available: boolean; message: string; baseUrl: string }> {
  const settings = getHeadTtsSettings();
  try {
    const response = await fetchWithTimeout(settings.baseUrl, { method: 'GET' }, 3500);
    const body = (await response.text()).slice(0, 300);
    const available = response.ok && (/headtts/i.test(body) || response.status === 200);
    return {
      available,
      baseUrl: settings.baseUrl,
      message: available
        ? 'Local HeadTTS service is responding.'
        : `HeadTTS responded with HTTP ${response.status}. Check its console.`,
    };
  } catch (error) {
    return {
      available: false,
      baseUrl: settings.baseUrl,
      message: error instanceof Error ? error.message : 'Local HeadTTS service is unavailable.',
    };
  }
}

export async function synthesizeWithHeadTts(options: HeadTtsOptions): Promise<HeadTtsResult> {
  const settings = getHeadTtsSettings();
  const text = options.text.replace(/\s+/g, ' ').trim();
  if (!text) throw new HeadTtsError('EMPTY_NARRATION', 'This scene has no narration text to speak.', 400);
  if (text.length > 500) throw new HeadTtsError('NARRATION_TOO_LONG', 'Scene narration must be 500 characters or fewer. Shorten the narration and try again.', 400);

  const voice = (options.voice || settings.defaultVoice).trim();
  const speed = options.speed ?? settings.defaultSpeed;
  if (!voice || voice.length > 60) throw new HeadTtsError('INVALID_TTS_VOICE', 'Choose a valid local narration voice.', 400);
  if (!Number.isFinite(speed) || speed < 0.25 || speed > 4) throw new HeadTtsError('INVALID_TTS_SPEED', 'Narration speed must be between 0.25x and 4x.', 400);

  const startedAt = Date.now();
  aiLog('HeadTTS', 'audio/synthesize', 'PROVIDER_REQUEST', options.requestId, {
    sceneId: options.sceneId,
    endpoint: `${settings.baseUrl}/v1/synthesize`,
    input: text,
    inputCharacters: text.length,
    voice,
    language: settings.language,
    speed,
    audioEncoding: 'wav',
  });

  const response = await fetchWithTimeout(`${settings.baseUrl}/v1/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      input: text,
      voice,
      language: settings.language,
      speed,
      audioEncoding: 'wav',
    }),
  }, settings.timeoutMs);

  let payload: Record<string, unknown>;
  try {
    payload = await response.json() as Record<string, unknown>;
  } catch {
    throw new HeadTtsError('HEADTTS_INVALID_RESPONSE', 'HeadTTS returned an unreadable response. Check the local TTS console.', 502);
  }

  if (!response.ok) {
    const providerMessage = typeof payload.error === 'string' ? payload.error : `HeadTTS returned HTTP ${response.status}.`;
    const code = response.status === 429 ? 'HEADTTS_BUSY' : response.status >= 500 ? 'HEADTTS_PROVIDER_ERROR' : 'HEADTTS_REQUEST_REJECTED';
    const status = response.status === 429 ? 429 : response.status >= 500 ? 502 : 400;
    aiLog('HeadTTS', 'audio/synthesize', 'PROVIDER_ERROR', options.requestId, {
      sceneId: options.sceneId,
      httpStatus: response.status,
      providerMessage,
      elapsedMs: Date.now() - startedAt,
    });
    throw new HeadTtsError(code, providerMessage, status);
  }

  const audio = typeof payload.audio === 'string' ? payload.audio : '';
  if (!audio || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) {
    throw new HeadTtsError('HEADTTS_NO_AUDIO', 'HeadTTS did not return valid Base64 WAV audio for this scene.', 502);
  }

  const words = Array.isArray(payload.words) ? payload.words.filter((item): item is string => typeof item === 'string') : [];
  const wtimes = Array.isArray(payload.wtimes) ? payload.wtimes.filter((item): item is number => typeof item === 'number' && Number.isFinite(item)) : [];
  const wdurations = Array.isArray(payload.wdurations) ? payload.wdurations.filter((item): item is number => typeof item === 'number' && Number.isFinite(item)) : [];
  const durationMs = wtimes.reduce((max, start, index) => Math.max(max, start + (wdurations[index] || 0)), 0);

  const result: HeadTtsResult = {
    audio,
    words,
    wtimes,
    wdurations,
    audioEncoding: 'wav',
    durationMs,
    voice,
    language: settings.language,
    speed,
  };

  aiLog('HeadTTS', 'audio/synthesize', 'PROVIDER_RESPONSE', options.requestId, {
    sceneId: options.sceneId,
    httpStatus: response.status,
    audioEncoding: 'wav',
    audioBase64Characters: audio.length,
    estimatedAudioBytes: Math.floor((audio.length * 3) / 4),
    wordCount: words.length,
    timingEntries: Math.min(wtimes.length, wdurations.length),
    durationMs,
    voice,
    elapsedMs: Date.now() - startedAt,
  });

  return result;
}
