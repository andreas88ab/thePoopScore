import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { KEY, dailyCounts, loadLog, mergeLogs, newEntry, removeEntry, saveLog, successes, toggleDry, visibleEntries } from '../../site/js/store.js';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

test('the log survives saving and loading', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadLog(storage), []);
  const entries = [newEntry('poop', '🚀', 1), newEntry('poop', '⭐', 2)];
  assert.equal(saveLog(storage, entries), true);
  assert.deepEqual(loadLog(storage), entries);
});

test('an unreadable log is kept aside, not lost', () => {
  const storage = fakeStorage({ [KEY]: '{broken' });
  assert.deepEqual(loadLog(storage), []);
  assert.equal(storage.getItem(`${KEY}:unreadable`), '{broken');
});

test('entries saved before ids existed get one', () => {
  const storage = fakeStorage({ [KEY]: '{"version":1,"entries":[{"at":1,"type":"poop"}]}' });
  assert.match(loadLog(storage)[0].id, /^[0-9a-f]{32}$/);
});

test('merging keeps every entry once, in order, and remembers what is shared', () => {
  const [a, b, c] = [newEntry('poop', '⭐', 1), newEntry('poop', '🚀', 2), newEntry('poop', '🐶', 3)];
  const shared = (entry) => ({ ...entry, synced: true });
  assert.deepEqual(mergeLogs([a, c], [shared(b), shared(a)]), [shared(a), shared(b), c]);
  assert.deepEqual(mergeLogs([shared(a)], [a]), [shared(a)]);
});

test('a removed entry is hidden and not brought back by a copy that has not heard of it', () => {
  const entry = { ...newEntry('poop', '⭐', 1), synced: true };
  const [removed] = removeEntry([entry], entry.id);
  assert.deepEqual(visibleEntries([removed]), []);
  assert.equal(dailyCounts([removed], new Date(1))[0].poop, 0);
  assert.equal(removed.synced, false); // so the removal is sent
  assert.deepEqual(mergeLogs([removed], [{ ...entry, removed: false }]), [removed]);
  assert.equal(mergeLogs([entry], [{ ...entry, removed: true }])[0].removed, true);
});

test('pees and poops are counted per local day, newest day first', () => {
  const at = (day, hour) => new Date(2026, 11, day, hour).getTime();
  const entries = [
    newEntry('pee', '⭐', at(18, 23)), newEntry('poop', '⭐', at(19, 0)),
    newEntry('pee', '⭐', at(19, 8)), newEntry('pee', '⭐', at(19, 23)),
  ];
  const counts = (now) => dailyCounts(entries, now).map(({ pee, poop }) => [pee, poop]);
  assert.deepEqual(counts(new Date(2026, 11, 19, 12)), [[2, 1], [1, 0]]);
  // Today and yesterday are listed even when nothing happened.
  assert.deepEqual(counts(new Date(2026, 11, 21, 0, 5)), [[0, 0], [0, 0], [2, 1], [1, 0]]);
});

test('a dry mark is set and cleared per day, and is not a success', () => {
  const at = new Date(2026, 11, 19, 8).getTime();
  const now = new Date(2026, 11, 19, 20);
  const dry = (entries) => dailyCounts(entries, now).map((day) => [day['dry-day'], day['dry-night']]);
  const marked = toggleDry([], 'dry-night', at);
  assert.deepEqual(dry(marked), [[0, 1], [0, 0]]);
  assert.deepEqual(successes(marked), []);

  // Both parents marked the same day: it counts once, and one tap clears it.
  const twice = [...marked, ...toggleDry([], 'dry-night', at)];
  assert.deepEqual(dry(twice), [[0, 1], [0, 0]]);
  assert.deepEqual(dry(toggleDry(twice, 'dry-night', at)), [[0, 0], [0, 0]]);
});

test('the service worker caches every file of the app', () => {
  const site = new URL('../../site/', import.meta.url);
  const list = readFileSync(new URL('sw.js', site), 'utf8').match(/FILES = \[([^\]]*)\]/)[1];
  const cached = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
  const onDisk = readdirSync(site, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile() && !item.name.startsWith('.'))
    .map((item) => `${item.parentPath}/${item.name}`.replaceAll('//', '/').slice(site.pathname.length))
    .filter((file) => !['sw.js', '_headers'].includes(file) && !file.endsWith('LICENSE.txt'))
    .map((file) => (file === 'index.html' ? './' : file));
  assert.deepEqual(cached.sort(), onDisk.sort());
});
