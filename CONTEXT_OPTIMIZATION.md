# CINEMORA AI — Compact Context Update

## Why this update

The user's sample Gemini log showed a small request (`promptTokenCount: 230`) and a larger response (`candidatesTokenCount: 738`, `thoughtsTokenCount: 1345`). The original Stage 1 prompt requested a 250–450 word story, and later requests could include the full story object. The input was not close to a large context window; however, the generation output and duplicated context could be reduced.

## Changes made

1. Stage 1 now requests a 25–35 word synopsis, four short plot beats, and a 120–160 word story text. `maxOutputTokens` is set to 2500 so thinking/output accounting does not accidentally truncate a response.
2. Added `server/services/storyContextService.ts` to construct compact story context and selected-character context.
3. The frontend sends `storyContext` to `/api/storyboard/generate`, not the full Story object. The `storyText` field is intentionally omitted.
4. The backend validates the compact context, caps its fields, and builds a concise storyboard prompt. The Gemini JSON schema has been simplified; exact scene count remains validated after generation.
5. Single-scene regeneration sends only a compact story context, relevant characters, and the selected scene summary.
6. Agnes receives only the self-contained image prompt for one scene and its visual style. The whole story is not sent to Agnes.
7. Animation Theatre remains local/browser-based and does not call Gemini.
8. Added approximate input-token diagnostics and helper tests for context compaction.

## Expected effect

For the Ember example, the compact story context produced by the helper is approximately 640 JSON characters (about 160 tokens using the rough chars/4 estimate), compared with transmitting the full story text. The actual Gemini storyboard prompt also contains a short safety instruction and output contract. Actual token usage must be read from the provider's usage metadata.

## Important distinction

The user's supplied log did **not** demonstrate an oversized input context: it reported 230 input tokens. It showed 738 candidate tokens and 1,345 thinking tokens. This update reduces story output length and prevents later stages from resending the full story; it cannot guarantee a proportional latency reduction because model thinking time and service latency also contribute.

## Tests

The compact-context helper was TypeScript-compiled and run against the Ember sample. Checks confirmed that `storyText` is excluded, plot beats are capped, only relevant scene characters are kept, and the serialized compact context remains small. A complete `npm ci` and full application build could not be run in this environment because the package registry timed out. Run `npm ci`, `npm run typecheck`, `npm run test:server`, and `npm run build` on the user's laptop.
