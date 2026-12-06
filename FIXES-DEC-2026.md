# CINEMORA AI – fixes applied

This is the updated project source. Your original `.env` file and `node_modules` are intentionally not included.

## Changes
- Added storyboard size choices: 2, 4, 6, or 8 scenes.
- Allowed the backend to accept 2-scene requests.
- Shortened the storyboard prompt and routed storyboard planning through the configured fast text model.
- Made storyboard parsing more tolerant of optional/missing scene fields.
- If Gemini returns at least 2 valid scenes but fewer than requested, the app now keeps those scenes instead of rejecting the whole storyboard. Extra scenes are trimmed to the requested count.
- Added limited exponential-backoff retries for temporary Gemini 5xx/timeout errors.
- Added a fallback image-model attempt for temporary 503 overloads.
- Made the stage tracker navigable when the required previous stage is complete.
- Allowed users to continue to Animation Theatre even if image generation failed; sample images are used for scenes without generated images.

## Apply the update
1. Keep a backup of your current project folder.
2. Extract this ZIP into a new folder.
3. Copy your existing `.env` file into the new project root. Do not share the `.env` file or API key.
4. In the new project folder, run `npm install`.
5. Run `npm run dev`.
6. Open the local app and test Story Creator → AI Story Director (select 2 scenes) → AI Illustration → Animation Theatre.

## Verification
`npm run typecheck` passed for both the app and server TypeScript projects.
A full Vite production build could not be verified in this environment because the uploaded `node_modules` did not contain Rollup's Linux optional native package. Run `npm install` on your Windows machine before building.

## Important
These code changes improve handling and workflow, but they cannot guarantee Gemini availability. A 503 is still a temporary Google-side capacity error; the app now retries briefly and gives the image fallback a chance. Your API key's quota, billing, and subscription status are not visible from this source ZIP.
