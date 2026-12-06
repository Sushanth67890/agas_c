export interface AppConfig {
  success: boolean;
  configured: boolean;
  geminiConfigured?: boolean;
  agnesConfigured?: boolean;
  providers?: { text: string; image: string };
  imageSettings?: { size: string; ratio: string };
  models: { text: string; fast: string; image: string; imageFallback: string };
  runtime: string;
  message: string;
}

let cached: AppConfig | null = null;

export async function fetchConfig(force = false): Promise<AppConfig> {
  if (cached && !force) return cached;
  try {
    const res = await invokeCinemora('GET', 'config/status');
    const body = await res.json();
    if (!res.ok || body.success !== true) {
      return { success: false, configured: false, models: { text: '', fast: '', image: '', imageFallback: '' }, runtime: 'unknown', message: body.message || 'Could not read server configuration.' };
    }
    cached = body as AppConfig;
    return cached;
  } catch (error) {
    return { success: false, configured: false, models: { text: '', fast: '', image: '', imageFallback: '' }, runtime: 'unknown', message: error instanceof Error ? error.message : 'Could not connect to the CINEMORA backend.' };
  }
}

export async function invokeCinemora(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<Response> {
  const normalizedPath = path.replace(/^\/+/, '');
  const url = `/api/${normalizedPath}`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 210_000);
  try {
    return await fetch(url, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      signal: controller.signal,
      cache: 'no-store',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiFailure('TIMEOUT', 'The request took too long. Please try again.');
    }
    throw new ApiFailure('BACKEND_UNAVAILABLE', 'Cannot connect to the CINEMORA Node.js backend. Confirm the server is running and try again.');
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface ApiError { code: string; message: string; }

export async function parseResult<T>(
  res: Response,
  extract: (body: Record<string, unknown>) => T,
): Promise<T> {
  let body: Record<string, unknown> | null = null;
  try { body = (await res.json()) as Record<string, unknown>; }
  catch { throw new ApiFailure('INVALID_RESPONSE', 'The backend returned an unreadable response. Check the Node.js server logs.'); }
  if (!res.ok || !body || body.success !== true) {
    const code = typeof body?.code === 'string' ? body.code : `HTTP_${res.status}`;
    const message = typeof body?.message === 'string' ? body.message : `The AI service returned HTTP ${res.status}.`;
    throw new ApiFailure(code, message);
  }
  return extract(body);
}

export class ApiFailure extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.name = 'ApiFailure'; this.code = code; }
}
