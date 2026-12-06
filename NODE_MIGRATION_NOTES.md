# CINEMORA AI provider migration notes

- Gemini remains the text provider for story and storyboard tasks.
- Agnes AI is the image provider for all scene illustrations.
- The frontend continues to call `POST /api/image/generate`; the provider switch is server-side.
- Add both private keys to the root `.env`.
- Never commit `.env`.
- `GET /api/diagnostics/agnes` checks configuration only.
- `POST /api/diagnostics/agnes/test-image` performs one actual generation and may consume usage/quota.
- The existing image response contract `{ success, sceneId, model, mimeType, data }` is preserved, so the current React image decoder remains compatible.

After editing `.env`, restart `npm run dev`. The server log should show separate Gemini text-key and Agnes image-key configuration status.
