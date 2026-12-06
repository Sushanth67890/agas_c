# CINEMORA AI — Detailed AI Terminal Logging & Test Guide

## What changed

This update adds correlated, structured terminal diagnostics for the existing Gemini + Agnes + browser-animation architecture. It does not change the four-stage UI flow or introduce Supabase.

### Gemini calls logged

- `POST /api/story/generate`: story inputs, full prompt, selected model, raw model response, token/usage metadata when supplied, parsed/validated story, validation errors and elapsed time.
- `POST /api/storyboard/generate`: story input, selected scene count, full prompt and response schema, each generation/repair attempt, raw model response, finish reason, usage metadata, validation issues and final normalized storyboard.
- `POST /api/storyboard/scene/regenerate`: story/scene/character context, prompt, raw model response and validated scene result.
- `POST /api/diagnostics/gemini`: diagnostic prompt and model response.

### Agnes calls logged

- Exact endpoint and model ID.
- Scene ID, complete prompt, image size, aspect ratio, `n`, response format and timeout.
- HTTP status, content type, response keys and number of returned image items.
- Whether Agnes returned `b64_json` or a URL.
- MIME type, Base64 character count, estimated image bytes, download status and elapsed time.
- Provider error code/message and a short response-body preview for failures.

Every request gets a `requestId`, also returned in the `X-Request-Id` response header. Search the terminal for that ID to follow one request from input through output.

## Logging safety

- API keys, Authorization headers, secrets and Base64 image bodies are redacted.
- Full prompt/story text and Gemini text output are visible in local development logs to make debugging practical. Do not enter student names, addresses, school identifiers or other personal information into prompts.
- Detailed logging is enabled by default in development. To make it explicit, add this to the root `.env`:

```dotenv
AI_DEBUG_LOGS=true
```

- Set `AI_DEBUG_LOGS=false` before publishing if you do not want prompts and story text in production logs.
- Do not commit `.env` or share screenshots containing API keys.

## Run the project

```powershell
npm ci
npm run dev
```

Keep the terminal running. The application and its API run on the configured Node server port (the current project defaults to `3001`).

## Automated tests

```powershell
npm run test:server
```

The tests use mocked HTTP responses. They do not call Agnes or Gemini, do not require API keys, and do not consume API quota.

Coverage:

1. Agnes request URL, Bearer header and JSON payload match the supplied Python reference's endpoint/model/size/ratio/`extra_body.response_format` contract (the API's optional `n` is explicitly set to `1`).
2. Agnes Base64 image response parsing.
3. Agnes URL response download and Base64 conversion.
4. Missing Agnes key error handling.
5. Agnes HTTP 429 rate-limit mapping.
6. Agnes HTTP 503 queue-full mapping.
7. API-key/Base64 log redaction.
8. Session project/image data remains in memory and is not restored after simulated refresh.

## Manual live-provider acceptance test

After adding your real keys to the local `.env`:

1. Open `/api/health` and verify the Node API is running.
2. Call `POST /api/diagnostics/gemini` and verify a real Gemini text response.
3. In Stage 1, generate one story. Find the matching `[CINEMORA_AI]` request ID and confirm the Gemini `REQUEST`, `RAW_MODEL_OUTPUT` and `VALIDATED_OUTPUT` entries.
4. In Stage 2, request a 2-scene storyboard. Confirm the `MODEL_ATTEMPT`, `RAW_MODEL_OUTPUT`, `VALIDATED_OUTPUT` logs and that the UI displays two scenes and its character bible.
5. Regenerate one scene and confirm the request/output logs and updated scene.
6. In Stage 3, generate exactly one image first. Confirm Agnes `REQUEST`, `HTTP_RESPONSE` and `IMAGE_READY` entries, then confirm that the UI displays the image. Do not start the full queue until the one-image test passes.
7. In Stage 4, play the story and verify play/pause, previous/next, scene timing, transitions and narration/subtitles. This stage is browser-side animation; it does not call a video-generation model.
8. Refresh the browser and confirm the in-memory story and generated images are cleared, as required for the kiosk session.

## Test report for this prepared package

- Mocked provider/session tests: **7 passed, 0 failed**.
- TypeScript/TSX transpilation syntax check: **36 passed, 0 syntax errors**.
- Full `npm ci`, `npm run typecheck` and production `npm run build`: **not completed in this build environment** because npm registry requests failed with `EAI_AGAIN` (DNS/network timeout). Run these on the user's laptop after `npm ci` succeeds.
- Live Gemini and Agnes requests: **not run** because private account credentials are not available to this test environment. The mock tests are not a claim of live account access or remaining quota.
