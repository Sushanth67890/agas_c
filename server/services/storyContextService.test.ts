import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompactStoryContext,
  buildCompactSceneCharacterBible,
  estimateTokensFromText,
} from './storyContextService.js';
import type { Story } from '../../src/types/story.js';

const longStory: Story = {
  title: "Ember's Warmth",
  synopsis: 'A shy young dragon discovers friendship with a village girl and uses his warmth to help the village.',
  genre: 'Animal Friendship',
  mood: 'Emotional',
  setting: 'A mountain village above the clouds',
  characters: [
    { name: 'Ember', personality: 'Shy, gentle and self-conscious about his fire.' },
    { name: 'Maya', personality: 'Curious, compassionate and perceptive.' },
  ],
  beginning: 'Ember hides in a cavern high above the cloud line, watching the village lights while longing for companionship.',
  middle: 'Maya climbs the mountain searching for a lost wind-chime and discovers Ember in his cave.',
  climax: 'A sudden frost threatens the village gardens, and Ember must decide whether to reveal himself.',
  ending: 'Ember gently warms the gardens and discovers that friendship helps him share his gift.',
  storyText: 'Long full story text '.repeat(500),
};

test('compact storyboard context excludes full storyText and limits each plot beat', () => {
  const compact = buildCompactStoryContext(longStory);
  const serialized = JSON.stringify(compact);
  assert.equal('storyText' in compact, false);
  assert.equal(compact.characters.length, 2);
  assert.ok(compact.plotBeats.beginning.length <= 151);
  assert.ok(compact.plotBeats.middle.length <= 151);
  assert.ok(serialized.length < 1400);
  assert.equal(serialized.includes('Long full story text'), false);
});

test('scene regeneration sends only characters present in the current scene', () => {
  const selected = buildCompactSceneCharacterBible([
    { id: 'c1', name: 'Ember', personality: 'Shy', colorPalette: 'Copper', canonicalDescription: 'A small copper dragon.' },
    { id: 'c2', name: 'Maya', personality: 'Kind', colorPalette: 'Blue', canonicalDescription: 'A young village girl.' },
    { id: 'c3', name: 'Villager', personality: 'Friendly', colorPalette: 'Green', canonicalDescription: 'A village gardener.' },
  ], ['Ember', 'Maya']);
  assert.deepEqual(selected.map((item) => item.name), ['Ember', 'Maya']);
  assert.ok(JSON.stringify(selected).length < 1000);
});

test('token estimate is positive and explicitly approximate', () => {
  assert.equal(estimateTokensFromText('12345678'), 2);
});
