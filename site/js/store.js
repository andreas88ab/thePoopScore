// Each phone keeps its own copy of the log in localStorage, so the app works offline.

export const KEY = 'thepoopscore:log';

export function loadLog(storage) {
  let raw = null;
  try {
    raw = storage.getItem(KEY);
    if (raw === null) return [];
    const { version, entries } = JSON.parse(raw);
    if (version !== 1 || !Array.isArray(entries)) throw new Error('Unknown log format');
    return entries.map((entry) => ({ ...entry, id: entry.id ?? newId() })); // the oldest have no id
  } catch (error) {
    console.error('Could not read the log', error);
    // Keep the unreadable data instead of overwriting it with the next save.
    try {
      if (raw !== null) storage.setItem(`${KEY}:unreadable`, raw);
    } catch { /* storage is unavailable */ }
    return [];
  }
}

export function saveLog(storage, entries) {
  try {
    storage.setItem(KEY, JSON.stringify({ version: 1, entries }));
    return true;
  } catch (error) {
    console.error('Could not save the log', error);
    return false;
  }
}

// Not crypto.randomUUID: that is missing when testing on a phone over plain http.
const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** `emoji` is the one shown in the celebration. */
export const newEntry = (type, emoji, at = Date.now()) =>
  ({ id: newId(), at, type, emoji });

/** Combines two copies of the log, oldest first. Nothing is ever dropped. */
export function mergeLogs(ours, theirs) {
  const merged = new Map(ours.map((entry) => [entry.id, entry]));
  for (const entry of theirs) merged.set(entry.id, { ...merged.get(entry.id), ...entry });
  return [...merged.values()].sort((a, b) => a.at - b.at);
}

/** Entries from the same local calendar day as `day`. */
export function entriesOn(entries, day = new Date()) {
  return entries.filter(({ at }) => new Date(at).toDateString() === day.toDateString());
}

/** Pees and poops per local day, newest day first. Days without any are left out. */
export function dailyCounts(entries) {
  const days = new Map();
  for (const { at, type } of entries) {
    const key = new Date(at).toDateString();
    const day = days.get(key) ?? { at, pee: 0, poop: 0 };
    day[type] += 1;
    days.set(key, day);
  }
  return [...days.values()].sort((a, b) => b.at - a.at);
}
