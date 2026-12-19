// Shares the log through the Worker. The family code arrives once, in a link such as
// https://.../#code=abc, and then stays on the phone. The part after # is never sent
// to a server when the page loads.

const CODE_KEY = 'thepoopscore:family-code';

// Only Apple's browsers have navigator.standalone: true in an app on the Home Screen,
// false in Safari. The two do not share storage, so the app has to be handed the code.
const inSafari = () => navigator.standalone === false;
const inAppleApp = () => navigator.standalone === true;

/** The code in a family link, or the text itself if it is a bare code. */
export function codeFrom(text) {
  return text.match(/[#&?]code=([^&\s]+)/)?.[1] ?? text.trim();
}

export const saveFamilyCode = (code) => localStorage.setItem(CODE_KEY, code);

export function readFamilyCode() {
  const saved = localStorage.getItem(CODE_KEY);
  if (inSafari()) {
    // "Add to Home Screen" saves the address as it stands, code included, unless a
    // manifest names another start address.
    document.querySelector('link[rel="manifest"]')?.remove();
    if (saved && !location.hash) history.replaceState(null, '', `#code=${saved}`);
  }
  if (!location.hash.includes('code=')) return saved;

  const code = codeFrom(location.hash);
  if (!inSafari()) history.replaceState(null, '', location.pathname + location.search);
  // An Apple app starts with the same link every time. It must not undo a newer code.
  if (inAppleApp() && saved) return saved;
  saveFamilyCode(code);
  return code;
}

/** Sends entries and returns the whole shared log, or null if the code was rejected. */
export async function exchange(code, entries) {
  const response = await fetch('api/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      entries: entries.map(({ id, at, type, emoji, removed = false }) => ({ id, at, type, emoji, removed })),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Sync failed with status ${response.status}`);
  return (await response.json()).entries;
}
