import { expect, test } from '@playwright/test';

// Real touch input, held for as long as the test needs.
const touchNext = (page, type = 'poop') => touchOn(page, page.locator(`#${type}`));

async function touchOn(page, locator) {
  const session = await page.context().newCDPSession(page);
  const box = await locator.boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    down: () => send('touchStart', [point]),
    up: () => send('touchEnd', []),
  };
}

test('hold, tap, celebrate once, and keep the new icon', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  await page.addInitScript(() => {
    window.played = [];
    const play = HTMLMediaElement.prototype.play;
    const listening = new WeakSet();
    HTMLMediaElement.prototype.play = function () {
      if (!listening.has(this)) {
        this.addEventListener('playing', () => window.played.push(this.duration.toFixed(2)));
        listening.add(this);
      }
      return play.call(this);
    };
  });
  await page.goto('/');
  const next = page.locator('#poop');
  const party = page.locator('#party');
  const done = page.locator('.done');
  const played = () => page.evaluate(() => window.played);
  const touch = await touchNext(page);

  await touch.down();
  await expect(next).toHaveClass(/active/);
  await touch.up();
  await expect.poll(played).toEqual(['0.70']);
  await expect(party).toBeHidden();

  await touch.down();
  await touch.up();
  await expect(party).toBeVisible();
  const emoji = await page.locator('.surprise img').getAttribute('src');
  await expect(party).toBeHidden({ timeout: 6000 });
  await expect(done).toHaveCount(1);
  await expect(next).not.toHaveClass(/active/);
  await expect.poll(played).toEqual(['0.70', '1.85']); // ding, then the poop tune, once each

  await next.tap();
  await done.tap();
  await expect(party).toBeHidden();

  await page.reload();
  await expect(done).toHaveCount(1);

  const memory = done.locator('.memory');
  await expect(memory).toBeHidden();
  await done.tap();
  await expect(memory).toBeVisible();
  await expect(memory).toHaveAttribute('src', emoji);
  await expect(memory).toBeHidden();
  await expect(party).toBeHidden();
  expect(errors).toEqual([]);
});

test('an early release never activates', async ({ page }) => {
  await page.goto('/');
  const next = page.locator('#poop');
  const touch = await touchNext(page);

  await touch.down();
  await expect(next).toHaveClass(/holding/);
  await page.waitForTimeout(2000);
  await touch.up();
  await expect(next).not.toHaveClass(/holding/);
  await page.waitForTimeout(1500);
  await expect(next).not.toHaveClass(/active/);

  await expect(page.locator('.done')).toHaveCount(0);
});

test('done icons are mixed, newest first', async ({ page }) => {
  await page.addInitScript(() => {
    const entries = ['pee', 'pee', 'poop'].map((type, i) => ({ at: Date.now() + i, type, emoji: '🐶' }));
    localStorage.setItem('thepoopscore:log', JSON.stringify({ version: 1, entries }));
  });
  await page.goto('/');
  await expect(page.locator('.done')).toHaveClass([/poop/, /pee/, /pee/]);
});

test('two phones share one log, also after being offline', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  const second = await (await browser.newContext()).newPage();
  await first.addInitScript(() => {
    // An entry from before sharing existed.
    const log = JSON.stringify({ version: 1, entries: [{ at: Date.now(), type: 'poop', emoji: '🐶' }] });
    if (!localStorage.getItem('thepoopscore:log')) localStorage.setItem('thepoopscore:log', log);
  });

  await first.goto('/#code=test-code');
  await expect(first.locator('#sync')).toHaveText('✓');
  expect(first.url()).not.toContain('code');
  await second.goto('/#code=test-code');
  await expect(second.locator('.done')).toHaveCount(1);

  await second.context().setOffline(true);
  const touch = await touchNext(second);
  await touch.down();
  await expect(second.locator('#poop')).toHaveClass(/active/);
  await touch.up();
  await touch.down();
  await touch.up();
  await expect(second.locator('#sync')).toHaveText('…');
  await second.context().setOffline(false);
  await expect(second.locator('#sync')).toHaveText('✓');

  await first.reload();
  await expect(first.locator('.done')).toHaveCount(2);
  await first.reload();
  await expect(first.locator('#sync')).toHaveText('✓');
  await expect(first.locator('.done')).toHaveCount(2);

  // Removed on one phone while offline, gone on both.
  await second.reload();
  await expect(second.locator('#sync')).toHaveText('✓');
  await second.context().setOffline(true);
  const wrong = await touchOn(second, second.locator('.done').first());
  await wrong.down();
  await second.getByRole('button', { name: 'Remove' }).waitFor();
  await wrong.up();
  await second.getByRole('button', { name: 'Remove' }).tap();
  await expect(second.locator('.done')).toHaveCount(1);
  await second.context().setOffline(false);
  await expect(second.locator('#sync')).toHaveText('✓');
  await expect(second.locator('.done')).toHaveCount(1);
  await first.reload();
  await expect(first.locator('.done')).toHaveCount(1);
});

test('the shared log is closed without the right family code', async ({ page, request }) => {
  const post = (code, data = { entries: [] }) =>
    request.post('/api/sync', { data, headers: code ? { Authorization: `Bearer ${code}` } : {} });
  expect((await post()).status()).toBe(401);
  expect((await post('wrong')).status()).toBe(401);
  expect((await post('test-code', { entries: [{ id: 'x' }] })).status()).toBe(400);

  await page.goto('/#code=wrong');
  await expect(page.locator('#sync')).toHaveText('!');
});

test('pee has its own icon and leaves the poop icon alone', async ({ page }) => {
  await page.goto('/');
  const touch = await touchNext(page, 'pee');
  await touch.down();
  await expect(page.locator('#pee')).toHaveClass(/active/);
  await expect(page.locator('#poop')).not.toHaveClass(/active/);
  await touch.up();

  await page.locator('#poop').tap();
  await expect(page.locator('#party')).toBeHidden();

  await touch.down();
  await touch.up();
  await expect(page.locator('#party')).toBeVisible();
  await expect(page.locator('.done.pee')).toHaveCount(1);
  await expect(page.locator('.done.poop')).toHaveCount(0);
});

test('statistics show the totals and each day', async ({ page }) => {
  await page.addInitScript(() => {
    const day = 24 * 60 * 60 * 1000;
    const entries = [['pee', 1], ['poop', 1], ['pee', 0], ['pee', 0]]
      .map(([type, daysAgo]) => ({ at: Date.now() - daysAgo * day, type, emoji: '🐶' }));
    localStorage.setItem('thepoopscore:log', JSON.stringify({ version: 1, entries }));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Statistics' }).tap();
  const numbers = page.locator('#stats tbody tr');
  await expect(numbers).toHaveText([/^Total3100$/, /20$/, /11$/]);
  await page.getByRole('button', { name: 'Close' }).tap();
  await expect(page.locator('#stats')).toBeHidden();
});

test('an iPhone app on the Home Screen gets the family code from Safari', async ({ browser }) => {
  const open = async (standalone, url) => {
    const page = await (await browser.newContext()).newPage();
    await page.addInitScript((value) => {
      Object.defineProperty(navigator, 'standalone', { value });
    }, standalone);
    await page.goto(url);
    return page;
  };

  const safari = await open(false, '/#code=test-code');
  await expect(safari.locator('#sync')).toHaveText('✓');
  await expect(safari.locator('link[rel="manifest"]')).toHaveCount(0);
  expect(safari.url()).toContain('#code=test-code');

  // The app has its own empty storage and starts with the address Safari showed.
  const app = await open(true, safari.url());
  await expect(app.locator('#sync')).toHaveText('✓');

  // A newer code is not undone by the old start address.
  await app.evaluate(() => localStorage.setItem('thepoopscore:family-code', 'newer'));
  await app.goto('about:blank');
  await app.goto(safari.url());
  await expect(app.locator('#sync')).toHaveText('!');
  expect(await app.evaluate(() => localStorage.getItem('thepoopscore:family-code'))).toBe('newer');
});

test('a phone can be connected by pasting the family link', async ({ page }) => {
  await page.goto('/');
  await page.locator('#sync').tap();
  await page.getByLabel(/Paste the family link/).fill('https://example.com/#code=test-code');
  await page.getByRole('button', { name: 'Connect', exact: true }).tap();
  await expect(page.locator('#sync')).toHaveText('✓');
  await expect(page.locator('#connect')).toBeHidden();
});

test('a done icon is removed only after a full hold and a confirmation', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const entries = ['pee', 'poop'].map((type, i) => ({ at: Date.now() + i, type, emoji: '🐶' }));
    localStorage.setItem('thepoopscore:log', JSON.stringify({ version: 1, entries }));
  });
  await page.reload();
  const poop = page.locator('.done.poop');
  const question = page.locator('#remove');
  const touch = await touchOn(page, poop);

  await touch.down();
  await expect(poop).toHaveClass(/holding/);
  await page.waitForTimeout(2000);
  await touch.up();
  await expect(poop).not.toHaveClass(/holding/);
  await page.waitForTimeout(1500);
  await expect(question).toBeHidden();

  await touch.down();
  await expect(question).toBeVisible();
  await touch.up();
  await expect(question).toBeVisible();
  await page.getByRole('button', { name: 'Keep' }).tap();
  await expect(page.locator('.done')).toHaveCount(2);

  await touch.down();
  await expect(question).toBeVisible();
  await touch.up();
  await page.getByRole('button', { name: 'Remove' }).tap();
  await expect(page.locator('.done')).toHaveClass([/pee/]);
  await page.reload();
  await expect(page.locator('.done')).toHaveClass([/pee/]);
  await page.getByRole('button', { name: 'Statistics' }).tap();
  await expect(page.locator('#stats .total')).toHaveText('Total1000');
});

test('the latest 15 stay visible across days, and a button shows the rest', async ({ page }) => {
  await page.addInitScript(() => {
    const hour = 60 * 60 * 1000;
    const emoji = (i) => (i === 14 ? '🚀' : '🐶');
    // One every 6 hours, so they span several days. Number 0 is the newest.
    const entries = Array.from({ length: 20 }, (_, i) => ({ at: Date.now() - i * 6 * hour, type: 'pee', emoji: emoji(i) }));
    localStorage.setItem('thepoopscore:log', JSON.stringify({ version: 1, entries: entries.reverse() }));
  });
  await page.goto('/');
  const done = page.locator('.done');
  await expect(done).toHaveCount(15);

  // An icon from an earlier day still shows its emoji.
  await done.last().tap();
  await expect(done.last().locator('.memory')).toBeVisible();
  await expect(done.last().locator('.memory')).toHaveAttribute('src', 'img/emoji/1f680.svg');

  await page.getByRole('button', { name: 'Show all 20' }).tap();
  await expect(done).toHaveCount(20);
  await page.getByRole('button', { name: 'Show latest 15' }).tap();
  await expect(done).toHaveCount(15);
});

test('dry days and nights are marked in the statistics and shared', async ({ browser }) => {
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto('/#code=test-code');
    await expect(page.locator('#sync')).toHaveText('✓');
    await page.getByRole('button', { name: 'Statistics' }).tap();
    return page;
  };
  const marks = (page, name) => page.getByRole('button', { name }); // today, then yesterday

  const first = await open();
  await marks(first, /^Dry day/).nth(1).tap();
  await marks(first, /^Dry night/).first().tap();
  await expect(marks(first, /^Dry day/).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(first.locator('#stats .total')).toHaveText(/11$/);
  await expect(first.locator('#sync')).toHaveText('✓');
  await first.waitForFunction(() =>
    JSON.parse(localStorage.getItem('thepoopscore:log')).entries.every((entry) => entry.synced));

  const second = await open();
  await expect(marks(second, /^Dry day/).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(marks(second, /^Dry night/).first()).toHaveAttribute('aria-pressed', 'true');
  await marks(second, /^Dry night/).first().tap();
  await expect(second.locator('#stats .total')).toHaveText(/10$/);
});
