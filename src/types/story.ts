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

export type CharacterRole = 'Main character' | 'Supporting character' | 'Antagonist' | 'Narrator';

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
  role?: CharacterRole;
  strengths?: string;
  weaknesses?: string;
  goals?: string;
  specialAbilities?: string;
  facialExpressions?: string;
  relationships?: string;
  continuityRules?: string;
  manualCreated?: boolean;
  portraitKey?: string;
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
  direction?: SceneDirection;
}

export interface StoryIdea {
  idea: string;
  mainCharacter: string;
  setting: string;
  genre: Genre;
  mood: Mood;
  length: StoryLength;
}

export interface SceneDirection {
  cameraFraming: string;
  cameraMovement: string;
  lighting: string;
  mood: string;
  composition: string;
  transition: string;
  appliedAt: number;
}

export const CAMERA_FRAMINGS = [
  'Extreme close-up',
  'Close-up',
  'Medium shot',
  'Wide shot',
  'Establishing shot',
  'Over-the-shoulder shot',
  'Aerial view',
] as const;

export const CAMERA_MOVEMENTS = [
  'Static camera',
  'Pan',
  'Tilt',
  'Zoom in',
  'Zoom out',
  'Tracking movement',
  'Gentle cinematic movement',
] as const;

export const LIGHTING_OPTIONS = [
  'Bright daylight',
  'Golden-hour light',
  'Soft indoor light',
  'Dramatic shadows',
  'Moonlight',
  'Magical glow',
  'Atmospheric lighting',
] as const;

export const DIRECTOR_MOODS = [
  'Happy',
  'Mysterious',
  'Exciting',
  'Peaceful',
  'Suspenseful',
  'Emotional',
  'Magical',
] as const;

export const TRANSITION_OPTIONS = ['Cut', 'Fade', 'Dissolve', 'Slide', 'Zoom transition'] as const;

export interface AdventureChoice {
  id: string;
  label: string;
}

export interface AdventureNode {
  id: string;
  parentId: string | null;
  choiceLabel: string;
  title: string;
  storySegment: string;
  choices: AdventureChoice[];
}

export interface AdventureState {
  nodes: AdventureNode[];
  activeNodeId: string | null;
}

export interface ChallengeScores {
  creativity: number;
  clarity: number;
  structure: number;
  characters: number;
  originality: number;
}

export interface ChallengeFeedback {
  strengths: string[];
  improvement: string;
  scores: ChallengeScores;
}

export interface ChallengeEntry {
  id: string;
  challengeId: string;
  response: string;
  feedback: ChallengeFeedback | null;
  completedAt: number;
}

export type PosterLayout =
  | 'Adventure'
  | 'Fantasy'
  | 'Mystery'
  | 'Science Fiction'
  | 'Comedy'
  | 'Nature'
  | 'Heroic';

export interface PosterDesign {
  title: string;
  tagline: string;
  description: string;
  characters: string;
  genre: string;
  mood: string;
  layout: PosterLayout;
  credit: string;
  imageKey: string | null;
  titlePlacement: 'top' | 'bottom' | 'center';
}

export type AmbienceCategory =
  | 'none'
  | 'nature'
  | 'rain'
  | 'wind'
  | 'forest'
  | 'water'
  | 'city'
  | 'footsteps'
  | 'door'
  | 'magical'
  | 'scifi'
  | 'action'
  | 'transition';

export type MusicBed = 'none' | 'gentle' | 'tense' | 'uplifting';

export interface SceneSoundPlan {
  ambience: AmbienceCategory;
  effects: string[];
  music: MusicBed;
  volume: number;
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
  adventure: AdventureState;
  challenges: ChallengeEntry[];
  poster: PosterDesign | null;
  soundPlans: Record<string, SceneSoundPlan>;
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
    adventure: { nodes: [], activeNodeId: null },
    challenges: [],
    poster: null,
    soundPlans: {},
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

export function makeSafeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
