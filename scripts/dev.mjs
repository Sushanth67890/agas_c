import 'dotenv/config';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const headTtsDir = path.join(projectRoot, 'tools', 'HeadTTS');
const headTtsEntry = path.join(headTtsDir, 'modules', 'headtts-node.mjs');
const headTtsConfig = path.join(headTtsDir, 'headtts-node.cinemora.json');
const children = [];
let shuttingDown = false;

function startChild(label, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: options.cwd || projectRoot,
    stdio: 'inherit',
    env: { ...process.env, ...(options.env || {}) },
  });
  child.on('error', (error) => {
    console.error(`[${label}] Could not start: ${error.message}`);
  });
  children.push({ label, child });
  return child;
}

const shouldStartHeadTts = process.env.HEADTTS_AUTOSTART?.trim().toLowerCase() !== 'false';
if (shouldStartHeadTts && existsSync(headTtsEntry) && existsSync(headTtsConfig)) {
  console.log('[HeadTTS] Starting local Kokoro narration service on port 8882...');
  console.log('[HeadTTS] First startup may download model and voice assets.');
  startChild('HeadTTS', process.execPath, [headTtsEntry, '--config', 'headtts-node.cinemora.json'], { cwd: headTtsDir });
} else {
  console.log('[HeadTTS] Local narration companion not installed. Run npm run tts:setup once to enable neural audio.');
  console.log('[HeadTTS] CINEMORA will use browser speech fallback when available.');
}

const server = startChild('CINEMORA', process.execPath, ['--import', 'tsx', 'server/index.ts'], {
  env: { NODE_ENV: 'development' },
});

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const { child } of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 250).unref();
}

server.on('exit', (code) => {
  if (!shuttingDown) shutdown(code ?? 1);
});
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
