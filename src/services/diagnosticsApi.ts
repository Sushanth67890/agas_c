import { invokeCinemora, parseResult, ApiFailure } from './apiClient';

export interface GeminiDiagnostic {
  connected: boolean;
  model: string;
  message: string;
  sample: string;
}

export async function testGeminiConnection(): Promise<GeminiDiagnostic> {
  const res = await invokeCinemora('POST', 'diagnostics/gemini');
  return parseResult(res, (body) => ({
    connected: body.connected === true,
    model: typeof body.model === 'string' ? body.model : 'unknown',
    message: typeof body.message === 'string' ? body.message : 'Diagnostic complete.',
    sample: typeof body.sample === 'string' ? body.sample : '',
  }));
}

export interface AgnesDiagnostic {
  connected: boolean;
  model: string;
  mimeType: string;
  imageBytes: number;
}

export async function testAgnesConnection(): Promise<AgnesDiagnostic> {
  const res = await invokeCinemora('POST', 'diagnostics/agnes/test-image');
  return parseResult(res, (body) => ({
    connected: body.connected === true,
    model: typeof body.model === 'string' ? body.model : 'unknown',
    mimeType: typeof body.mimeType === 'string' ? body.mimeType : 'image/png',
    imageBytes: typeof body.imageBytes === 'number' ? body.imageBytes : 0,
  }));
}

export interface AudioDiagnostic {
  available: boolean;
  provider: string;
  baseUrl?: string;
  message: string;
}

export async function testAudioConnection(): Promise<AudioDiagnostic> {
  const res = await invokeCinemora('GET', 'audio/health');
  return parseResult(res, (body) => ({
    available: body.available === true,
    provider: typeof body.provider === 'string' ? body.provider : 'HeadTTS / Kokoro',
    baseUrl: typeof body.baseUrl === 'string' ? body.baseUrl : undefined,
    message: typeof body.message === 'string' ? body.message : 'Health check complete.',
  }));
}

export { ApiFailure };
