import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAgnesImage, AgnesApiError } from './agnesImageService.js';

const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };
const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT9sAAAAASUVORK5CYII=';

function restoreEnv() {
  for (const key of ['AGNES_API_KEY', 'AGNES_BASE_URL', 'AGNES_IMAGE_MODEL', 'AGNES_IMAGE_SIZE', 'AGNES_IMAGE_RATIO', 'AGNES_IMAGE_RESPONSE_FORMAT', 'AGNES_REQUEST_TIMEOUT_MS']) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}
function configureEnv() {
  process.env.AGNES_API_KEY = 'unit-test-secret-do-not-log';
  process.env.AGNES_BASE_URL = 'https://apihub.agnes-ai.com/v1';
  process.env.AGNES_IMAGE_MODEL = 'agnes-image-2.5-flash';
  process.env.AGNES_IMAGE_SIZE = '1K';
  process.env.AGNES_IMAGE_RATIO = '16:9';
  process.env.AGNES_IMAGE_RESPONSE_FORMAT = 'b64_json';
  process.env.AGNES_REQUEST_TIMEOUT_MS = '1000';
}

test('Agnes sends the documented text-to-image request and parses Base64 output', async () => {
  configureEnv();
  let requestUrl = '';
  let requestHeaders: HeadersInit | undefined;
  let requestBody: Record<string, unknown> | undefined;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requestUrl = String(input);
    requestHeaders = init?.headers;
    requestBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ data: [{ b64_json: pngBase64, mime_type: 'image/png' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    const result = await generateAgnesImage({ prompt: 'A cinematic golden-hour mountain landscape', sceneId: 'scene-1', requestId: 'test-base64' });
    assert.equal(requestUrl, 'https://apihub.agnes-ai.com/v1/images/generations');
    assert.equal(new Headers(requestHeaders).get('authorization'), 'Bearer unit-test-secret-do-not-log');
    assert.deepEqual(requestBody, {
      model: 'agnes-image-2.5-flash',
      prompt: 'A cinematic golden-hour mountain landscape',
      n: 1,
      size: '1K',
      ratio: '16:9',
      extra_body: { response_format: 'b64_json' },
    });
    assert.equal(result.sceneId, 'scene-1');
    assert.equal(result.model, 'agnes-image-2.5-flash');
    assert.equal(result.mimeType, 'image/png');
    assert.equal(result.data, pngBase64);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test('Agnes downloads and converts URL image responses to Base64', async () => {
  configureEnv();
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(JSON.stringify({ data: [{ url: 'https://apihub.agnes-ai.com/storage/test.png' }] }), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(Buffer.from('fake-png-bytes'), {
      status: 200, headers: { 'content-type': 'image/png' },
    });
  }) as typeof fetch;
  try {
    const result = await generateAgnesImage({ prompt: 'A friendly robot in a magical forest', sceneId: 'scene-url' });
    assert.equal(calls, 2);
    assert.equal(result.sceneId, 'scene-url');
    assert.equal(result.mimeType, 'image/png');
    assert.equal(Buffer.from(result.data, 'base64').toString(), 'fake-png-bytes');
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test('Agnes returns a clear error for a missing API key', async () => {
  delete process.env.AGNES_API_KEY;
  await assert.rejects(
    () => generateAgnesImage({ prompt: 'A valid image prompt', sceneId: 'scene-missing-key' }),
    (error: unknown) => error instanceof AgnesApiError && error.code === 'AGNES_NOT_CONFIGURED' && error.status === 503,
  );
  restoreEnv();
});

test('Agnes maps HTTP 429 to a quota/rate-limit error', async () => {
  configureEnv();
  globalThis.fetch = (async () => new Response(JSON.stringify({ error: { message: 'image queue is full' } }), {
    status: 429, headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  try {
    await assert.rejects(
      () => generateAgnesImage({ prompt: 'A cinematic forest image', sceneId: 'scene-rate-limit' }),
      (error: unknown) => error instanceof AgnesApiError && error.code === 'AGNES_RATE_LIMITED' && error.status === 429,
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});


test('Agnes maps HTTP 503 queue-full responses clearly', async () => {
  configureEnv();
  globalThis.fetch = (async () => new Response(JSON.stringify({ error: { message: 'image queue is full' } }), {
    status: 503, headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  try {
    await assert.rejects(
      () => generateAgnesImage({ prompt: 'A cinematic forest illustration', sceneId: 'scene-queue-full' }),
      (error: unknown) => error instanceof AgnesApiError && error.code === 'AGNES_QUEUE_FULL' && error.status === 503,
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});
