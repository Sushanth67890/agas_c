# Project memory

## Product intent & audience

- CINEMORA AI is an educational AI Story & Animation Studio for Classes 6–10.
- Four creative stages: Story Creator, AI Story Director, AI Illustration Studio, Animation Theatre.
- Story, character bible, storyboard scenes and generated images flow through one active in-memory project.
- Frontend routes include `/`, `/studio`, `/theatre`, `/behind-scenes`.

## Brand personality & voice

## Visual design & UX direction

- Polished, non-cookie-cutter production-quality UI consistent across the four stages (exact styling lives in code, not memory).

## Decisions, constraints & rationale

- Single-server setup: port 3001 serves both the API (`/api/*`) and the built/served frontend pages. Chosen because Bolt preview targets the API process; previously the frontend dev port (5173) showed "Cannot GET" when only the API port was exposed.
- Dev script `scripts/dev.mjs` launches Vite + API together with prefixed logs (`[web]`, `[api]`); API port is the one Bolt previews.
- Session/privacy: all project data and image blobs live in JS memory only — no localStorage, sessionStorage, IndexedDB, or persistent server-side student storage. Refresh resets to an empty project; stage navigation preserves the in-memory project.
- Never expose the Gemini API key to the browser; do not fake model outputs. Error handling must distinguish missing key, backend unavailable, invalid key, model unavailable, quota, and malformed output.
- Preserve existing design and all four stages when changing backend integration.

## Open questions & assumptions

- Assumed Bolt's preview always targets the API port (3001); if preview behavior changes, the unified server choice may need revisiting.
- Vite config change triggered a dev-server restart in the last run; user should refresh preview once to see the single-server behavior. Confirm whether the original connection error is fully resolved.
- AI context efficiency: Stage 1 returns a concise story (25–35 word synopsis, four short plot beats, 120–160 word storyText). Stage 2 receives only compact title/synopsis/genre/mood/setting/characters/plot-beats; never send the full storyText. Single-scene regeneration receives only compact story context, the relevant characters and the selected scene. Agnes receives only one scene-specific image prompt. Stage 4 runs locally and makes no LLM call.
