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

/** Marks an entry as removed. The mark is shared like a new entry, so it must sync again. */
export const removeEntry = (entries, id) =>
  entries.map((entry) => (entry.id === id ? { ...entry, removed: true, synced: false } : entry));

/** Combines two copies of the log, oldest first. Nothing is ever dropped. */
export function mergeLogs(ours, theirs) {
  const merged = new Map(ours.map((entry) => [entry.id, entry]));
  for (const entry of theirs) {
    const known = merged.get(entry.id);
    if (known?.removed && !known.synced && !entry.removed) continue; // they have not heard of it yet
    merged.set(entry.id, { ...known, ...entry });
  }
  return [...merged.values()].sort((a, b) => a.at - b.at);
}

/** Everything that has not been removed. */
export const visibleEntries = (entries) => entries.filter(({ removed }) => !removed);

/** The pees and poops: what the child is rewarded for and sees on the start screen. */
export const successes = (entries) =>
  visibleEntries(entries).filter(({ type }) => type === 'pee' || type === 'poop');

// Marks are placed at noon, so they stay on their day whatever the clock does.
const noon = (date, daysBack = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysBack, 12).getTime();

/**
 * One row per local day, newest first. Today and yesterday are always there, so they
 * can be marked as dry. A dry mark counts once per day, also if both parents set it.
 */
export function dailyCounts(entries, now = new Date()) {
  const days = new Map();
  const dayOf = (at) => {
    const key = new Date(at).toDateString();
    if (!days.has(key)) days.set(key, { at: noon(new Date(at)), 'pee': 0, 'poop': 0, 'dry-day': 0, 'dry-night': 0 });
    return days.get(key);
  };
  dayOf(noon(now));
  dayOf(noon(now, 1));
  for (const { at, type } of visibleEntries(entries)) {
    const day = dayOf(at);
    if (type.startsWith('dry-')) day[type] = 1;
    else day[type] += 1;
  }
  return [...days.values()].sort((a, b) => b.at - a.at);
}

/** Sets or clears the 'dry-day' or 'dry-night' mark on the day of `at`. */
export function toggleDry(entries, type, at) {
  const day = new Date(at).toDateString();
  const marks = visibleEntries(entries).filter((entry) =>
    entry.type === type && new Date(entry.at).toDateString() === day);
  if (marks.length === 0) return [...entries, newEntry(type, null, noon(new Date(at)))];
  return marks.reduce((rest, { id }) => removeEntry(rest, id), entries);
}
