# CINEMORA AI — Story & Animation Studio

## Providers
- Google Gemini: story generation, storyboard generation, and scene prompt refinement.
- Agnes AI (`agnes-image-2.5-flash`): all story-scene image generation.
- Browser animation: Three.js / Framer Motion; no video-generation API is required.

## Configure environment
1. Copy `.env.example` to `.env` in the project root.
2. Add your private `GEMINI_API_KEY` and `AGNES_API_KEY`.
3. Keep `.env` out of Git. The `.gitignore` already excludes it.
4. Restart the Node.js server after changing `.env`.

Example:

```env
GEMINI_TEXT_MODEL=gemini-3.8-flash
GEMINI_FAST_MODEL=gemini-3.5-flash-lite
GEMINI_API_KEY=YOUR_GOOGLE_GEMINI_API_KEY
GEMINI_REQUEST_TIMEOUT_MS=180000

AGNES_BASE_URL=https://apihub.agnes-ai.com/v1
AGNES_IMAGE_MODEL=agnes-image-2.5-flash
AGNES_IMAGE_SIZE=1K
AGNES_IMAGE_RATIO=16:9
AGNES_IMAGE_RESPONSE_FORMAT=b64_json
AGNES_REQUEST_TIMEOUT_MS=240000
AGNES_API_KEY=YOUR_AGNES_API_KEY

PORT=3001
NODE_ENV=development
```

## Local development

```bash
npm install
npm run dev
```

The app and API are served by the same Node process in the configured development mode.

## API endpoints
- `GET /api/health`
- `GET /api/config/status` — configuration presence only, not a live model test.
- `POST /api/diagnostics/gemini` — sends a small real text-generation request.
- `GET /api/diagnostics/agnes` — checks that the Agnes key is present; does not consume image quota.
- `POST /api/diagnostics/agnes/test-image` — explicitly generates one test image and may consume Agnes quota.
- `POST /api/story/generate`
- `POST /api/storyboard/generate`
- `POST /api/storyboard/scene/regenerate`
- `POST /api/image/generate` — calls Agnes AI and returns base64 image data in the existing frontend response format.

## Image generation behavior
- Agnes endpoint: `POST https://apihub.agnes-ai.com/v1/images/generations`
- `response_format` is placed inside `extra_body`, matching the Agnes API request contract.
- The service accepts either non-empty `data[0].b64_json` or `data[0].url`.
- If Agnes returns a URL, the Node backend downloads the image and returns base64 to the existing frontend.
- Image generation runs sequentially with a 4-second pause between scenes.
- HTTP 429 is not automatically retried. HTTP 503 is surfaced as a queue-busy error so the student can retry manually.

## Production
```bash
npm run build
NODE_ENV=production npm start
```
The production host must run the Node process and supply the environment variables. Static-only hosting cannot run the Express API.

## Session privacy
Student story data and generated image blobs are held in browser memory only. Navigating between stages retains the project. Refreshing or closing the tab clears it. No browser persistence or server-side project storage is used.

## No Supabase
This project does not use Supabase, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, Supabase client SDKs, or Edge Functions.

## Gemini model configuration

Set `GEMINI_TEXT_MODEL` for story writing, `GEMINI_FAST_MODEL` for quick single-scene edits, and optionally `GEMINI_STORYBOARD_MODEL` for structured storyboard generation. When `GEMINI_STORYBOARD_MODEL` is omitted, the storyboard uses `GEMINI_TEXT_MODEL`. Choose only a model ID verified as available to your Google API project. Structured storyboard responses use a simplified JSON Schema, exact scene-count validation, and one bounded repair attempt.


## Detailed AI terminal diagnostics

For local development, detailed AI diagnostics are enabled by default. To control this explicitly, add `AI_DEBUG_LOGS=true` to the root `.env` file.

The terminal prints correlated `[CINEMORA_AI]` JSON events for:
- Gemini story input, complete prompt, raw text/JSON output, usage metadata and validation result.
- Gemini storyboard story input, scene count, JSON schema, each model attempt, raw output, validation issues and final normalized storyboard.
- Gemini single-scene regeneration input/output.
- Agnes image request endpoint, model, prompt, size, ratio, response format, HTTP status, response keys, image MIME type, Base64 length/estimated bytes and elapsed time.
- Final frontend API request status and duration.

Security: API keys, Authorization headers and Base64 image bodies are always redacted. Prompt/story content can appear in local development logs; do not enter personal or sensitive information. Set `AI_DEBUG_LOGS=false` to disable verbose logs. Production verbose logging is off unless explicitly enabled.

### Automated mock tests (no API quota consumed)

```bash
npm run test:server
```

These tests mock Agnes HTTP responses and verify the request URL, authorization header shape, JSON payload, Base64 response parsing, URL response downloading, missing-key handling, HTTP 429/503 mapping, log redaction and memory-only session cleanup. They do not make live Agnes or Gemini requests.


## Compact AI context and token efficiency

CINEMORA keeps the full short story in the browser for student reading and script export, but it does **not** send that full text to every later model call. The AI request pipeline is intentionally summarized:

- **Stage 1 — Story Creator (Gemini):** generates a compact story with a 25–35 word synopsis, four short plot beats, and a 120–160 word story text.
- **Stage 2 — Story Director (Gemini):** receives only title, synopsis, genre, mood, setting, up to four short character descriptions, and four capped plot beats. The full `storyText` is omitted from the request.
- **Scene regeneration (Gemini):** receives the compact story context, the relevant characters for the selected scene, and only the scene fields needed to revise it.
- **Stage 3 — Illustration (Agnes AI):** receives one self-contained scene image prompt and visual style. It does not receive the complete story or previous conversation.
- **Stage 4 — Animation Theatre:** uses the generated scene images and narration locally in the browser; it makes no additional LLM request.

The terminal logs show approximate input-token estimates (characters divided by four) and provider-returned usage metadata when available. The estimate is diagnostic only; Google usage metadata is authoritative for Gemini token counts.

Run compact-context checks with:

```bash
npm run test:server
```

## Local neural narration (HeadTTS + Kokoro)

CINEMORA can generate real WAV narration for each storyboard scene using the local HeadTTS/Kokoro engine. Gemini continues to generate the story and storyboard; Agnes continues to generate illustrations. HeadTTS does not require a paid audio API key.

### One-time setup on Windows

Prerequisites: Node.js 22+, Git for Windows, and an internet connection for the initial repository/model/voice downloads.

From the project root in PowerShell:

```powershell
npm run tts:setup
```

This clones the official `met4citizen/HeadTTS` repository into `tools/HeadTTS`, installs its dependencies, and copies CINEMORA's local CPU configuration. The Kokoro model and voice files are downloaded by HeadTTS on first startup and may take time and disk space.

### Start CINEMORA and narration together

```powershell
npm run dev
```

If `tools/HeadTTS` is installed, `scripts/dev.mjs` starts the local HeadTTS service on port `8882` alongside the CINEMORA Node server. If HeadTTS has not been installed, CINEMORA still opens and uses browser speech synthesis as a fallback.

To start only the narration service in a separate terminal:

```powershell
npm run tts:start
```

Check the service through the application backend:

```text
http://localhost:3001/api/audio/health
```

### How scene narration works

- The Animation Theatre sends only the current scene's narration (maximum 500 characters) to `POST /api/audio/synthesize`.
- The Node backend calls HeadTTS at `HEADTTS_BASE_URL/v1/synthesize` using WAV output.
- HeadTTS returns Base64 WAV audio plus word start times and durations.
- The browser creates an in-memory Blob URL and plays the WAV with an HTML audio element.
- Word timings drive the caption highlight and the real audio duration controls scene transitions.
- The next scene is pre-generated while the current scene plays where possible.
- Audio Blobs and object URLs are held in component memory only and are revoked when the theatre unmounts. No audio is written to IndexedDB, localStorage, sessionStorage, or server files.

### Local settings

These optional values can be added to the root `.env`:

```dotenv
HEADTTS_BASE_URL=http://127.0.0.1:8882
HEADTTS_DEFAULT_VOICE=af_bella
HEADTTS_LANGUAGE=en-us
HEADTTS_DEFAULT_SPEED=1
HEADTTS_TIMEOUT_MS=180000
HEADTTS_AUTOSTART=true
```

Available starter voices configured by this project are `af_bella` and `am_fenrir`. HeadTTS/Kokoro currently focuses on English (`en-us`). The Animation Theatre offers browser speech as a fallback when the local engine is offline.

### Publishing note

`127.0.0.1:8882` is a local service on the same machine as the CINEMORA Node server. It works for local development/kiosk use. A cloud-published CINEMORA deployment cannot reach a HeadTTS service running on your personal laptop. For cloud publishing, deploy HeadTTS alongside the app on the same host/private network, or implement a browser-local HeadTTS endpoint for each client. Do not leave the local URL as the cloud production target.

### Security and session behavior

The TTS endpoint is a local companion service; the Node backend keeps its URL server-side. Generated audio is temporary browser memory only. Refreshing the browser clears the story and all generated narration, as required by the kiosk session design.
