import { invokeCinemora, parseResult, ApiFailure } from './apiClient';

export interface NarrationHealth {
  available: boolean;
  provider: string;
  message: string;
  baseUrl?: string;
}

export interface GeneratedNarration {
  sceneId: string;
  provider: 'headtts-kokoro';
  voice: string;
  language: string;
  speed: number;
  blob: Blob;
  words: string[];
  wtimes: number[];
  wdurations: number[];
  durationMs: number;
}

export async function checkNarrationHealth(): Promise<NarrationHealth> {
  try {
    const response = await invokeCinemora('GET', 'audio/health');
    return parseResult(response, (body) => ({
      available: body.available === true,
      provider: typeof body.provider === 'string' ? body.provider : 'HeadTTS / Kokoro',
      message: typeof body.message === 'string' ? body.message : 'Local narration status received.',
      baseUrl: typeof body.baseUrl === 'string' ? body.baseUrl : undefined,
    }));
  } catch (error) {
    return {
      available: false,
      provider: 'HeadTTS / Kokoro',
      message: error instanceof Error ? error.message : 'Cannot reach the CINEMORA backend.',
    };
  }
}

export async function generateSceneNarration(
  sceneId: string,
  text: string,
  voice: string,
  speed: number,
): Promise<GeneratedNarration> {
  const response = await invokeCinemora('POST', 'audio/synthesize', {
    sceneId,
    text,
    voice,
    speed,
  });

  return parseResult(response, (body) => {
    const audioBase64 = typeof body.audio === 'string' ? body.audio : '';
    if (!audioBase64) {
      throw new ApiFailure('HEADTTS_NO_AUDIO', 'The local narration engine returned no audio.');
    }

    let binary: string;
    try {
      binary = atob(audioBase64);
    } catch {
      throw new ApiFailure('HEADTTS_INVALID_AUDIO', 'The local narration engine returned invalid audio data.');
    }

    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

    const words = Array.isArray(body.words)
      ? body.words.filter((item): item is string => typeof item === 'string')
      : [];
    const wtimes = Array.isArray(body.wtimes)
      ? body.wtimes.filter((item): item is number => typeof item === 'number' && Number.isFinite(item))
      : [];
    const wdurations = Array.isArray(body.wdurations)
      ? body.wdurations.filter((item): item is number => typeof item === 'number' && Number.isFinite(item))
      : [];

    const durationMs = typeof body.durationMs === 'number' && body.durationMs > 0
      ? body.durationMs
      : wtimes.reduce((max, start, index) => Math.max(max, start + (wdurations[index] || 0)), 0);

    return {
      sceneId,
      provider: 'headtts-kokoro',
      voice: typeof body.voice === 'string' ? body.voice : voice,
      language: typeof body.language === 'string' ? body.language : 'en-us',
      speed: typeof body.speed === 'number' ? body.speed : speed,
      blob: new Blob([bytes], { type: 'audio/wav' }),
      words,
      wtimes,
      wdurations,
      durationMs,
    };
  });
}
