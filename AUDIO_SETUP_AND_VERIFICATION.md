# CINEMORA AI — Local narration setup and verification

## What is included

- Existing CINEMORA React + Node.js + Agnes + compact-context + transparent-caption application.
- Local HeadTTS/Kokoro narration proxy in the Node.js backend.
- Per-scene WAV playback in Animation Theatre.
- Word-level caption highlighting using HeadTTS timestamps.
- Browser Speech Synthesis fallback if HeadTTS is offline.
- Memory-only audio cache: audio Blob URLs are revoked when the player unmounts.
- Windows setup/start scripts for HeadTTS.

## First-time Windows setup

1. Extract the ZIP and open the `project` folder in VS Code.
2. Copy `.env.example` to `.env` if you do not already have a `.env` file. Preserve your existing Gemini and Agnes API keys.
3. Add the `HEADTTS_*` settings shown in `.env.example` to `.env`.
4. Install the main app dependencies:

   ```powershell
   npm ci
   ```

5. Install the local HeadTTS companion service and its dependencies:

   ```powershell
   npm run tts:setup
   ```

   This needs Git and an internet connection. It clones the official HeadTTS repository into `tools/HeadTTS` and installs its dependencies. The Kokoro model and voice assets are downloaded on first startup by that service.

6. Start the complete application:

   ```powershell
   npm run dev
   ```

   `scripts/dev.mjs` starts the Node API/Vite app and, if installed, the HeadTTS local process on port 8882. Use `http://localhost:3001` for CINEMORA.

## Runtime checks

- CINEMORA API: `http://localhost:3001/api/health`
- HeadTTS connection through CINEMORA: `http://localhost:3001/api/audio/health`
- HeadTTS direct service: `http://127.0.0.1:8882/`

In Animation Theatre, open Narration Settings. The status should show **NEURAL AUDIO READY** when HeadTTS is reachable. Select `af_bella` or `am_fenrir`, choose speed, and press Play. The first scene is synthesized on demand; the next scene is pre-generated while the current scene plays.

If the service is offline, the player clearly reports that it is using browser speech where supported. Start it manually with `npm run tts:start`, or rerun `npm run dev` after setup.

## Tests

Run:

```powershell
npm run test:server
npm run typecheck
npm run build
```

The HeadTTS service tests use a local mock HTTP server; they do not consume a real TTS model or API quota.

## Privacy and storage

Scene WAVs are returned to the browser as Base64, converted to Blob URLs, and held only in the StoryPlayer's in-memory cache. No narration audio is written to disk, IndexedDB, localStorage, sessionStorage, or a database. Refreshing the browser clears the project and generated audio.

## Cloud publishing limitation

The default `HEADTTS_BASE_URL=http://127.0.0.1:8882` is for local development/kiosk deployment where the Node backend and HeadTTS process run on the same machine. A cloud-hosted backend cannot reach a TTS process running on your personal laptop. For a cloud deployment, host HeadTTS alongside the Node backend on a private network or implement a browser-local TTS setup. Do not leave a laptop-only localhost endpoint as the cloud production TTS address.
