import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { GROUPS, emojiImage, pickEmoji } from '../../site/js/emoji.js';

const all = GROUPS.flatMap(({ emoji }) => emoji);

test('there are at least 30 different emoji, each with its own image', () => {
  assert.ok(new Set(all).size >= 30);
  assert.equal(new Set(all.map(emojiImage)).size, all.length);
  for (const emoji of all) {
    assert.ok(existsSync(new URL(`../../site/${emojiImage(emoji)}`, import.meta.url)), emoji);
  }
});

test('an emoji does not repeat until the rest of its group has been shown', () => {
  const rolls = [0, 0.8, 0.99]; // one that lands in each group
  for (const [index, { emoji: group }] of GROUPS.entries()) {
    const entries = [];
    for (let i = 0; i < group.length; i++) {
      const numbers = [rolls[index], Math.random()];
      entries.push({ emoji: pickEmoji(entries, () => numbers.shift()) });
    }
    assert.deepEqual(new Set(entries.map(({ emoji }) => emoji)), new Set(group));
  }
});

test('the groups are drawn according to their chance', () => {
  assert.ok(Math.abs(GROUPS.reduce((sum, { chance }) => sum + chance, 0) - 1) < 1e-9);
  const groupAt = (roll) => GROUPS.findIndex(({ emoji }) => emoji.includes(pickEmoji([], () => roll)));
  assert.deepEqual([0, 0.69, 0.71, 0.94, 0.96, 0.999].map(groupAt), [0, 0, 1, 1, 2, 2]);
});
