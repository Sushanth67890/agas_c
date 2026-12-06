import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyProject } from '../../src/types/story.js';
import { clearAllMemoryData, getImageBlob, loadSession, saveImageBlob, saveSession, deleteSessionData } from '../../src/storage/sessionRepository.js';

test('student project data is memory-only and is not restored after a simulated page refresh', async () => {
  await clearAllMemoryData();
  const project = createEmptyProject('test-session');
  project.story = null;
  await saveSession(project, []);
  await saveImageBlob('test-session', 'scene-1', new Blob(['image-bytes'], { type: 'image/png' }));
  assert.ok(await getImageBlob('test-session', 'scene-1'));
  // loadSession intentionally always returns null: the app never restores state after refresh.
  assert.equal(await loadSession(), null);
  await deleteSessionData('test-session');
  assert.equal(await getImageBlob('test-session', 'scene-1'), null);
});
