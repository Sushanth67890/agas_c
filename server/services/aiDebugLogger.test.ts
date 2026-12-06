import test from 'node:test';
import assert from 'node:assert/strict';
import { aiLog } from './aiDebugLogger.js';

test('AI log redaction keeps secrets and Base64 image bodies out of terminal output', () => {
  const original = console.log;
  const oldMode = process.env.AI_DEBUG_LOGS;
  let line = '';
  console.log = ((value?: unknown) => { line = String(value ?? ''); }) as typeof console.log;
  process.env.AI_DEBUG_LOGS = 'true';
  try {
    aiLog('Agnes', 'test', 'REQUEST', 'logger-test', {
      apiKey: 'very-secret-key',
      authorization: 'Bearer very-secret-key',
      prompt: 'A detailed mountain image prompt',
      b64_json: 'A'.repeat(500),
      output: { text: 'real model text output' },
    });
    assert.match(line, /REDACTED/);
    assert.doesNotMatch(line, /very-secret-key/);
    assert.ok(!line.includes('A'.repeat(500)), 'Base64 image data must not appear in logs');
    assert.match(line, /detailed mountain image prompt/);
    assert.match(line, /real model text output/);
  } finally {
    console.log = original;
    if (oldMode === undefined) delete process.env.AI_DEBUG_LOGS;
    else process.env.AI_DEBUG_LOGS = oldMode;
  }
});
