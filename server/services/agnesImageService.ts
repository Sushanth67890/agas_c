import { randomUUID } from 'node:crypto';
import { aiLog } from './aiDebugLogger.js';

export interface AgnesImageOptions {
  prompt: string;
  sceneId: string;
  requestId?: string;
}

export interface AgnesImageResult {
  sceneId: string;
  model: string;
  mimeType: string;
  data: string;
}

export class AgnesApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AgnesApiError';
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_BASE_URL = 'https://apihub.agnes-ai.com/v1';
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

function readSetting(name: string, fallback: string): string {
  return (process.env[name]?.trim() || fallback).replace(/\/+$/, '');
}

function timeoutMs(): number {
  const parsed = Number(process.env.AGNES_REQUEST_TIMEOUT_MS || 240000);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 240000;
}

function mapProviderError(status: number, providerMessage: string): AgnesApiError {
  const safeMessage = providerMessage.slice(0, 500);
  if (status === 400) return new AgnesApiError(status, 'AGNES_BAD_REQUEST', safeMessage || 'Agnes rejected the image request. Check the prompt, size and aspect ratio.');
  if (status === 401) return new AgnesApiError(status, 'AGNES_INVALID_API_KEY', 'Agnes AI rejected AGNES_API_KEY. Check the key in the root .env file.');
  if (status === 403) return new AgnesApiError(status, 'AGNES_PERMISSION_DENIED', 'The Agnes account or API key does not have permission to use this image model.');
  if (status === 404) return new AgnesApiError(status, 'AGNES_MODEL_NOT_FOUND', 'Agnes could not find the configured image model or endpoint. Check AGNES_IMAGE_MODEL and AGNES_BASE_URL.');
  if (status === 413) return new AgnesApiError(status, 'AGNES_PAYLOAD_TOO_LARGE', 'The image request is too large. Reduce the prompt or output size.');
  if (status === 429) return new AgnesApiError(status, 'AGNES_RATE_LIMITED', 'Agnes image quota or rate limit was reached. Wait before generating another image.');
  if (status === 503) return new AgnesApiError(status, 'AGNES_QUEUE_FULL', 'Agnes image generation is temporarily busy or its queue is full. Wait a few seconds and try again.');
  if (status >= 500) return new AgnesApiError(status, 'AGNES_SERVICE_ERROR', 'Agnes image generation is temporarily unavailable. Please try again later.');
  return new AgnesApiError(status || 502, 'AGNES_REQUEST_FAILED', safeMessage || 'The Agnes image request failed.');
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AgnesApiError(504, 'AGNES_TIMEOUT', 'Agnes image generation took too long. Please try again.');
    }
    throw new AgnesApiError(502, 'AGNES_NETWORK_ERROR', 'Could not connect to Agnes AI. Check the network and Agnes API status.');
  } finally {
    clearTimeout(timer);
  }
}

function decodeBase64Image(value: string): { data: string; mimeType: string } {
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/s);
  return match
    ? { data: match[2], mimeType: match[1] }
    : { data: value, mimeType: 'image/png' };
}

async function downloadProviderImage(imageUrl: string, ms: number): Promise<{ data: string; mimeType: string }> {
  let parsed: URL;
  try {
    parsed = new URL(imageUrl);
  } catch {
    throw new AgnesApiError(502, 'AGNES_INVALID_IMAGE_URL', 'Agnes returned an invalid image URL.');
  }

  if (parsed.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    throw new AgnesApiError(502, 'AGNES_INVALID_IMAGE_URL', 'Agnes returned an unsupported image URL. Expected a public HTTPS image URL.');
  }

  const response = await fetchWithTimeout(parsed.toString(), { method: 'GET' }, ms);
  if (!response.ok) {
    throw new AgnesApiError(502, 'AGNES_IMAGE_DOWNLOAD_FAILED', `Agnes returned an image URL, but the image download failed (HTTP ${response.status}).`);
  }

  const mimeType = response.headers.get('content-type')?.split(';')[0].trim() || 'image/png';
  if (!mimeType.startsWith('image/')) {
    throw new AgnesApiError(502, 'AGNES_INVALID_IMAGE_RESPONSE', 'The URL returned by Agnes did not contain an image.');
  }

  const contentLength = Number(response.headers.get('content-length') || 0);
  if (contentLength > MAX_IMAGE_BYTES) {
    throw new AgnesApiError(413, 'AGNES_IMAGE_TOO_LARGE', 'The generated image exceeded the 20 MB application limit.');
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0) {
    throw new AgnesApiError(502, 'AGNES_EMPTY_IMAGE', 'Agnes returned an empty image.');
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new AgnesApiError(413, 'AGNES_IMAGE_TOO_LARGE', 'The generated image exceeded the 20 MB application limit.');
  }

  return { data: bytes.toString('base64'), mimeType };
}

export async function generateAgnesImage(
  options: AgnesImageOptions,
): Promise<AgnesImageResult> {
  const apiKey = process.env.AGNES_API_KEY?.trim();
  if (!apiKey) {
    throw new AgnesApiError(503, 'AGNES_NOT_CONFIGURED', 'AGNES_API_KEY is missing from the Node.js server environment. Add it to the root .env file and restart the server.');
  }

  const prompt = options.prompt.trim();
  if (prompt.length < 8) {
    throw new AgnesApiError(400, 'AGNES_BAD_REQUEST', 'The image prompt must contain at least 8 characters.');
  }

  const baseUrl = readSetting('AGNES_BASE_URL', DEFAULT_BASE_URL);
  const model = readSetting('AGNES_IMAGE_MODEL', 'agnes-image-2.5-flash');
  const size = process.env.AGNES_IMAGE_SIZE?.trim() || '1K';
  const ratio = process.env.AGNES_IMAGE_RATIO?.trim() || '16:9';
  const responseFormat = process.env.AGNES_IMAGE_RESPONSE_FORMAT?.trim() || 'b64_json';
  const ms = timeoutMs();

  // Keep this request aligned with the working Agnes Python example:
  // response_format belongs inside extra_body, not at the top level.
  const payload = {
    model,
    prompt,
    n: 1,
    size,
    ratio,
    extra_body: {
      response_format: responseFormat,
    },
  };
  const requestId = options.requestId || randomUUID();
  const startedAt = Date.now();
  const endpoint = `${baseUrl}/images/generations`;

  // Local development logs deliberately show the complete prompt and request settings.
  // The API key and response Base64 bytes are never logged.
  aiLog('Agnes', 'image/generate', 'REQUEST', requestId, {
    endpoint,
    model,
    sceneId: options.sceneId,
    size,
    ratio,
    n: 1,
    responseFormat,
    timeoutMs: ms,
    promptLength: prompt.length,
    prompt,
    requestBody: payload,
    authorization: 'Bearer [REDACTED]',
  });

  const response = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    },
    ms,
  );

  const rawBody = await response.text();
  let result: { data?: Array<{ b64_json?: string; url?: string; mime_type?: string; mimeType?: string }>; error?: { message?: string; code?: string; type?: string } };
  try {
    result = JSON.parse(rawBody);
  } catch {
    aiLog('Agnes', 'image/generate', 'INVALID_JSON_RESPONSE', requestId, {
      httpStatus: response.status,
      elapsedMs: Date.now() - startedAt,
      contentType: response.headers.get('content-type'),
      responseBodyPreview: rawBody.slice(0, 3000),
    });
    throw new AgnesApiError(502, 'AGNES_INVALID_RESPONSE', 'Agnes returned a response that was not valid JSON.');
  }

  aiLog('Agnes', 'image/generate', 'HTTP_RESPONSE', requestId, {
    httpStatus: response.status,
    statusText: response.statusText,
    elapsedMs: Date.now() - startedAt,
    contentType: response.headers.get('content-type'),
    responseKeys: Object.keys(result),
    dataCount: result.data?.length || 0,
    firstImageKeys: result.data?.[0] ? Object.keys(result.data[0]) : [],
    firstImageMimeType: result.data?.[0]?.mime_type || result.data?.[0]?.mimeType || null,
    firstImageBase64Length: result.data?.[0]?.b64_json?.length || 0,
    firstImageUrl: result.data?.[0]?.url || null,
    providerError: result.error || null,
  });

  if (!response.ok) {
    const mapped = mapProviderError(response.status, result.error?.message || rawBody || response.statusText);
    aiLog('Agnes', 'image/generate', 'PROVIDER_ERROR', requestId, {
      code: mapped.code,
      httpStatus: mapped.status,
      message: mapped.message,
      responseBodyPreview: rawBody.slice(0, 3000),
      elapsedMs: Date.now() - startedAt,
    });
    throw mapped;
  }

  const image = result.data?.find((item) =>
    (typeof item.b64_json === 'string' && item.b64_json.length > 0) ||
    (typeof item.url === 'string' && item.url.length > 0),
  );

  if (!image) {
    aiLog('Agnes', 'image/generate', 'EMPTY_IMAGE_RESULT', requestId, {
      elapsedMs: Date.now() - startedAt,
      responseKeys: Object.keys(result),
      dataCount: result.data?.length || 0,
    });
    throw new AgnesApiError(502, 'AGNES_NO_IMAGE', 'Agnes accepted the request but did not return image data or an image URL.');
  }

  if (image.b64_json) {
    const decoded = decodeBase64Image(image.b64_json);
    const finished = {
      sceneId: options.sceneId,
      model,
      mimeType: image.mime_type || image.mimeType || decoded.mimeType,
      data: decoded.data,
    };
    aiLog('Agnes', 'image/generate', 'IMAGE_READY', requestId, {
      sceneId: options.sceneId,
      model,
      mimeType: finished.mimeType,
      base64Characters: finished.data.length,
      estimatedImageBytes: Math.floor((finished.data.length * 3) / 4),
      elapsedMs: Date.now() - startedAt,
      outputFormat: 'b64_json',
    });
    return finished;
  }

  aiLog('Agnes', 'image/generate', 'DOWNLOADING_IMAGE_URL', requestId, {
    imageUrl: image.url,
    elapsedMs: Date.now() - startedAt,
  });
  const downloaded = await downloadProviderImage(image.url!, ms);
  const finished = {
    sceneId: options.sceneId,
    model,
    mimeType: image.mime_type || image.mimeType || downloaded.mimeType,
    data: downloaded.data,
  };
  aiLog('Agnes', 'image/generate', 'IMAGE_READY', requestId, {
    sceneId: options.sceneId,
    model,
    mimeType: finished.mimeType,
    base64Characters: finished.data.length,
    estimatedImageBytes: Math.floor((finished.data.length * 3) / 4),
    elapsedMs: Date.now() - startedAt,
    outputFormat: 'url_downloaded_to_base64',
  });
  return finished;
}

export function isAgnesConfigured(): boolean {
  return Boolean(process.env.AGNES_API_KEY?.trim());
}

export function getAgnesModel(): string {
  return readSetting('AGNES_IMAGE_MODEL', 'agnes-image-2.5-flash');
}
