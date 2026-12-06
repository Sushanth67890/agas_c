# CINEMORA AI debug logging — verification report

Date: 2026-12-06

## Passed checks

- Agnes text-to-image request construction: passed. Verified URL `https://apihub.agnes-ai.com/v1/images/generations`, Bearer authorization header shape, model, prompt, `n: 1`, `size`, `ratio`, and `extra_body.response_format`.
- Agnes Base64 response parsing: passed.
- Agnes URL response download and Base64 conversion: passed using a mocked image URL response.
- Missing Agnes API key handling: passed.
- Agnes HTTP 429 rate-limit mapping: passed.
- Agnes HTTP 503 queue-full mapping: passed.
- Logging redaction: passed. The test confirms API key / Authorization values and Base64 image bodies do not appear in the terminal log, while the prompt and text response remain visible.
- Memory-only session behavior: passed. Session objects remain in process memory; the session loader returns no prior project after page refresh by design.
- TypeScript/TSX transpilation syntax scan: 36/36 files passed with zero syntax errors.

## Checks not completed in this environment

- `npm ci` was attempted but could not finish because requests to `registry.npmjs.org` failed with `EAI_AGAIN` (network/DNS timeout).
- Consequently, the complete `npm run typecheck`, `npm run build`, and full app boot were not executed here.
- No live Gemini or Agnes API request was made because the user's private credentials are not available to this environment. Mocked tests do not prove live API access or account quota.

## What to run on the user's Windows laptop

```powershell
npm ci
npm run test:server
npm run typecheck
npm run build
npm run dev
```

Then run the manual four-stage live test in `CINEMORA_AI_DEBUG_LOGGING_AND_TEST_GUIDE.md`.
