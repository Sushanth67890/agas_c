import { create } from 'zustand';
import {
  createEmptyProject,
  type AdventureNode,
  type ChallengeEntry,
  type Character,
  type PosterDesign,
  type Scene,
  type SceneDirection,
  type SceneSoundPlan,
  type Story,
  type StoryIdea,
  type StoryProject,
  type VisualStyle,
} from '@/types/story';
import {
  deleteSessionData,
  saveSession,
} from '@/storage/sessionRepository';

export type SaveState = 'idle' | 'saving' | 'saved' | 'unavailable';

interface StoryState {
  sessionId: string;
  project: StoryProject | null;
  saveState: SaveState;
  objectUrls: string[];
  saveTimer: number | null;
  initSession: () => Promise<void>;
  updateIdea: (idea: StoryIdea) => void;
  setStory: (story: Story) => void;
  setStoryboard: (characterBible: StoryProject['characterBible'], scenes: Scene[]) => void;
  updateScene: (scene: Scene) => void;
  removeScene: (sceneId: string) => void;
  addScene: (afterIndex: number) => void;
  moveScene: (sceneId: string, direction: -1 | 1) => void;
  setVisualStyle: (style: VisualStyle) => void;
  addManualCharacter: (character: Character) => void;
  updateCharacter: (character: Character) => void;
  removeCharacter: (characterId: string) => void;
  duplicateCharacter: (characterId: string) => void;
  addAdventureNode: (node: AdventureNode) => void;
  setActiveAdventureNode: (nodeId: string | null) => void;
  resetAdventureFrom: (nodeId: string) => void;
  addChallengeEntry: (entry: ChallengeEntry) => void;
  setPoster: (poster: PosterDesign | null) => void;
  setSceneSoundPlan: (sceneId: string, plan: SceneSoundPlan) => void;
  applySceneDirection: (sceneId: string, direction: SceneDirection) => void;
  setSceneStatus: (
    sceneId: string,
    status: Scene['status'],
    error?: string,
    isSample?: boolean,
  ) => void;
  newStory: () => Promise<void>;
  endSession: () => Promise<void>;
  trackObjectUrl: (url: string) => void;
  revokeObjectUrl: (url: string) => void;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useStoryStore = create<StoryState>((set, get) => ({
  sessionId: '',
  project: null,
  saveState: 'idle',
  objectUrls: [],
  saveTimer: null,

  initSession: async () => {
    if (get().sessionId) return;
    // A fresh in-memory project is created on every page load. Nothing is restored after refresh.
    const sessionId = makeId('kiosk');
    const project = createEmptyProject(sessionId);
    set({ sessionId, project, saveState: 'idle' });
  },

  updateIdea: (idea) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, idea, updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  setStory: (story) => {
    const p = get().project;
    if (!p) return;
    set({
      project: { ...p, story, characterBible: [], scenes: [], updatedAt: Date.now() },
    });
    void saveNow(get, set);
  },

  setStoryboard: (characterBible, scenes) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, characterBible, scenes, updatedAt: Date.now() } });
    void saveNow(get, set);
  },

  updateScene: (scene) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        scenes: p.scenes.map((s) => (s.id === scene.id ? scene : s)),
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  removeScene: (sceneId) => {
    const p = get().project;
    if (!p) return;
    const remaining = p.scenes
      .filter((s) => s.id !== sceneId)
      .map((s, i) => ({ ...s, sequence: i + 1 }));
    set({ project: { ...p, scenes: remaining, updatedAt: Date.now() } });
    void saveNow(get, set);
  },

  addScene: (afterIndex) => {
    const p = get().project;
    if (!p) return;
    const scene: Scene = {
      id: makeId('scene'),
      sequence: 0,
      title: 'New Scene',
      durationSeconds: 8,
      location: p.idea?.setting ?? 'Unspecified',
      timeOfDay: 'Day',
      charactersPresent: [],
      action: '',
      description: '',
      dialogue: '',
      narration: '',
      cameraFraming: 'Medium shot',
      cameraMovement: 'Static',
      lighting: 'Natural light',
      transition: 'Fade',
      imagePrompt: '',
      status: 'pending',
    };
    const scenes = [...p.scenes];
    scenes.splice(afterIndex + 1, 0, scene);
    scenes.forEach((s, i) => (s.sequence = i + 1));
    set({ project: { ...p, scenes, updatedAt: Date.now() } });
    void saveNow(get, set);
  },

  moveScene: (sceneId, direction) => {
    const p = get().project;
    if (!p) return;
    const scenes = [...p.scenes];
    const i = scenes.findIndex((s) => s.id === sceneId);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= scenes.length) return;
    [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
    scenes.forEach((s, k) => (s.sequence = k + 1));
    set({ project: { ...p, scenes, updatedAt: Date.now() } });
    void saveNow(get, set);
  },

  setVisualStyle: (style) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, visualStyle: style, updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  addManualCharacter: (character) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, characterBible: [...p.characterBible, character], updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  updateCharacter: (character) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        characterBible: p.characterBible.map((c) => (c.id === character.id ? character : c)),
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  removeCharacter: (characterId) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        characterBible: p.characterBible.filter((c) => c.id !== characterId),
        updatedAt: Date.now(),
      },
    });
    void saveNow(get, set);
  },

  duplicateCharacter: (characterId) => {
    const p = get().project;
    if (!p) return;
    const source = p.characterBible.find((c) => c.id === characterId);
    if (!source) return;
    const copy: Character = {
      ...source,
      id: makeId('character'),
      name: `${source.name} (copy)`,
      portraitKey: undefined,
    };
    set({ project: { ...p, characterBible: [...p.characterBible, copy], updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  addAdventureNode: (node) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        adventure: {
          nodes: [...p.adventure.nodes, node],
          activeNodeId: node.id,
        },
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  setActiveAdventureNode: (nodeId) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, adventure: { ...p.adventure, activeNodeId: nodeId }, updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  // Explore an alternative branch: drop everything after the revisited node so the
  // original path text is replaced by the new continuation from that point.
  resetAdventureFrom: (nodeId) => {
    const p = get().project;
    if (!p) return;
    const index = p.adventure.nodes.findIndex((n) => n.id === nodeId);
    if (index < 0) return;
    const kept = p.adventure.nodes.slice(0, index + 1);
    set({
      project: {
        ...p,
        adventure: { nodes: kept, activeNodeId: nodeId },
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  addChallengeEntry: (entry) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, challenges: [...p.challenges, entry], updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  setPoster: (poster) => {
    const p = get().project;
    if (!p) return;
    set({ project: { ...p, poster, updatedAt: Date.now() } });
    scheduleSave(get, set);
  },

  setSceneSoundPlan: (sceneId, plan) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        soundPlans: { ...p.soundPlans, [sceneId]: plan },
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  applySceneDirection: (sceneId, direction) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                direction,
                cameraFraming: direction.cameraFraming,
                cameraMovement: direction.cameraMovement,
                lighting: direction.lighting,
                transition: direction.transition,
              }
            : s,
        ),
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  setSceneStatus: (sceneId, status, error, isSample) => {
    const p = get().project;
    if (!p) return;
    set({
      project: {
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                status,
                error: error ?? (status === 'failed' ? s.error : undefined),
                isSampleImage: isSample ?? s.isSampleImage,
              }
            : s,
        ),
        updatedAt: Date.now(),
      },
    });
    scheduleSave(get, set);
  },

  newStory: async () => {
    const { sessionId, objectUrls } = get();
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    await deleteSessionData(sessionId);
    const fresh = createEmptyProject(sessionId || makeId('kiosk'));
    set({ sessionId: fresh.sessionId, project: fresh, saveState: 'idle', objectUrls: [] });
  },

  endSession: async () => {
    const { sessionId, objectUrls } = get();
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    await deleteSessionData(sessionId);
    set({ project: null, sessionId: '', saveState: 'idle', objectUrls: [], saveTimer: null });
  },

  trackObjectUrl: (url) => {
    set((s) => ({ objectUrls: [...s.objectUrls, url] }));
  },

  revokeObjectUrl: (url) => {
    URL.revokeObjectURL(url);
    set((s) => ({ objectUrls: s.objectUrls.filter((u) => u !== url) }));
  },
}));

function scheduleSave(
  get: () => StoryState,
  set: (partial: Partial<StoryState>) => void,
): void {
  const existing = get().saveTimer;
  if (existing) window.clearTimeout(existing);
  const timer = window.setTimeout(() => void saveNow(get, set), 600);
  set({ saveTimer: timer });
}

async function saveNow(
  get: () => StoryState,
  set: (partial: Partial<StoryState>) => void,
): Promise<void> {
  const p = get().project;
  if (!p) return;
  set({ saveState: 'saving' });
  try {
    await saveSession(p, []);
    set({ saveState: 'saved' });
  } catch {
    set({ saveState: 'unavailable' });
  }
}

