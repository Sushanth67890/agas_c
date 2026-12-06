import type { Story } from '../../src/types/story.js';

export interface CompactCharacterContext {
  name: string;
  personality: string;
}

export interface CompactStoryContext {
  title: string;
  synopsis: string;
  genre: string;
  mood: string;
  setting: string;
  characters: CompactCharacterContext[];
  plotBeats: {
    beginning: string;
    middle: string;
    climax: string;
    ending: string;
  };
}

export interface CompactSceneCharacter {
  id: string;
  name: string;
  personality: string;
  colorPalette: string;
  canonicalDescription: string;
}

function clean(value: unknown, maxChars: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback;
  if (normalized.length <= maxChars) return normalized;
  const clipped = normalized.slice(0, maxChars);
  const lastSpace = clipped.lastIndexOf(' ');
  return `${clipped.slice(0, lastSpace > maxChars * 0.65 ? lastSpace : maxChars).trim()}…`;
}

export function buildCompactStoryContext(story: Story): CompactStoryContext {
  return {
    title: clean(story.title, 100, 'Untitled story'),
    synopsis: clean(story.synopsis, 280, 'A short, age-appropriate story.'),
    genre: clean(story.genre, 60, 'Adventure'),
    mood: clean(story.mood, 40, 'Hopeful'),
    setting: clean(story.setting, 120, 'A fictional setting'),
    characters: (story.characters || []).slice(0, 4).map((character) => ({
      name: clean(character.name, 48, 'Character'),
      personality: clean(character.personality, 100, 'Kind and curious.'),
    })),
    plotBeats: {
      beginning: clean(story.beginning, 150, 'Introduce the main character and setting.'),
      middle: clean(story.middle, 150, 'The character faces a meaningful challenge.'),
      climax: clean(story.climax, 150, 'The character makes a brave or thoughtful choice.'),
      ending: clean(story.ending, 150, 'Resolve the challenge in a constructive way.'),
    },
  };
}

export function buildCompactSceneCharacterBible(
  characters: Array<{
    id: string;
    name: string;
    personality: string;
    colorPalette: string;
    canonicalDescription: string;
  }>,
  sceneCharacterNames: string[],
): CompactSceneCharacter[] {
  const selected = sceneCharacterNames.length
    ? characters.filter((character) => sceneCharacterNames.includes(character.name))
    : characters;
  return selected.slice(0, 4).map((character) => ({
    id: clean(character.id, 48, character.name),
    name: clean(character.name, 48, 'Character'),
    personality: clean(character.personality, 100),
    colorPalette: clean(character.colorPalette, 80),
    canonicalDescription: clean(character.canonicalDescription, 420, character.name),
  }));
}

export function estimateTokensFromText(text: string): number {
  // Rough diagnostic estimate only. Provider usageMetadata is the authoritative count.
  return Math.max(1, Math.ceil(text.length / 4));
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
