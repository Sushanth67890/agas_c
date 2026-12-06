type LogDetails = Record<string, unknown>;

function debugEnabled(): boolean {
  const setting = process.env.AI_DEBUG_LOGS?.trim().toLowerCase();
  if (setting === 'true') return true;
  if (setting === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

function clip(value: string, max = 24000): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max)}\n...[truncated ${value.length - max} characters]`;
}

function sanitizeForLog(value: unknown, key = ''): unknown {
  if (/api.?key|authorization|bearer|secret|password|access.?token/i.test(key)) return '[REDACTED]';
  if (typeof value === 'string') {
    if (/^(https?:\/\/)/i.test(value) && /url/i.test(key)) {
      try {
        const url = new URL(value);
        return `${url.origin}${url.pathname}${url.search ? '?[query-redacted]' : ''}`;
      } catch { /* keep non-URL string */ }
    }
    if (/b64|base64|image.?data|^data$/i.test(key) && value.length > 256) {
      return `[IMAGE_DATA_REDACTED length=${value.length}]`;
    }
    return clip(value);
  }
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = sanitizeForLog(childValue, childKey);
    }
    return out;
  }
  return value;
}

export function aiLog(
  provider: 'Gemini' | 'Agnes' | 'HeadTTS' | 'CINEMORA',
  operation: string,
  event: string,
  requestId: string,
  details: LogDetails = {},
): void {
  if (!debugEnabled()) return;
  const sanitized = sanitizeForLog(details) as LogDetails;
  const entry = {
    timestamp: new Date().toISOString(),
    requestId,
    provider,
    operation,
    event,
    ...sanitized,
  };
  console.log(`[CINEMORA_AI] ${JSON.stringify(entry)}`);
}

export function logText(value: string, max = 24000): string {
  return clip(value, max);
}
