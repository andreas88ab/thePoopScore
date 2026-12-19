// Shares the log through the Worker. The family code arrives once, in a link such as
// https://.../#code=abc, and then stays on the phone. The part after # is never sent
// to a server when the page loads.

const CODE_KEY = 'thepoopscore:family-code';

export function readFamilyCode() {
  const code = new URLSearchParams(location.hash.slice(1)).get('code');
  if (code) {
    localStorage.setItem(CODE_KEY, code);
    history.replaceState(null, '', location.pathname + location.search);
  }
  return localStorage.getItem(CODE_KEY);
}

/** Sends entries and returns the whole shared log, or null if the code was rejected. */
export async function exchange(code, entries) {
  const response = await fetch('api/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ entries: entries.map(({ id, at, type, emoji }) => ({ id, at, type, emoji })) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Sync failed with status ${response.status}`);
  return (await response.json()).entries;
}
