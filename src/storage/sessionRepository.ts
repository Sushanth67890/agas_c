import type { StoryProject } from '@/types/story';

export interface LoadedSession { project: StoryProject; images: Map<string, Blob>; }
export const IDLE_TIMEOUT_MINUTES = 15;
export const IDLE_WARNING_SECONDS = 60;
export const MAX_SESSION_HOURS = 2;

const projects = new Map<string, StoryProject>();
const images = new Map<string, Blob>();
const imageKey = (sessionId: string, sceneId: string) => `${sessionId}:${sceneId}`;

// All data is deliberately held in JavaScript memory only.
// It disappears automatically when the browser page is refreshed or closed.
export function isStorageUnavailable(): boolean { return false; }
export function writeSessionId(_sessionId: string): void { /* memory-only session */ }
export function clearSessionId(): void { /* memory-only session */ }
export async function cleanupExpiredSessions(): Promise<void> { /* no persistent storage exists */ }
export async function loadSession(): Promise<LoadedSession | null> { return null; }
export async function saveSession(project: StoryProject, imageEntries: [string, Blob][] = []): Promise<void> {
  projects.set(project.sessionId, { ...project, updatedAt: Date.now() });
  for (const [sceneId, blob] of imageEntries) images.set(imageKey(project.sessionId, sceneId), blob);
}
export async function saveImageBlob(sessionId: string, sceneId: string, blob: Blob): Promise<void> {
  images.set(imageKey(sessionId, sceneId), blob);
}
export async function getImageBlob(sessionId: string, sceneId: string): Promise<Blob | null> {
  return images.get(imageKey(sessionId, sceneId)) ?? null;
}
export async function deleteImageBlob(sessionId: string, sceneId: string): Promise<void> {
  images.delete(imageKey(sessionId, sceneId));
}
export async function deleteSessionData(sessionId: string): Promise<void> {
  projects.delete(sessionId);
  for (const key of [...images.keys()]) if (key.startsWith(`${sessionId}:`)) images.delete(key);
}
export async function clearAllMemoryData(): Promise<void> {
  projects.clear();
  images.clear();
}
