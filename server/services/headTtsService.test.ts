import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';
import { checkHeadTtsHealth, synthesizeWithHeadTts, HeadTtsError } from './headTtsService.js';

let server: Server;
let baseUrl = '';
let lastPayload: Record<string, unknown> | null = null;
const originalBaseUrl = process.env.HEADTTS_BASE_URL;

before(async () => {
  server = createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('HeadTTS local server');
      return;
    }
    if (req.method === 'POST' && req.url === '/v1/synthesize') {
      let body = '';
      for await (const chunk of req) body += chunk.toString();
      lastPayload = JSON.parse(body) as Record<string, unknown>;
      if (lastPayload.input === 'simulate-429') {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Worker queue is busy' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        audio: Buffer.from('RIFF_TEST_WAV').toString('base64'),
        words: ['Ember ', 'smiled.'],
        wtimes: [100, 400],
        wdurations: [250, 500],
        audioEncoding: 'wav',
      }));
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not start test server');
  baseUrl = `http://127.0.0.1:${address.port}`;
  process.env.HEADTTS_BASE_URL = baseUrl;
});

after(async () => {
  if (originalBaseUrl === undefined) delete process.env.HEADTTS_BASE_URL;
  else process.env.HEADTTS_BASE_URL = originalBaseUrl;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('HeadTTS health endpoint reports the local service as available', async () => {
  const result = await checkHeadTtsHealth();
  assert.equal(result.available, true);
  assert.equal(result.baseUrl, baseUrl);
});

test('HeadTTS synthesis sends expected options and returns WAV plus word timings', async () => {
  const result = await synthesizeWithHeadTts({
    sceneId: 'scene-1',
    text: 'Ember smiled.',
    voice: 'af_bella',
    speed: 1,
    requestId: 'test-request-1',
  });
  assert.equal(lastPayload?.input, 'Ember smiled.');
  assert.equal(lastPayload?.voice, 'af_bella');
  assert.equal(lastPayload?.language, 'en-us');
  assert.equal(lastPayload?.audioEncoding, 'wav');
  assert.equal(result.audioEncoding, 'wav');
  assert.equal(result.words.length, 2);
  assert.equal(result.durationMs, 900);
  assert.ok(result.audio.length > 0);
});

test('HeadTTS rejects narration over the documented 500-character limit', async () => {
  await assert.rejects(
    synthesizeWithHeadTts({ sceneId: 'scene-long', text: 'x'.repeat(501), requestId: 'test-request-2' }),
    (error: unknown) => error instanceof HeadTtsError && error.code === 'NARRATION_TOO_LONG',
  );
});

test('HeadTTS maps rate limiting into a useful error', async () => {
  await assert.rejects(
    synthesizeWithHeadTts({ sceneId: 'scene-busy', text: 'simulate-429', requestId: 'test-request-3' }),
    (error: unknown) => error instanceof HeadTtsError && error.code === 'HEADTTS_BUSY' && error.status === 429,
  );
});
