import { z } from 'zod';
import { invokeCinemora, parseResult, ApiFailure } from './apiClient';
import type { StoryIdea, Story } from '@/types/story';
import type { Character, Scene } from '@/types/story';

const characterSchema = z.object({
  id: z.string(),
  name: z.string(),
  ageRange: z.string(),
  face: z.string(),
  hair: z.string(),
  clothing: z.string(),
  body: z.string(),
  distinctiveFeatures: z.string(),
  personality: z.string(),
  colorPalette: z.string(),
  canonicalDescription: z.string(),
});

const storySchema = z.object({
  title: z.string(),
  synopsis: z.string(),
  genre: z.string(),
  mood: z.string(),
  setting: z.string(),
  characters: z.array(z.object({ name: z.string(), personality: z.string() })),
  beginning: z.string(),
  middle: z.string(),
  climax: z.string(),
  ending: z.string(),
  storyText: z.string(),
});

const sceneSchema = z.object({
  id: z.string(),
  sequence: z.number(),
  title: z.string(),
  durationSeconds: z.number(),
  location: z.string(),
  timeOfDay: z.string(),
  charactersPresent: z.array(z.string()),
  action: z.string(),
  description: z.string(),
  dialogue: z.string(),
  narration: z.string(),
  cameraFraming: z.string(),
  cameraMovement: z.string(),
  lighting: z.string(),
  transition: z.string(),
  imagePrompt: z.string(),
});

export async function generateStory(idea: StoryIdea, visualStyle: string): Promise<Story> {
  const res = await invokeCinemora('POST', 'story/generate', {
    idea: idea.idea,
    mainCharacter: idea.mainCharacter,
    setting: idea.setting,
    genre: idea.genre,
    mood: idea.mood,
    length: idea.length,
    visualStyle,
  });
  return parseResult(res, (body) => {
    const parsed = storySchema.safeParse(body.story);
    if (!parsed.success) {
      throw new ApiFailure('BAD_AI_RESPONSE', 'The AI story was incomplete. Please try again.');
    }
    return parsed.data as Story;
  });
}

function compactStoryContext(story: Story) {
  const clip = (value: string, max: number) => {
    const text = (value || '').replace(/\s+/g, ' ').trim();
    if (text.length <= max) return text;
    const part = text.slice(0, max);
    const boundary = part.lastIndexOf(' ');
    return `${part.slice(0, boundary > max * 0.65 ? boundary : max).trim()}…`;
  };
  return {
    title: clip(story.title, 100),
    synopsis: clip(story.synopsis, 280),
    genre: clip(story.genre, 60),
    mood: clip(story.mood, 40),
    setting: clip(story.setting, 120),
    characters: story.characters.slice(0, 4).map((character) => ({
      name: clip(character.name, 48),
      personality: clip(character.personality, 100),
    })),
    plotBeats: {
      beginning: clip(story.beginning, 150),
      middle: clip(story.middle, 150),
      climax: clip(story.climax, 150),
      ending: clip(story.ending, 150),
    },
  };
}

export async function generateStoryboard(
  story: Story,
  sceneCount: number,
): Promise<{ characterBible: Character[]; scenes: Scene[] }> {
  // Intentionally omit storyText: the backend receives only a compact plot summary.
  const storyContext = compactStoryContext(story);
  const res = await invokeCinemora('POST', 'storyboard/generate', { storyContext, sceneCount });
  return parseResult(res, (body) => {
    const raw = body.storyboard as unknown;
    const parsed = z
      .object({ characterBible: z.array(characterSchema), scenes: z.array(sceneSchema) })
      .safeParse(raw);
    if (!parsed.success || parsed.data.scenes.length !== sceneCount) {
      throw new ApiFailure('BAD_AI_RESPONSE', 'The storyboard was incomplete. Please try again.');
    }
    const scenes = parsed.data.scenes.map((s, i) => ({
      ...s,
      sequence: i + 1,
      status: 'pending' as const,
    }));
    return { characterBible: parsed.data.characterBible, scenes: scenes as Scene[] };
  });
}

export async function regenerateScene(
  story: Story,
  characterBible: Character[],
  scene: Scene,
  instruction: string,
): Promise<Scene> {
  const relevantCharacters = characterBible
    .filter((character) => scene.charactersPresent.includes(character.name))
    .slice(0, 4);
  const selectedCharacters = (relevantCharacters.length ? relevantCharacters : characterBible.slice(0, 2))
    .map((character) => ({
      id: character.id,
      name: character.name,
      personality: character.personality.slice(0, 100),
      colorPalette: character.colorPalette.slice(0, 80),
      canonicalDescription: character.canonicalDescription.slice(0, 420),
    }));
  const compactScene = {
    id: scene.id,
    sequence: scene.sequence,
    title: scene.title.slice(0, 100),
    location: scene.location.slice(0, 120),
    action: scene.action.slice(0, 240),
    description: scene.description.slice(0, 300),
    charactersPresent: scene.charactersPresent.slice(0, 4),
  };
  const res = await invokeCinemora('POST', 'storyboard/scene/regenerate', {
    storyContext: compactStoryContext(story),
    characterBible: selectedCharacters,
    scene: compactScene,
    instruction: instruction.slice(0, 300),
  });
  return parseResult(res, (body) => {
    const parsed = sceneSchema.safeParse(body.scene);
    if (!parsed.success) {
      throw new ApiFailure('BAD_AI_RESPONSE', 'The scene could not be read. Please try again.');
    }
    return {
      ...scene,
      ...parsed.data,
      id: scene.id,
      sequence: scene.sequence,
      status: 'pending' as const,
    } as Scene;
  });
}

export function compactStoryContextForAdventure(story: Story) {
  const clip = (value: string, max: number) => {
    const text = (value || '').replace(/\s+/g, ' ').trim();
    if (text.length <= max) return text;
    const part = text.slice(0, max);
    const boundary = part.lastIndexOf(' ');
    return `${part.slice(0, boundary > max * 0.65 ? boundary : max).trim()}…`;
  };
  return {
    title: clip(story.title, 100),
    synopsis: clip(story.synopsis, 280),
    genre: clip(story.genre, 60),
    mood: clip(story.mood, 40),
    setting: clip(story.setting, 120),
    characters: story.characters.slice(0, 4).map((c) => ({
      name: clip(c.name, 48),
      personality: clip(c.personality, 100),
    })),
    plotBeats: {
      beginning: clip(story.beginning, 150),
      middle: clip(story.middle, 150),
      climax: clip(story.climax, 150),
      ending: clip(story.ending, 150),
    },
  };
}

export interface BranchContinuation {
  segmentTitle: string;
  storySegment: string;
  choices: string[];
}

const branchSchema = z.object({
  segmentTitle: z.string().min(1),
  storySegment: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2).max(3),
});

export async function generateBranchContinuation(params: {
  storyContext: ReturnType<typeof compactStoryContext>;
  characterNames: string[];
  establishedSummary: string;
  choiceLabel: string;
}): Promise<BranchContinuation> {
  const res = await invokeCinemora('POST', 'adventure/continue', {
    storyContext: params.storyContext,
    characterNames: params.characterNames.slice(0, 6),
    establishedSummary: params.establishedSummary.slice(0, 1200),
    choiceLabel: params.choiceLabel.slice(0, 200),
  });
  return parseResult(res, (body) => {
    const parsed = branchSchema.safeParse(body.continuation);
    if (!parsed.success) {
      throw new ApiFailure('BAD_AI_RESPONSE', 'The next part of the adventure was incomplete. Please try again.');
    }
    return {
      segmentTitle: parsed.data.segmentTitle.slice(0, 120),
      storySegment: parsed.data.storySegment.slice(0, 4000),
      choices: parsed.data.choices.map((c) => c.slice(0, 120)),
    };
  });
}

export interface ChallengeFeedbackResult {
  strengths: string[];
  improvement: string;
  scores: { creativity: number; clarity: number; structure: number; characters: number; originality: number };
}

const challengeFeedbackSchema = z.object({
  strengths: z.array(z.string().min(1)).min(1).max(4),
  improvement: z.string().min(1),
  scores: z.object({
    creativity: z.number(),
    clarity: z.number(),
    structure: z.number(),
    characters: z.number(),
    originality: z.number(),
  }),
});

export async function evaluateChallengeResponse(params: {
  instruction: string;
  response: string;
}): Promise<ChallengeFeedbackResult> {
  const res = await invokeCinemora('POST', 'challenge/feedback', {
    instruction: params.instruction.slice(0, 400),
    response: params.response.slice(0, 4000),
  });
  return parseResult(res, (body) => {
    const parsed = challengeFeedbackSchema.safeParse(body.feedback);
    if (!parsed.success) {
      throw new ApiFailure('BAD_AI_RESPONSE', 'The challenge feedback was incomplete. Please try again.');
    }
    const clamp = (n: number) => Math.min(5, Math.max(1, Math.round(n)));
    return {
      strengths: parsed.data.strengths.map((s) => s.slice(0, 240)),
      improvement: parsed.data.improvement.slice(0, 400),
      scores: {
        creativity: clamp(parsed.data.scores.creativity),
        clarity: clamp(parsed.data.scores.clarity),
        structure: clamp(parsed.data.scores.structure),
        characters: clamp(parsed.data.scores.characters),
        originality: clamp(parsed.data.scores.originality),
      },
    };
  });
}

export async function generateCharacterAssist(params: {
  fieldName: 'personality' | 'goals' | 'specialAbilities' | 'backstory';
  characterName: string;
  knownDetails: string;
}): Promise<{ suggestion: string }> {
  const res = await invokeCinemora('POST', 'character/assist', {
    fieldName: params.fieldName,
    characterName: params.characterName.slice(0, 80),
    knownDetails: params.knownDetails.slice(0, 600),
  });
  return parseResult(res, (body) => {
    const suggestion = typeof body.suggestion === 'string' ? body.suggestion.trim() : '';
    if (!suggestion) {
      throw new ApiFailure('BAD_AI_RESPONSE', 'The AI had no suggestion. Please try again.');
    }
    return { suggestion: suggestion.slice(0, 600) };
  });
}

export interface GeneratedImage {
  sceneId: string;
  model: string;
  mimeType: string;
  blob: Blob;
}

export async function generateImage(
  prompt: string,
  sceneId: string,
  visualStyle: string,
): Promise<GeneratedImage> {
  const res = await invokeCinemora('POST', 'image/generate', {
    prompt,
    sceneId,
    visualStyle,
  });
  return parseResult(res, (body) => {
    const data = typeof body.data === 'string' ? body.data : '';
    const mimeType =
      typeof body.mimeType === 'string' ? body.mimeType : 'image/png';
    const model = typeof body.model === 'string' ? body.model : 'unknown';
    if (!data) {
      throw new ApiFailure('NO_IMAGE', 'The AI did not return an image. Please try again.');
    }
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return {
      sceneId,
      model,
      mimeType,
      blob: new Blob([bytes], { type: mimeType }),
    };
  });
}
