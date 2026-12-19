import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { KEY, dailyCounts, entriesOn, loadLog, mergeLogs, newEntry, removeEntry, saveLog } from '../../site/js/store.js';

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
  assert.deepEqual(entriesOn([removed], new Date(1)), []);
  assert.deepEqual(dailyCounts([removed]), []);
  assert.equal(removed.synced, false); // so the removal is sent
  assert.deepEqual(mergeLogs([removed], [{ ...entry, removed: false }]), [removed]);
  assert.equal(mergeLogs([entry], [{ ...entry, removed: true }])[0].removed, true);
});

test('only entries from the same local day are shown', () => {
  const at = (...date) => newEntry('poop', '⭐', new Date(...date).getTime());
  const today = [at(2026, 11, 19, 0, 0), at(2026, 11, 19, 23, 59)];
  const entries = [at(2026, 11, 18, 23, 59), ...today, at(2026, 11, 20, 0, 0)];
  assert.deepEqual(entriesOn(entries, new Date(2026, 11, 19, 12)), today);
});

test('pees and poops are counted per local day, newest day first', () => {
  const at = (day, hour) => new Date(2026, 11, day, hour).getTime();
  const entries = [
    newEntry('pee', '⭐', at(18, 23)), newEntry('poop', '⭐', at(19, 0)),
    newEntry('pee', '⭐', at(19, 8)), newEntry('pee', '⭐', at(19, 23)),
  ];
  assert.deepEqual(dailyCounts(entries).map(({ pee, poop }) => [pee, poop]), [[2, 1], [1, 0]]);
  assert.deepEqual(dailyCounts([]), []);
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
