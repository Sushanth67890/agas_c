# Agnes AI image-generation integration — manual guide

This project uses:
- Google Gemini for story writing, storyboard creation and scene prompt refinement.
- Agnes AI (`agnes-image-2.5-flash`) for image generation.
- The existing React image-generation client contract remains unchanged.
- Node.js/Express reads both API keys from the root `.env`.

## Files changed

1. `server/services/agnesImageService.ts` — NEW. Calls the Agnes image endpoint and handles base64 or URL responses.
2. `server/index.ts` — image route now calls Agnes; Gemini remains for all text tasks. Adds Agnes configuration diagnostics.
3. `.env.example` — documents both provider keys; contains placeholders only.
4. `src/services/apiClient.ts` — reports Agnes configuration and provider metadata.
5. `src/stages/IllustrationStage.tsx` — shows Agnes-specific errors and throttles sequential image jobs by four seconds.
6. `README.md` — provider setup and diagnostic commands.

## Root .env values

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

Never commit `.env`. The archive supplied with this guide deliberately does not include `.env` because the original upload contained a real secret.

## Agnes request shape

The server posts to:
`https://apihub.agnes-ai.com/v1/images/generations`

It sends:
- `model`
- `prompt`
- `n: 1`
- `size`
- `ratio`
- `extra_body.response_format`

The `response_format` value is nested inside `extra_body`, as required by Agnes' API reference. The server accepts either `data[0].b64_json` or `data[0].url`. A URL result is downloaded server-side and converted to base64 to maintain the existing frontend response contract.

## Run and test

```bash
npm install
npm run dev
```

Open `http://localhost:3001/api/health`.

Check that the key exists (this does not call Agnes):
`GET http://localhost:3001/api/diagnostics/agnes`

Run one actual image-generation test (this consumes one Agnes image request):
`POST http://localhost:3001/api/diagnostics/agnes/test-image`

Then test the existing Stage 3 button "Generate This Scene".

The Stage 3 queue runs sequentially and waits four seconds between requests. HTTP 429 is surfaced without automatic retries; HTTP 503 is reported as a busy queue so the operator can retry manually.

## Notes

- `GET /api/diagnostics/agnes` verifies only that the secret is present, not that the Agnes service accepts it.
- `POST /api/diagnostics/agnes/test-image` verifies a real API call.
- Gemini's text diagnostics are separate: `POST /api/diagnostics/gemini`.
- No Agnes key is sent to the browser.
- No new database or persistent browser storage has been added.
