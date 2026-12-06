export type Genre =
  | 'Fantasy Adventure'
  | 'Space Exploration'
  | 'Animal Friendship'
  | 'Mystery'
  | 'Science Fiction'
  | 'Magical World'
  | 'Environmental Adventure'
  | 'Educational Story';

export type Mood =
  | 'Magical'
  | 'Exciting'
  | 'Funny'
  | 'Emotional'
  | 'Inspiring'
  | 'Mysterious';

export type StoryLength = 'short' | 'medium' | 'long';

export const SCENE_COUNT: Record<StoryLength, number> = {
  short: 4,
  medium: 6,
  long: 8,
};

export interface Character {
  id: string;
  name: string;
  ageRange: string;
  face: string;
  hair: string;
  clothing: string;
  body: string;
  distinctiveFeatures: string;
  personality: string;
  colorPalette: string;
  canonicalDescription: string;
}

export type SceneStatus = 'pending' | 'queued' | 'generating' | 'completed' | 'failed';

export type CameraFraming = string;

export interface Scene {
  id: string;
  sequence: number;
  title: string;
  durationSeconds: number;
  location: string;
  timeOfDay: string;
  charactersPresent: string[];
  action: string;
  description: string;
  dialogue: string;
  narration: string;
  cameraFraming: CameraFraming;
  cameraMovement: string;
  lighting: string;
  transition: string;
  imagePrompt: string;
  status: SceneStatus;
  error?: string;
  isSampleImage?: boolean;
}

export interface StoryIdea {
  idea: string;
  mainCharacter: string;
  setting: string;
  genre: Genre;
  mood: Mood;
  length: StoryLength;
}

export interface Story {
  title: string;
  synopsis: string;
  genre: string;
  mood: string;
  setting: string;
  characters: Pick<Character, 'name' | 'personality'>[];
  beginning: string;
  middle: string;
  climax: string;
  ending: string;
  storyText: string;
}

export type VisualStyle =
  | 'Realistic 3D Cinematic Animation'
  | 'Photorealistic Cinema'
  | 'Fantasy Illustration'
  | 'Original 3D Storybook'
  | 'Science Fiction Cinema';

export interface StoryProject {
  sessionId: string;
  createdAt: number;
  updatedAt: number;
  idea: StoryIdea | null;
  story: Story | null;
  characterBible: Character[];
  scenes: Scene[];
  visualStyle: VisualStyle;
}

export function createEmptyProject(sessionId: string): StoryProject {
  return {
    sessionId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    idea: null,
    story: null,
    characterBible: [],
    scenes: [],
    visualStyle: 'Realistic 3D Cinematic Animation',
  };
}

export const GENRES: Genre[] = [
  'Fantasy Adventure',
  'Space Exploration',
  'Animal Friendship',
  'Mystery',
  'Science Fiction',
  'Magical World',
  'Environmental Adventure',
  'Educational Story',
];

export const MOODS: Mood[] = [
  'Magical',
  'Exciting',
  'Funny',
  'Emotional',
  'Inspiring',
  'Mysterious',
];

export const LENGTH_OPTIONS: { value: StoryLength; label: string; scenes: number }[] = [
  { value: 'short', label: 'Short', scenes: 4 },
  { value: 'medium', label: 'Medium', scenes: 6 },
  { value: 'long', label: 'Long', scenes: 8 },
];

export const VISUAL_STYLES: VisualStyle[] = [
  'Realistic 3D Cinematic Animation',
  'Photorealistic Cinema',
  'Fantasy Illustration',
  'Original 3D Storybook',
  'Science Fiction Cinema',
];

export const SAMPLE_IDEAS: StoryIdea[] = [
  {
    idea: 'A little robot discovers a magical forest where the trees glow at night.',
    mainCharacter: 'Bolt, a curious little robot',
    setting: 'A glowing magical forest',
    genre: 'Fantasy Adventure',
    mood: 'Magical',
    length: 'short',
  },
  {
    idea: 'A young astronaut explores an unknown planet and finds a hidden ocean under the ice.',
    mainCharacter: 'Mira, a brave young astronaut',
    setting: 'A frozen planet far from Earth',
    genre: 'Space Exploration',
    mood: 'Exciting',
    length: 'medium',
  },
  {
    idea: 'A lonely dragon learns the meaning of friendship with a small village girl.',
    mainCharacter: 'Ember, a shy young dragon',
    setting: 'A mountain village above the clouds',
    genre: 'Animal Friendship',
    mood: 'Emotional',
    length: 'short',
  },
  {
    idea: 'A girl protects an endangered jungle from a mysterious machine that swallows trees.',
    mainCharacter: 'Asha, a determined girl who loves animals',
    setting: 'A deep green rainforest',
    genre: 'Environmental Adventure',
    mood: 'Inspiring',
    length: 'medium',
  },
  {
    idea: 'A detective cat solves the mystery of the disappearing stars.',
    mainCharacter: 'Whiskers, a clever detective cat',
    setting: 'A quiet town under the night sky',
    genre: 'Mystery',
    mood: 'Mysterious',
    length: 'long',
  },
];

export const SAFETY_MESSAGE =
  'Create kind, respectful stories. Do not enter personal information.';
