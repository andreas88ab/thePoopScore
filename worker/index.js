// The shared log. A phone sends the entries the server lacks and gets the whole log
// back. Everything else is served as static files from site/.

const TYPES = ['poop', 'pee', 'dry-day', 'dry-night'];

const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const digest = (text) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

async function hasFamilyCode(request, env) {
  if (!env.FAMILY_CODE) return false; // not configured: closed, not open
  const sent = request.headers.get('Authorization') ?? '';
  return crypto.subtle.timingSafeEqual(await digest(sent), await digest(`Bearer ${env.FAMILY_CODE}`));
}

const isValid = (entry) =>
  /^[0-9a-f]{32}$/.test(entry?.id)
  && Number.isSafeInteger(entry.at) && entry.at > 0
  && TYPES.includes(entry.type)
  && (entry.removed === undefined || typeof entry.removed === 'boolean')
  && (entry.emoji == null || (typeof entry.emoji === 'string' && entry.emoji.length > 0 && entry.emoji.length <= 16));

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/sync') return reply({ error: 'Not found' }, 404);
    if (request.method !== 'POST') return reply({ error: 'Use POST' }, 405);
    if (!(await hasFamilyCode(request, env))) return reply({ error: 'Wrong family code' }, 401);

    const body = await request.json().catch(() => null);
    const entries = body?.entries;
    if (!Array.isArray(entries) || !entries.every(isValid)) return reply({ error: 'Invalid entries' }, 400);

    if (entries.length > 0) {
      // Ids make it safe to send the same entry twice. A removal is never undone by a phone.
      await env.DB.prepare(`
        INSERT INTO entries (id, at, type, emoji, removed)
        SELECT value ->> 'id', value ->> 'at', value ->> 'type', value ->> 'emoji',
          coalesce(value ->> 'removed', 0)
        FROM json_each(?1)
        WHERE true
        ON CONFLICT (id) DO UPDATE SET removed = 1 WHERE excluded.removed = 1
      `).bind(JSON.stringify(entries)).run();
    }
    const { results } = await env.DB.prepare('SELECT id, at, type, emoji, removed FROM entries ORDER BY at').all();
    return reply({ entries: results.map((entry) => ({ ...entry, removed: entry.removed === 1 })) });
  },
};
