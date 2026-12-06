import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import path from 'node:path';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { aiLog, logText } from './services/aiDebugLogger.js';
import { buildCompactStoryContext, estimateTokensFromText, type CompactStoryContext } from './services/storyContextService.js';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { AgnesApiError, generateAgnesImage, getAgnesModel, isAgnesConfigured } from './services/agnesImageService.js';
import { checkHeadTtsHealth, getHeadTtsSettings, HeadTtsError, synthesizeWithHeadTts } from './services/headTtsService.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const REQUEST_TIMEOUT_MS = readPositiveInt(process.env.GEMINI_REQUEST_TIMEOUT_MS, 180000);
const TEXT_MODEL = readModel('GEMINI_TEXT_MODEL', 'gemini-3.8-flash');
const FAST_MODEL = readModel('GEMINI_FAST_MODEL', 'gemini-3.5-flash-lite');
const STORYBOARD_MODEL = readModel('GEMINI_STORYBOARD_MODEL', TEXT_MODEL);
const AGNES_IMAGE_SIZE = process.env.AGNES_IMAGE_SIZE?.trim() || '1K';
const AGNES_IMAGE_RATIO = process.env.AGNES_IMAGE_RATIO?.trim() || '16:9';
const MAX_IMAGE_PROMPT_CHARS = 2400;

function readModel(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return (value || fallback).replace(/^models\//, '');
}
function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
function json(res: Response, body: unknown, status = 200) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  return res.status(status).json(body);
}
function fail(res: Response, code: string, message: string, status: number) {
  return json(res, { success: false, code, message }, status);
}

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map((s) => s.trim()).filter(Boolean);
app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '12mb' }));
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  const startedAt = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api/') && req.path !== '/api/health' && req.path !== '/api/config/status') {
      aiLog('CINEMORA', req.method + ' ' + req.path, 'HTTP_COMPLETE', requestId, {
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      });
    }
  });
  next();
});

// Simple in-process rate limiter. This is suitable for a single-instance kiosk deployment.
// For multiple server instances, use a shared rate-limit store.
const requestBuckets = new Map<string, { count: number; resetAt: number }>();
app.use('/api/', (req, res, next) => {
  if (req.path === '/health' || req.path === '/config/status') return next();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = requestBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    requestBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  bucket.count += 1;
  if (bucket.count > 30) return fail(res, 'LOCAL_RATE_LIMIT', 'Too many requests from this browser. Please wait a minute and try again.', 429);
  next();
});

const TextModelResponse = z.object({
  title: z.string().min(1), synopsis: z.string().min(1), genre: z.string().min(1),
  mood: z.string().min(1), setting: z.string().min(1),
  characters: z.array(z.object({ name: z.string(), personality: z.string() })).min(1),
  beginning: z.string().min(1), middle: z.string().min(1), climax: z.string().min(1),
  ending: z.string().min(1), storyText: z.string().min(1),
});
const CharacterSchema = z.object({
  id: z.string().default(''),
  name: z.string().default('Character'),
  ageRange: z.string().default('Unspecified'),
  face: z.string().default(''),
  hair: z.string().default(''),
  clothing: z.string().default(''),
  body: z.string().default(''),
  distinctiveFeatures: z.string().default(''),
  personality: z.string().default(''),
  colorPalette: z.string().default(''),
  canonicalDescription: z.string().default(''),
});
const SceneSchema = z.object({
  id: z.string().default(''),
  sequence: z.number().default(0),
  title: z.string().default('Scene'),
  durationSeconds: z.number().default(8),
  location: z.string().default(''),
  timeOfDay: z.string().default('Day'),
  charactersPresent: z.array(z.string()).default([]),
  action: z.string().default(''),
  description: z.string().default(''),
  dialogue: z.string().default(''),
  narration: z.string().default(''),
  cameraFraming: z.string().default('Medium shot'),
  cameraMovement: z.string().default('Static'),
  lighting: z.string().default('Natural light'),
  transition: z.string().default('Cut'),
  imagePrompt: z.string().default(''),
});
const StoryboardResponse = z.object({ characterBible: z.array(CharacterSchema).min(1), scenes: z.array(SceneSchema).min(1) });
const GenerateStoryRequest = z.object({
  idea: z.string().min(4).max(1200), mainCharacter: z.string().max(200).optional().default(''),
  setting: z.string().max(200).optional().default(''), genre: z.string().max(80), mood: z.string().max(80),
  length: z.enum(['short', 'medium', 'long']), visualStyle: z.string().max(120).optional().default(''),
});
const CompactStoryContextSchema = z.object({
  title: z.string().min(1).max(100),
  synopsis: z.string().min(1).max(280),
  genre: z.string().max(60),
  mood: z.string().max(40),
  setting: z.string().max(120),
  characters: z.array(z.object({ name: z.string().max(48), personality: z.string().max(100) })).min(1).max(4),
  plotBeats: z.object({
    beginning: z.string().max(150), middle: z.string().max(150),
    climax: z.string().max(150), ending: z.string().max(150),
  }),
});
const CompactSceneCharacterSchema = z.object({
  id: z.string().max(48), name: z.string().min(1).max(48),
  personality: z.string().max(100), colorPalette: z.string().max(80),
  canonicalDescription: z.string().min(1).max(420),
});
const GenerateStoryboardRequest = z.object({
  storyContext: CompactStoryContextSchema.optional(),
  // Temporary backward compatibility for older frontends. It is compacted before reaching Gemini.
  story: TextModelResponse.optional(),
  sceneCount: z.number().int().min(2).max(8),
}).refine((value) => Boolean(value.storyContext || value.story), 'storyContext is required');
const RegenerateSceneRequest = z.object({
  storyContext: CompactStoryContextSchema.optional(),
  story: TextModelResponse.optional(),
  characterBible: z.array(CompactSceneCharacterSchema).min(1).max(4),
  scene: SceneSchema,
  instruction: z.string().max(300).optional().default(''),
}).refine((value) => Boolean(value.storyContext || value.story), 'storyContext is required');
const ImageGenerateRequest = z.object({ prompt: z.string().min(8).max(MAX_IMAGE_PROMPT_CHARS), sceneId: z.string().min(1).max(80), visualStyle: z.string().max(120).optional().default('') });
const AdventureContinueRequest = z.object({
  storyContext: CompactStoryContextSchema,
  characterNames: z.array(z.string().max(80)).max(6).optional().default([]),
  establishedSummary: z.string().max(1200),
  choiceLabel: z.string().min(1).max(200),
});
const ChallengeFeedbackRequest = z.object({
  instruction: z.string().min(4).max(400),
  response: z.string().min(4).max(4000),
});
const CharacterAssistRequest = z.object({
  fieldName: z.enum(['personality', 'goals', 'specialAbilities', 'backstory']),
  characterName: z.string().min(1).max(80),
  knownDetails: z.string().max(600).optional().default(''),
});
const AudioSynthesizeRequest = z.object({
  sceneId: z.string().min(1).max(80),
  text: z.string().trim().min(1).max(500),
  voice: z.string().max(60).optional(),
  speed: z.number().min(0.25).max(4).optional(),
});

const SAFETY_INSTRUCTION = `You create kind, age-appropriate stories for school students aged 11 to 16. Do not include gore, graphic violence, sexual content, hate, discrimination, drugs, alcohol, self-harm, frightening horror, or instructions for wrongdoing. Do not request or include real personal information, contact details, school names, or addresses. Keep the story respectful and end with a constructive resolution.`;

function getAi(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? new GoogleGenAI({ apiKey: key }) : null;
}
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), ms);
    promise.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
  });
}
async function generateWithRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const status = statusFromError(error);
      const retryable = [408, 500, 502, 503, 504].includes(status);
      if (!retryable || attempt === attempts - 1) throw error;
      const delayMs = Math.min(1000 * (2 ** attempt), 4000) + Math.floor(Math.random() * 300);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function statusFromError(error: unknown): number {
  const e = error as { status?: number; response?: { status?: number }; message?: string };
  if (typeof e?.status === 'number') return e.status;
  if (typeof e?.response?.status === 'number') return e.response.status;
  const match = String(e?.message || error).match(/\b(400|401|403|404|408|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : 500;
}
function errorPayload(error: unknown): { code: string; message: string; status: number } {
  const message = error instanceof Error ? error.message : String(error);
  if (message === 'REQUEST_TIMEOUT') return { code: 'TIMEOUT', message: 'The AI request took too long. Please try again.', status: 504 };
  const status = statusFromError(error);
  if (status === 400) return { code: 'BAD_REQUEST', message: 'Google could not accept this request. Check the selected model and request format.', status };
  if (status === 401) return { code: 'INVALID_API_KEY', message: 'Google rejected the API key. Check GEMINI_API_KEY in the server environment.', status };
  if (status === 403) return { code: 'PERMISSION_DENIED', message: 'This model or API is not enabled for this Google project, or the project does not have permission.', status };
  if (status === 404) return { code: 'MODEL_NOT_FOUND', message: 'The configured Gemini model was not found or is unavailable to this API project.', status };
  if (status === 429) return { code: 'QUOTA_EXCEEDED', message: 'Gemini quota or rate limit was reached. Check AI Studio usage and retry later.', status };
  if (status === 503) return { code: 'SERVICE_UNAVAILABLE', message: 'Gemini is temporarily busy. The app will retry briefly; please try again in a minute if it continues.', status };
  if (status === 408 || status === 504) return { code: 'TIMEOUT', message: 'The AI request timed out. Try again or reduce the request size.', status: 504 };
  return { code: 'GEMINI_REQUEST_FAILED', message: 'The Gemini request failed. Check the server logs for its diagnostic details.', status: 502 };
}
function parseModelJson(raw: string): unknown {
  try { return JSON.parse(raw); } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('The model returned text instead of valid JSON.');
    return JSON.parse(match[0]);
  }
}
function aiUnavailable(res: Response) {
  return fail(res, 'AI_NOT_CONFIGURED', 'GEMINI_API_KEY is missing from the Node.js server environment. Add it to the root .env file and restart the server.', 503);
}

app.get('/api/health', (_req, res) => json(res, { ok: true, service: 'cinemora-node-api', runtime: 'node' }));
app.get('/api/config/status', (_req, res) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const agnesConfigured = isAgnesConfigured();
  return json(res, {
    success: true,
    configured: geminiConfigured,
    geminiConfigured,
    agnesConfigured,
    providers: { text: 'Google Gemini', image: 'Agnes AI' },
    models: { text: TEXT_MODEL, fast: FAST_MODEL, storyboard: STORYBOARD_MODEL, image: getAgnesModel(), imageFallback: '' },
    imageSettings: { size: AGNES_IMAGE_SIZE, ratio: AGNES_IMAGE_RATIO },
    runtime: 'node',
    message: geminiConfigured && agnesConfigured
      ? 'Gemini text and Agnes image providers are configured. Run diagnostics to verify API access.'
      : !geminiConfigured
        ? 'GEMINI_API_KEY is not configured on the server.'
        : 'AGNES_API_KEY is not configured on the server.',
  });
});

app.get('/api/diagnostics/agnes', (_req, res) => {
  const configured = isAgnesConfigured();
  return json(res, {
    success: true,
    configured,
    provider: 'Agnes AI',
    model: getAgnesModel(),
    message: configured
      ? 'AGNES_API_KEY is present. This checks configuration only; run one image generation to verify provider access.'
      : 'AGNES_API_KEY is missing from the Node.js server environment.',
  }, configured ? 200 : 503);
});

// Explicit image test. This endpoint generates one image and may consume Agnes quota.
app.post('/api/diagnostics/agnes/test-image', async (_req, res) => {
  try {
    const result = await generateAgnesImage({
      sceneId: 'diagnostic-test',
      requestId: String(res.locals.requestId || randomUUID()),
      prompt: 'A beautiful cinematic landscape with dramatic mountains at golden hour, lush green valley, realistic atmospheric depth, professional film still, no text or watermark.',
    });
    return json(res, {
      success: true,
      connected: true,
      provider: 'Agnes AI',
      model: result.model,
      mimeType: result.mimeType,
      imageBytes: Math.floor((result.data.length * 3) / 4),
    });
  } catch (error) {
    if (error instanceof AgnesApiError) {
      console.error('[diagnostics/agnes]', error.code, error.status, error.message);
      return fail(res, error.code, error.message, error.status);
    }
    console.error('[diagnostics/agnes]', error);
    return fail(res, 'AGNES_DIAGNOSTIC_FAILED', 'Agnes image diagnostic failed. Check the Node.js server logs.', 502);
  }
});

app.post('/api/diagnostics/gemini', async (_req, res) => {
  const ai = getAi();
  if (!ai) return aiUnavailable(res);
  const requestId = String(res.locals.requestId || randomUUID());
  const diagnosticPrompt = 'Reply with exactly this text and nothing else: CINEMORA_GEMINI_CONNECTION_OK';
  aiLog('Gemini', 'diagnostics/gemini', 'REQUEST', requestId, { model: STORYBOARD_MODEL, input: diagnosticPrompt });
  const startedAt = Date.now();
  try {
    const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({
      model: STORYBOARD_MODEL,
      contents: diagnosticPrompt,
    })), Math.min(REQUEST_TIMEOUT_MS, 30000));
    const text = (result.text || '').trim();
    aiLog('Gemini', 'diagnostics/gemini', 'RESPONSE', requestId, { model: STORYBOARD_MODEL, output: text, elapsedMs: Date.now() - startedAt, finishReason: result.candidates?.[0]?.finishReason, usage: result.usageMetadata });
    if (!text) return fail(res, 'EMPTY_MODEL_RESPONSE', 'Google accepted the request but returned no text. Check the selected text model.', 502);
    return json(res, { success: true, connected: true, model: STORYBOARD_MODEL, message: 'Gemini text generation is responding.', sample: text.slice(0, 100) });
  } catch (error) {
    const mapped = errorPayload(error);
    console.error('[diagnostics/gemini]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

app.post('/api/story/generate', async (req, res) => {
  const parsed = GenerateStoryRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'Please provide a story idea and valid genre, mood and length.', 400);
  const ai = getAi();
  if (!ai) return aiUnavailable(res);
  const { idea, mainCharacter, setting, genre, mood, length, visualStyle } = parsed.data;
  const prompt = `${SAFETY_INSTRUCTION}\n\nWrite a concise original animation story for students aged 11–16.\nIDEA: ${idea}\nMAIN CHARACTER: ${mainCharacter || 'choose one suitable protagonist'}\nSETTING: ${setting || 'choose a fitting fictional setting'}\nGENRE: ${genre} | MOOD: ${mood} | LENGTH: ${length}\nVISUAL STYLE: ${visualStyle || 'Realistic 3D Cinematic Animation'}\n\nReturn JSON only with these fields: title, synopsis (25–35 words), genre, mood, setting, characters (1–3 objects with name and personality), beginning, middle, climax, ending, storyText. Keep each plot beat to one short sentence (maximum 20 words). Keep storyText to 120–160 words in 3–4 clear paragraphs. Do not repeat the synopsis in storyText. Keep the result vivid, coherent, age-appropriate and constructively resolved.`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('Gemini', 'story/generate', 'REQUEST', requestId, {
    model: TEXT_MODEL,
    input: { idea, mainCharacter, setting, genre, mood, length, visualStyle },
    prompt,
    estimatedInputTokens: estimateTokensFromText(prompt),
    config: { responseMimeType: 'application/json', maxOutputTokens: 2500, temperature: 0.55 },
  });
  try {
    const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({ model: TEXT_MODEL, contents: prompt, config: { responseMimeType: 'application/json', maxOutputTokens: 2500, temperature: 0.55 } })), REQUEST_TIMEOUT_MS);
    const rawOutput = (result.text || '').trim();
    aiLog('Gemini', 'story/generate', 'RAW_MODEL_OUTPUT', requestId, { model: TEXT_MODEL, output: logText(rawOutput, 6000), outputLength: rawOutput.length, finishReason: result.candidates?.[0]?.finishReason, usage: result.usageMetadata, elapsedMs: Date.now() - startedAt });
    const story = TextModelResponse.safeParse(parseModelJson(rawOutput));
    if (!story.success) {
      aiLog('Gemini', 'story/generate', 'VALIDATION_FAILED', requestId, { issues: story.error.issues });
      return fail(res, 'BAD_AI_RESPONSE', 'Gemini returned an incomplete story structure. Try again.', 502);
    }
    aiLog('Gemini', 'story/generate', 'VALIDATED_OUTPUT', requestId, { model: TEXT_MODEL, story: story.data, elapsedMs: Date.now() - startedAt });
    return json(res, { success: true, story: story.data, model: TEXT_MODEL });
  } catch (error) {
    const mapped = errorPayload(error);
    aiLog('Gemini', 'story/generate', 'ERROR', requestId, { code: mapped.code, status: mapped.status, message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[story/generate]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

function storyboardJsonSchema(): Record<string, unknown> {
  const str = { type: 'string' };
  const character = {
    type: 'object',
    properties: {
      id: str, name: str, ageRange: str, face: str, hair: str, clothing: str,
      body: str, distinctiveFeatures: str, personality: str, colorPalette: str,
      canonicalDescription: str,
    },
    required: ['id', 'name', 'ageRange', 'face', 'hair', 'clothing', 'body', 'distinctiveFeatures', 'personality', 'colorPalette', 'canonicalDescription'],
  };
  const scene = {
    type: 'object',
    properties: {
      id: str, sequence: { type: 'integer' }, title: str, durationSeconds: { type: 'integer' },
      location: str, timeOfDay: str, charactersPresent: { type: 'array', items: str },
      action: str, description: str, dialogue: str, narration: str,
      cameraFraming: str, cameraMovement: str, lighting: str, transition: str, imagePrompt: str,
    },
    required: ['id', 'sequence', 'title', 'durationSeconds', 'location', 'timeOfDay', 'charactersPresent', 'action', 'description', 'dialogue', 'narration', 'cameraFraming', 'cameraMovement', 'lighting', 'transition', 'imagePrompt'],
  };
  // Keep the provider schema intentionally simple. Exact array counts are validated after generation.
  return {
    type: 'object',
    properties: {
      characterBible: { type: 'array', items: character },
      scenes: { type: 'array', items: scene },
    },
    required: ['characterBible', 'scenes'],
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}
function firstText(source: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return fallback;
}
function normalizeStoryboardPayload(raw: unknown, story: CompactStoryContext) {
  const source = asRecord(raw);
  const rawCharacters = Array.isArray(source.characterBible)
    ? source.characterBible
    : Array.isArray(source.character_bible)
      ? source.character_bible
      : Array.isArray(source.characters)
        ? source.characters
        : [];
  const characterInputs = rawCharacters.length ? rawCharacters : story.characters;
  const characterBible = characterInputs.slice(0, 3).map((value, index) => {
    const c = asRecord(value);
    const storyCharacter = story.characters[index] || story.characters[0];
    const name = firstText(c, ['name', 'characterName'], storyCharacter?.name || `Character ${index + 1}`);
    const face = firstText(c, ['face', 'appearance', 'visualDescription'], 'Friendly expressive face consistent with the story.');
    const hair = firstText(c, ['hair', 'fur', 'feathers'], 'Keep the same hair or surface details in every scene.');
    const clothing = firstText(c, ['clothing', 'outfit', 'costume'], 'Keep the same outfit and accessories in every scene.');
    const body = firstText(c, ['body', 'bodyType', 'proportions'], 'Consistent recognizable body proportions.');
    const distinctiveFeatures = firstText(c, ['distinctiveFeatures', 'features'], 'One stable recognizable feature.');
    const personality = firstText(c, ['personality'], storyCharacter?.personality || 'Curious and kind.');
    const colorPalette = firstText(c, ['colorPalette', 'colors'], 'Consistent natural cinematic colors.');
    const canonicalDescription = firstText(c, ['canonicalDescription', 'description'], [name, face, hair, clothing, body, distinctiveFeatures].join('. '));
    return {
      id: firstText(c, ['id'], `character-${index + 1}`), name,
      ageRange: firstText(c, ['ageRange', 'age'], 'Unspecified').slice(0, 40),
      face: face.slice(0, 140), hair: hair.slice(0, 100), clothing: clothing.slice(0, 120),
      body: body.slice(0, 120), distinctiveFeatures: distinctiveFeatures.slice(0, 120),
      personality: personality.slice(0, 100), colorPalette: colorPalette.slice(0, 80),
      canonicalDescription: canonicalDescription.slice(0, 420),
    };
  });

  const rawScenes = Array.isArray(source.scenes)
    ? source.scenes
    : Array.isArray(source.storyboard)
      ? source.storyboard
      : Array.isArray(source.shots)
        ? source.shots
        : Array.isArray(source.storyScenes)
          ? source.storyScenes
          : [];
  const scenes = rawScenes.map((value, index) => {
    const scene = asRecord(value);
    const title = firstText(scene, ['title', 'sceneTitle', 'name'], `Scene ${index + 1}`);
    const location = firstText(scene, ['location', 'setting', 'environment'], story.setting);
    const action = firstText(scene, ['action', 'actions', 'characterAction'], title);
    const description = firstText(scene, ['description', 'visualDescription', 'sceneDescription'], action);
    const cameraFraming = firstText(scene, ['cameraFraming', 'cameraAngle', 'shotType'], 'Wide cinematic shot');
    const cameraMovement = firstText(scene, ['cameraMovement', 'movement'], 'Slow cinematic dolly-in');
    const lighting = firstText(scene, ['lighting', 'light'], 'Soft cinematic lighting');
    const names = scene.charactersPresent ?? scene.characters ?? scene.characterNames;
    const charactersPresent = Array.isArray(names)
      ? names.filter((item): item is string => typeof item === 'string').slice(0, 4)
      : typeof names === 'string' && names.trim() ? [names.trim()] : story.characters.map((c) => c.name);
    const duration = Number(scene.durationSeconds ?? scene.duration ?? 8);
    const sequence = Number(scene.sequence ?? scene.sceneNumber ?? index + 1);
    const sceneCharacters = characterBible.filter((character) => charactersPresent.includes(character.name));
    const relevantCharacterDescriptions = (sceneCharacters.length ? sceneCharacters : characterBible.slice(0, 2))
      .map((character) => character.canonicalDescription).filter(Boolean).join('. ');
    const imagePrompt = firstText(scene, ['imagePrompt', 'image_prompt', 'visualPrompt', 'prompt'],
      `${description}. ${location}. ${lighting}. ${relevantCharacterDescriptions}`).slice(0, 1800);
    return {
      id: firstText(scene, ['id', 'sceneId'], `scene-${index + 1}`),
      sequence: Number.isFinite(sequence) ? sequence : index + 1,
      title,
      durationSeconds: Number.isFinite(duration) ? Math.min(30, Math.max(4, duration)) : 8,
      location: location.slice(0, 120),
      timeOfDay: firstText(scene, ['timeOfDay', 'time'], 'Day').slice(0, 60),
      charactersPresent,
      action: action.slice(0, 500),
      description: description.slice(0, 600),
      dialogue: firstText(scene, ['dialogue', 'speech']).slice(0, 280),
      narration: firstText(scene, ['narration', 'voiceover', 'voiceOver'], description).slice(0, 360),
      cameraFraming: cameraFraming.slice(0, 80),
      cameraMovement: cameraMovement.slice(0, 100),
      lighting: lighting.slice(0, 120),
      transition: firstText(scene, ['transition', 'transitionToNext'], 'Dissolve').slice(0, 60),
      imagePrompt,
    };
  });
  return { characterBible, scenes };
}

app.post('/api/storyboard/generate', async (req, res) => {
  const parsed = GenerateStoryboardRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'A compact story summary and valid scene count are required.', 400);
  const ai = getAi();
  if (!ai) return aiUnavailable(res);

  const story = parsed.data.storyContext ?? buildCompactStoryContext(parsed.data.story!);
  const sceneCount = parsed.data.sceneCount;
  const outputSchema = storyboardJsonSchema();
  const storySummary = [
    `Title: ${story.title}`,
    `Premise: ${story.synopsis}`,
    `Genre/mood: ${story.genre} / ${story.mood}`,
    `Setting: ${story.setting}`,
    `Characters: ${story.characters.map((c) => `${c.name} (${c.personality})`).join('; ')}`,
    `Plot beats: 1) ${story.plotBeats.beginning} 2) ${story.plotBeats.middle} 3) ${story.plotBeats.climax} 4) ${story.plotBeats.ending}`,
  ].join('\n');
  const basePrompt = `${SAFETY_INSTRUCTION}\n\nAct as a concise animation storyboard director. Create EXACTLY ${sceneCount} chronological scenes from the compact story summary below. Do not invent extra characters or change the ending.\n\n${storySummary}\n\nReturn one JSON object with characterBible and scenes. Create one short visual identity entry per named character (usually 1–3). For every scene include all schema fields. Keep action/description to one short sentence, narration to 20–30 words, dialogue to one short line or empty, and imagePrompt to 55–75 words. Each imagePrompt must be a self-contained 16:9 prompt and repeat only the canonical descriptions of characters present in that scene. Use distinct camera framing and movement across scenes. Do not include storyText, explanations or markdown.`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('Gemini', 'storyboard/generate', 'REQUEST', requestId, {
    model: STORYBOARD_MODEL,
    context: story,
    contextCharacters: story.characters.length,
    contextTextLength: storySummary.length,
    estimatedInputTokens: estimateTokensFromText(basePrompt),
    sceneCount,
    prompt: basePrompt,
    config: { responseMimeType: 'application/json', maxOutputTokens: Math.min(6200, 2600 + sceneCount * 450), temperature: 0.25 },
  });

  let finalStoryboard: z.infer<typeof StoryboardResponse> | null = null;
  let lastValidationSummary = 'No structured response was returned.';
  const maxOutputTokens = Math.min(6200, 2600 + sceneCount * 450);

  try {
    // One initial call plus one bounded repair attempt. The request contains only the compact summary,
    // not the student's full storyText or the entire conversation.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const attemptPrompt = attempt === 0
        ? basePrompt
        : `Repair the storyboard JSON. Previous issue: ${lastValidationSummary}. Return exactly ${sceneCount} scenes and a non-empty characterBible. Keep all fields concise. Follow the existing schema.\n\n${basePrompt}`;
      aiLog('Gemini', 'storyboard/generate', 'MODEL_ATTEMPT', requestId, {
        attempt: attempt + 1, model: STORYBOARD_MODEL,
        input: story, inputLength: attemptPrompt.length,
        estimatedInputTokens: estimateTokensFromText(attemptPrompt),
      });
      const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({
        model: STORYBOARD_MODEL,
        contents: attemptPrompt,
        config: {
          responseMimeType: 'application/json',
          responseJsonSchema: outputSchema,
          maxOutputTokens,
          temperature: 0.25,
        },
      })), REQUEST_TIMEOUT_MS);

      const rawText = (result.text || '').trim();
      aiLog('Gemini', 'storyboard/generate', 'RAW_MODEL_OUTPUT', requestId, {
        attempt: attempt + 1, model: STORYBOARD_MODEL,
        output: logText(rawText, 18000), outputLength: rawText.length,
        finishReason: result.candidates?.[0]?.finishReason,
        usage: result.usageMetadata, elapsedMs: Date.now() - startedAt,
      });
      if (!rawText) {
        lastValidationSummary = `empty model text; finishReason=${String(result.candidates?.[0]?.finishReason || 'unknown')}`;
        continue;
      }

      let rawData: unknown;
      try {
        rawData = parseModelJson(rawText);
      } catch (parseError) {
        lastValidationSummary = parseError instanceof Error ? parseError.message : 'invalid JSON';
        aiLog('Gemini', 'storyboard/generate', 'JSON_PARSE_FAILED', requestId, { attempt: attempt + 1, error: lastValidationSummary, output: logText(rawText, 8000) });
        continue;
      }

      const normalized = normalizeStoryboardPayload(rawData, story);
      const validation = StoryboardResponse.safeParse(normalized);
      if (!validation.success) {
        lastValidationSummary = validation.error.issues
          .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
          .slice(0, 10).join('; ');
        aiLog('Gemini', 'storyboard/generate', 'SCHEMA_VALIDATION_FAILED', requestId, { attempt: attempt + 1, issues: validation.error.issues, validationSummary: lastValidationSummary });
        continue;
      }
      if (validation.data.scenes.length !== sceneCount) {
        lastValidationSummary = `expected ${sceneCount} scenes but received ${validation.data.scenes.length}`;
        aiLog('Gemini', 'storyboard/generate', 'SCENE_COUNT_MISMATCH', requestId, { attempt: attempt + 1, requested: sceneCount, actual: validation.data.scenes.length });
        continue;
      }
      finalStoryboard = validation.data;
      break;
    }

    if (!finalStoryboard) {
      aiLog('Gemini', 'storyboard/generate', 'FAILED_AFTER_REPAIR', requestId, { model: STORYBOARD_MODEL, requestedSceneCount: sceneCount, lastValidationSummary, elapsedMs: Date.now() - startedAt });
      return json(res, {
        success: false,
        code: 'STORYBOARD_SCHEMA_MISMATCH',
        message: `The AI storyboard was incomplete: ${lastValidationSummary}. Try again with fewer scenes if the problem continues.`,
        details: lastValidationSummary,
        model: STORYBOARD_MODEL,
      }, 502);
    }

    const scenes = finalStoryboard.scenes.map((scene, index) => ({
      ...scene,
      id: scene.id || `scene-${index + 1}`,
      sequence: index + 1,
      title: scene.title || `Scene ${index + 1}`,
      durationSeconds: scene.durationSeconds || 8,
    }));
    const outputStoryboard = {
      characterBible: finalStoryboard.characterBible.map((character, index) => ({
        ...character,
        id: character.id || `character-${index + 1}`,
        canonicalDescription: character.canonicalDescription || [
          character.face, character.hair, character.body, character.clothing, character.distinctiveFeatures,
        ].filter(Boolean).join(', ') || character.name,
      })),
      scenes,
    };
    aiLog('Gemini', 'storyboard/generate', 'VALIDATED_OUTPUT', requestId, {
      model: STORYBOARD_MODEL, requestedSceneCount: sceneCount,
      actualSceneCount: scenes.length,
      outputSummary: { characters: outputStoryboard.characterBible.length, scenes: scenes.map((scene) => ({ sequence: scene.sequence, title: scene.title, imagePromptLength: scene.imagePrompt.length })) },
      elapsedMs: Date.now() - startedAt,
    });
    return json(res, {
      success: true,
      storyboard: { characterBible: outputStoryboard.characterBible, scenes: outputStoryboard.scenes },
      model: STORYBOARD_MODEL,
      requestedSceneCount: sceneCount,
      actualSceneCount: scenes.length,
    });
  } catch (error) {
    const mapped = errorPayload(error);
    aiLog('Gemini', 'storyboard/generate', 'ERROR', requestId, { code: mapped.code, status: mapped.status, message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[storyboard/generate]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

app.post('/api/storyboard/scene/regenerate', async (req, res) => {
  const parsed = RegenerateSceneRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'A compact story summary, selected characters and one scene are required.', 400);
  const ai = getAi();
  if (!ai) return aiUnavailable(res);
  const story = parsed.data.storyContext ?? buildCompactStoryContext(parsed.data.story!);
  const { characterBible, scene, instruction } = parsed.data;
  const compactPrompt = `${SAFETY_INSTRUCTION}\n\nRevise exactly ONE animation storyboard scene.\nSTORY: ${story.title} — ${story.synopsis}\nSETTING: ${story.setting}\nGENRE/MOOD: ${story.genre} / ${story.mood}\nCHARACTERS: ${characterBible.map((c) => `${c.name}: ${c.canonicalDescription} (${c.colorPalette})`).join(' | ')}\nCURRENT SCENE: ${scene.sequence}. ${scene.title}. ${scene.description}.\nACTION: ${scene.action}\nCHANGE: ${instruction || 'Make this scene more cinematic while preserving continuity.'}\nKeep id ${scene.id} and sequence ${scene.sequence}. Return one JSON scene with: id, sequence, title, durationSeconds, location, timeOfDay, charactersPresent, action, description, dialogue, narration, cameraFraming, cameraMovement, lighting, transition, imagePrompt. Keep narration 20–30 words and imagePrompt 55–75 words. No extra text.`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('Gemini', 'storyboard/scene/regenerate', 'REQUEST', requestId, {
    model: FAST_MODEL, compactStoryContext: story, selectedCharacterCount: characterBible.length,
    sceneSummary: { id: scene.id, sequence: scene.sequence, title: scene.title, description: scene.description },
    prompt: compactPrompt, estimatedInputTokens: estimateTokensFromText(compactPrompt),
  });
  try {
    const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({
      model: FAST_MODEL, contents: compactPrompt,
      config: { responseMimeType: 'application/json', maxOutputTokens: 1000, temperature: 0.3 },
    })), REQUEST_TIMEOUT_MS);
    const rawOutput = (result.text || '').trim();
    aiLog('Gemini', 'storyboard/scene/regenerate', 'RAW_MODEL_OUTPUT', requestId, {
      model: FAST_MODEL, output: logText(rawOutput, 6000), outputLength: rawOutput.length,
      finishReason: result.candidates?.[0]?.finishReason, usage: result.usageMetadata, elapsedMs: Date.now() - startedAt,
    });
    const updated = SceneSchema.safeParse(parseModelJson(rawOutput));
    if (!updated.success) {
      aiLog('Gemini', 'storyboard/scene/regenerate', 'VALIDATION_FAILED', requestId, { issues: updated.error.issues });
      return fail(res, 'BAD_AI_RESPONSE', 'Gemini returned an incomplete scene. Try again.', 502);
    }
    aiLog('Gemini', 'storyboard/scene/regenerate', 'VALIDATED_OUTPUT', requestId, { model: FAST_MODEL, sceneTitle: updated.data.title, imagePromptLength: updated.data.imagePrompt.length, elapsedMs: Date.now() - startedAt });
    return json(res, { success: true, scene: { ...updated.data, id: scene.id, sequence: scene.sequence }, model: FAST_MODEL });
  } catch (error) {
    const mapped = errorPayload(error);
    aiLog('Gemini', 'storyboard/scene/regenerate', 'ERROR', requestId, { code: mapped.code, status: mapped.status, message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[storyboard/scene/regenerate]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

app.post('/api/image/generate', async (req, res) => {
  const parsed = ImageGenerateRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'A valid scene image prompt is required.', 400);

  const { prompt, sceneId, visualStyle } = parsed.data;
  const fullPrompt = `${SAFETY_INSTRUCTION}\n\nCreate one high-quality ${AGNES_IMAGE_RATIO} cinematic illustration for a student animation. No text, letters, captions or watermark. Visual style: ${visualStyle || 'Realistic 3D Cinematic Animation'}. Maintain the character appearance described in the scene prompt. Use one clear focal action, coherent composition, detailed environment and believable lighting.\nSCENE PROMPT: ${prompt.slice(0, 1900)}`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('CINEMORA', 'image/generate', 'APPLICATION_INPUT', requestId, { sceneId, visualStyle, scenePrompt: prompt, finalAgnesPrompt: fullPrompt, estimatedPromptTokens: estimateTokensFromText(fullPrompt), provider: 'Agnes AI', model: getAgnesModel(), size: AGNES_IMAGE_SIZE, ratio: AGNES_IMAGE_RATIO });

  try {
    const result = await generateAgnesImage({ prompt: fullPrompt, sceneId, requestId });
    aiLog('CINEMORA', 'image/generate', 'APPLICATION_OUTPUT', requestId, { provider: 'Agnes AI', model: result.model, sceneId: result.sceneId, mimeType: result.mimeType, base64Characters: result.data.length, estimatedImageBytes: Math.floor((result.data.length * 3) / 4), elapsedMs: Date.now() - startedAt });
    return json(res, {
      success: true,
      provider: 'agnes',
      sceneId: result.sceneId,
      model: result.model,
      mimeType: result.mimeType,
      data: result.data,
    });
  } catch (error) {
    if (error instanceof AgnesApiError) {
      aiLog('Agnes', 'image/generate', 'ERROR', requestId, { code: error.code, status: error.status, message: error.message, elapsedMs: Date.now() - startedAt });
      console.error('[image/generate:agnes]', error.code, error.status, error.message);
      return fail(res, error.code, error.message, error.status);
    }

    aiLog('Agnes', 'image/generate', 'UNEXPECTED_ERROR', requestId, { message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[image/generate:agnes]', error);
    return fail(res, 'AGNES_REQUEST_FAILED', 'Agnes image generation failed. Check the API configuration and server logs.', 502);
  }
});

app.post('/api/adventure/continue', async (req, res) => {
  const parsed = AdventureContinueRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'A compact story summary and a selected choice are required.', 400);
  const ai = getAi();
  if (!ai) return aiUnavailable(res);
  const { storyContext, characterNames, establishedSummary, choiceLabel } = parsed.data;
  const prompt = `${SAFETY_INSTRUCTION}\n\nContinue an interactive branching adventure for students aged 11-16.\nSTORY: ${storyContext.title} — ${storyContext.synopsis}\nGENRE/MOOD: ${storyContext.genre} / ${storyContext.mood}\nSETTING: ${storyContext.setting}\nCHARACTERS: ${characterNames.length ? characterNames.join(', ') : storyContext.characters.map((c) => c.name).join(', ')}\nESTABLISHED EVENTS SO FAR: ${establishedSummary}\nTHE STUDENT CHOSE: ${choiceLabel}\n\nWrite the NEXT part of the adventure that follows from this choice. Respect every established event. Keep it to 100-160 words in 2-3 paragraphs, ending at a new decision point. Return JSON only: {"segmentTitle": short title, "storySegment": the story text, "choices": [two or three short clear next-step options the student could take]}. No extra text.`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('Gemini', 'adventure/continue', 'REQUEST', requestId, {
    model: TEXT_MODEL, choiceLength: choiceLabel.length,
    establishedSummaryLength: establishedSummary.length,
    estimatedInputTokens: estimateTokensFromText(prompt),
  });
  try {
    const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({
      model: TEXT_MODEL, contents: prompt,
      config: { responseMimeType: 'application/json', maxOutputTokens: 1200, temperature: 0.6 },
    })), REQUEST_TIMEOUT_MS);
    const rawOutput = (result.text || '').trim();
    aiLog('Gemini', 'adventure/continue', 'RAW_MODEL_OUTPUT', requestId, {
      model: TEXT_MODEL, outputLength: rawOutput.length,
      finishReason: result.candidates?.[0]?.finishReason, usage: result.usageMetadata, elapsedMs: Date.now() - startedAt,
    });
    const continuation = z.object({ segmentTitle: z.string().min(1), storySegment: z.string().min(1), choices: z.array(z.string().min(1)).min(2).max(3) }).safeParse(parseModelJson(rawOutput));
    if (!continuation.success) {
      aiLog('Gemini', 'adventure/continue', 'VALIDATION_FAILED', requestId, { issues: continuation.error.issues });
      return fail(res, 'BAD_AI_RESPONSE', 'The adventure continuation was incomplete. Try again.', 502);
    }
    aiLog('Gemini', 'adventure/continue', 'VALIDATED_OUTPUT', requestId, { model: TEXT_MODEL, segmentTitle: continuation.data.segmentTitle, choiceCount: continuation.data.choices.length, elapsedMs: Date.now() - startedAt });
    return json(res, { success: true, continuation: continuation.data, model: TEXT_MODEL });
  } catch (error) {
    const mapped = errorPayload(error);
    aiLog('Gemini', 'adventure/continue', 'ERROR', requestId, { code: mapped.code, status: mapped.status, message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[adventure/continue]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

app.post('/api/challenge/feedback', async (req, res) => {
  const parsed = ChallengeFeedbackRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'Provide the challenge instruction and the student response.', 400);
  const ai = getAi();
  if (!ai) return aiUnavailable(res);
  const { instruction, response } = parsed.data;
  const prompt = `${SAFETY_INSTRUCTION}\n\nA student aged 11-16 completed a creative writing challenge in a filmmaking studio app. Be warm, encouraging and constructive — never harsh. Never request personal information.\nCHALLENGE: ${instruction}\nSTUDENT RESPONSE: ${response}\n\nScore each rubric from 1 to 5: creativity, clarity, structure, characters, originality. Return JSON only: {"strengths": [one or two specific things they did well], "improvement": one practical friendly suggestion, "scores": {"creativity": n, "clarity": n, "structure": n, "characters": n, "originality": n}}. No extra text.`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('Gemini', 'challenge/feedback', 'REQUEST', requestId, {
    model: FAST_MODEL, responseLength: response.length,
    estimatedInputTokens: estimateTokensFromText(prompt),
  });
  try {
    const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({
      model: FAST_MODEL, contents: prompt,
      config: { responseMimeType: 'application/json', maxOutputTokens: 700, temperature: 0.4 },
    })), REQUEST_TIMEOUT_MS);
    const rawOutput = (result.text || '').trim();
    aiLog('Gemini', 'challenge/feedback', 'RAW_MODEL_OUTPUT', requestId, {
      model: FAST_MODEL, outputLength: rawOutput.length,
      finishReason: result.candidates?.[0]?.finishReason, usage: result.usageMetadata, elapsedMs: Date.now() - startedAt,
    });
    const FeedbackSchema = z.object({
      strengths: z.array(z.string().min(1)).min(1).max(4),
      improvement: z.string().min(1),
      scores: z.object({ creativity: z.number(), clarity: z.number(), structure: z.number(), characters: z.number(), originality: z.number() }),
    });
    const feedback = FeedbackSchema.safeParse(parseModelJson(rawOutput));
    if (!feedback.success) {
      aiLog('Gemini', 'challenge/feedback', 'VALIDATION_FAILED', requestId, { issues: feedback.error.issues });
      return fail(res, 'BAD_AI_RESPONSE', 'The challenge feedback was incomplete. Try again.', 502);
    }
    aiLog('Gemini', 'challenge/feedback', 'VALIDATED_OUTPUT', requestId, { model: FAST_MODEL, strengthCount: feedback.data.strengths.length, elapsedMs: Date.now() - startedAt });
    return json(res, { success: true, feedback: feedback.data, model: FAST_MODEL });
  } catch (error) {
    const mapped = errorPayload(error);
    aiLog('Gemini', 'challenge/feedback', 'ERROR', requestId, { code: mapped.code, status: mapped.status, message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[challenge/feedback]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

app.post('/api/character/assist', async (req, res) => {
  const parsed = CharacterAssistRequest.safeParse(req.body);
  if (!parsed.success) return fail(res, 'BAD_REQUEST', 'Provide a character field and name.', 400);
  const ai = getAi();
  if (!ai) return aiUnavailable(res);
  const { fieldName, characterName, knownDetails } = parsed.data;
  const fieldLabels: Record<string, string> = {
    personality: 'a vivid personality in one or two sentences',
    goals: 'one clear goal and motivation in one sentence',
    specialAbilities: 'one interesting special ability in one sentence',
    backstory: 'a short backstory in two sentences',
  };
  const prompt = `${SAFETY_INSTRUCTION}\n\nHelp a student aged 11-16 develop a fictional character for their animation story.\nCHARACTER NAME: ${characterName}\nKNOWN DETAILS: ${knownDetails || 'none yet'}\n\nWrite ${fieldLabels[fieldName] ?? 'a short creative suggestion'}. Be imaginative and age-appropriate. Return JSON only: {"suggestion": "..."}. No extra text.`;
  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  aiLog('Gemini', 'character/assist', 'REQUEST', requestId, {
    model: FAST_MODEL, fieldName, nameLength: characterName.length,
    estimatedInputTokens: estimateTokensFromText(prompt),
  });
  try {
    const result = await withTimeout(generateWithRetry(() => ai.models.generateContent({
      model: FAST_MODEL, contents: prompt,
      config: { responseMimeType: 'application/json', maxOutputTokens: 400, temperature: 0.7 },
    })), REQUEST_TIMEOUT_MS);
    const rawOutput = (result.text || '').trim();
    const suggestion = z.object({ suggestion: z.string().min(1) }).safeParse(parseModelJson(rawOutput));
    if (!suggestion.success) {
      aiLog('Gemini', 'character/assist', 'VALIDATION_FAILED', requestId, { issues: suggestion.error.issues });
      return fail(res, 'BAD_AI_RESPONSE', 'The AI had no suggestion. Try again.', 502);
    }
    aiLog('Gemini', 'character/assist', 'VALIDATED_OUTPUT', requestId, { model: FAST_MODEL, suggestionLength: suggestion.data.suggestion.length, elapsedMs: Date.now() - startedAt });
    return json(res, { success: true, suggestion: suggestion.data.suggestion, model: FAST_MODEL });
  } catch (error) {
    const mapped = errorPayload(error);
    aiLog('Gemini', 'character/assist', 'ERROR', requestId, { code: mapped.code, status: mapped.status, message: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt });
    console.error('[character/assist]', mapped.code, error);
    return fail(res, mapped.code, mapped.message, mapped.status);
  }
});

app.get('/api/audio/health', async (_req, res) => {
  const health = await checkHeadTtsHealth();
  return json(res, {
    success: true,
    available: health.available,
    provider: 'HeadTTS / Kokoro',
    baseUrl: health.baseUrl,
    message: health.message,
  });
});

app.post('/api/audio/synthesize', async (req, res) => {
  const parsed = AudioSynthesizeRequest.safeParse(req.body);
  if (!parsed.success) {
    return fail(res, 'BAD_AUDIO_REQUEST', 'Provide a sceneId and narration text of no more than 500 characters.', 400);
  }

  const requestId = String(res.locals.requestId || randomUUID());
  const startedAt = Date.now();
  const { sceneId, text, voice, speed } = parsed.data;
  const settings = getHeadTtsSettings();
  aiLog('CINEMORA', 'audio/synthesize', 'APPLICATION_INPUT', requestId, {
    sceneId,
    narration: text,
    narrationCharacters: text.length,
    provider: 'HeadTTS / Kokoro local neural TTS',
    voice: voice || settings.defaultVoice,
    language: settings.language,
    speed: speed ?? settings.defaultSpeed,
    audioEncoding: 'wav',
  });

  try {
    const result = await synthesizeWithHeadTts({ sceneId, text, voice, speed, requestId });
    aiLog('CINEMORA', 'audio/synthesize', 'APPLICATION_OUTPUT', requestId, {
      sceneId,
      provider: 'HeadTTS / Kokoro',
      audioEncoding: result.audioEncoding,
      audioBytes: Math.floor((result.audio.length * 3) / 4),
      wordCount: result.words.length,
      durationMs: result.durationMs,
      elapsedMs: Date.now() - startedAt,
      audioPayload: '[WAV_AUDIO_REDACTED]',
    });
    return json(res, {
      success: true,
      sceneId,
      provider: 'headtts-kokoro',
      voice: result.voice,
      language: result.language,
      speed: result.speed,
      audioEncoding: result.audioEncoding,
      mimeType: 'audio/wav',
      audio: result.audio,
      words: result.words,
      wtimes: result.wtimes,
      wdurations: result.wdurations,
      durationMs: result.durationMs,
    });
  } catch (error) {
    if (error instanceof HeadTtsError) {
      aiLog('HeadTTS', 'audio/synthesize', 'ERROR', requestId, {
        sceneId,
        code: error.code,
        status: error.status,
        message: error.message,
        elapsedMs: Date.now() - startedAt,
      });
      console.error('[audio/synthesize:headtts]', error.code, error.status, error.message);
      return fail(res, error.code, error.message, error.status);
    }
    aiLog('HeadTTS', 'audio/synthesize', 'UNEXPECTED_ERROR', requestId, {
      sceneId,
      message: error instanceof Error ? error.message : String(error),
      elapsedMs: Date.now() - startedAt,
    });
    console.error('[audio/synthesize:headtts]', error);
    return fail(res, 'HEADTTS_REQUEST_FAILED', 'Local narration generation failed. Check the HeadTTS terminal and try again.', 502);
  }
});

app.use('/api', (_req, res) => fail(res, 'NOT_FOUND', 'The requested CINEMORA API endpoint does not exist.', 404));

// In production, Express serves the Vite build and API from one origin.
if (IS_PRODUCTION) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const distPath = path.resolve(here, '../dist');
  app.use(express.static(distPath, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

async function startServer(): Promise<void> {
  const httpServer = createHttpServer(app);

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server]', error);
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return fail(res, 'SERVER_ERROR', message.includes('CORS') ? 'The request origin is not allowed.' : 'Unexpected server error. Check the Node.js server logs.', 500);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CINEMORA application listening on http://0.0.0.0:${PORT}`);
    console.log(`Gemini text key configured: ${Boolean(process.env.GEMINI_API_KEY?.trim())}`);
    console.log(`Agnes image key configured: ${isAgnesConfigured()}`);
    console.log(`Local narration endpoint: ${getHeadTtsSettings().baseUrl} (HeadTTS/Kokoro; check /api/audio/health)`);
    console.log(`Text model: ${TEXT_MODEL}; fast model: ${FAST_MODEL}; storyboard model: ${STORYBOARD_MODEL}; image provider: Agnes AI (${getAgnesModel()})`);
    console.log(`Detailed AI terminal logs: ${process.env.AI_DEBUG_LOGS?.trim().toLowerCase() === 'false' ? 'disabled' : IS_PRODUCTION ? 'disabled by default in production' : 'enabled (prompts and text outputs shown; secrets and image bytes redacted)'}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error('[startup]', error);
  process.exitCode = 1;
});
