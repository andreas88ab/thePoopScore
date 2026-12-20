import { HOLD_MS, createGame } from './game.js';
import { emojiImage, pickEmoji } from './emoji.js';
import { loadLog, mergeLogs, newEntry, removeEntry, saveLog, successes, toggleDry, visibleEntries } from './store.js';
import { hideParty, showParty } from './party.js';
import { playSound, retrySound, stopSound } from './sound.js';
import { renderStats } from './stats.js';
import { codeFrom, exchange, readFamilyCode, saveFamilyCode } from './sync.js';

const RECENT = 15; // done icons shown until the parent asks for all
const MEMORY_MS = 2000; // how long a done icon shows its emoji

const doneList = document.querySelector('#done');
const nexts = ['pee', 'poop'].map((type) => ({ type, next: document.getElementById(type) }));
const party = document.querySelector('#party');
const stats = document.querySelector('#stats');
const connect = document.querySelector('#connect');
const removal = document.querySelector('#remove');
const syncMark = document.querySelector('#sync');

const game = createGame();
let entries = loadLog(localStorage);
saveLog(localStorage, entries); // keeps ids that were just handed out
const fingers = new Map(); // fingers that went down on a next icon, with its type
let ticker;
let partyTimer;
let wakeLock;
let removeHold = null; // an ongoing hold on a done icon
let showAll = false;
let syncing = false;
let syncAgain = false;
let surprise; // the emoji waiting behind the active icon

function wiggle(element) {
  element.animate(
    [0, -8, 8, -5, 5, 0].map((angle) => ({ transform: `rotate(${angle}deg)` })),
    { duration: 400 },
  );
}

function doneTile({ id, at, type, emoji }) {
  const tile = document.createElement('div');
  tile.className = `tile done ${type}`;
  const addImage = (className, src, alt = '') => {
    const image = document.createElement('img');
    Object.assign(image, { className, src, alt, draggable: false });
    tile.append(image);
  };
  addImage('done-icon', `img/${type}.svg`, `Done: ${type}`);
  if (emoji) addImage('memory', emojiImage(emoji)); // missing in the oldest entries
  addImage('star', emojiImage('⭐'));
  tile.append(document.querySelector('.ring').cloneNode(true));
  tile.addEventListener('pointerdown', (event) => startRemoveHold(event, tile, { id, at, type }));
  return tile;
}

function startRemoveHold({ pointerId }, tile, entry) {
  if (removeHold || game.phase !== 'idle') return;
  tile.classList.add('holding');
  const timer = setTimeout(() => {
    cancelRemoveHold();
    if (tile.isConnected) askToRemove(entry); // the log may have been redrawn meanwhile
  }, HOLD_MS);
  removeHold = { pointerId, tile, timer };
}

function cancelRemoveHold() {
  if (!removeHold) return;
  clearTimeout(removeHold.timer);
  removeHold.tile.classList.remove('holding');
  removeHold = null;
}

// Asks first: a toddler can easily hold an icon for 3 seconds.
function askToRemove({ id, at, type }) {
  removal.querySelector('img').src = `img/${type}.svg`;
  removal.querySelector('#remove-time').textContent =
    new Date(at).toLocaleString(undefined, {
      weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  removal.querySelector('.confirm').onclick = () => {
    removal.close();
    entries = removeEntry(entries, id);
    saveLog(localStorage, entries);
    renderLog();
    sync();
  };
  removal.showModal();
}

// Quiet on purpose: a look back at the emoji, not a second celebration.
function showMemory(tile) {
  if (tile.classList.contains('remembering')) return;
  wiggle(tile);
  if (!tile.querySelector('.memory')) return;
  tile.classList.add('remembering');
  setTimeout(() => tile.classList.remove('remembering'), MEMORY_MS);
}

function showStats() {
  renderStats(stats.querySelector('tbody'), entries, (type, at) => {
    entries = toggleDry(entries, type, at);
    saveLog(localStorage, entries);
    showStats();
    sync();
  });
}

function historyButton(count) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'history';
  button.textContent = showAll ? `Show latest ${RECENT}` : `Show all ${count}`;
  button.addEventListener('click', () => {
    const place = doneList.scrollTop;
    showAll = !showAll;
    renderLog();
    if (showAll) doneList.scrollTop = place; // carry on where the button was
  });
  return button;
}

// Pee and poop mixed, newest first.
function renderLog() {
  const visible = successes(entries).reverse();
  const shown = showAll ? visible : visible.slice(0, RECENT);
  doneList.replaceChildren(...shown.map(doneTile));
  if (visible.length > RECENT) doneList.append(historyButton(visible.length));
  doneList.scrollTop = 0;
  showStats();
}

// The screen must not switch off while the icon waits for the child.
async function keepScreenOn() {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if (game.phase === 'active') wakeLock = lock;
    else lock?.release();
  } catch { /* not allowed, for example in battery saver */ }
}

function update() {
  for (const { type, next } of nexts) {
    next.classList.toggle('holding', game.phase === 'holding' && game.type === type);
    next.classList.toggle('active', game.phase === 'active' && game.type === type);
  }
  clearInterval(ticker);
  if (game.phase === 'holding' || game.phase === 'active') ticker = setInterval(tick, 50);
  if (game.phase !== 'active') {
    wakeLock?.release();
    wakeLock = undefined;
  }
}

function tick() {
  if (!game.tick()) return;
  update();
  if (game.phase === 'active') {
    surprise = pickEmoji(entries);
    new Image().src = emojiImage(surprise); // loaded before the child taps
    playSound('ding');
    keepScreenOn();
  }
}

const SYNC_MARKS = {
  shared: ['✓', 'Shared'],
  waiting: ['…', 'Not shared yet, will try again'],
  noCode: ['!', 'Not shared: connect this phone'],
};

function showSync(state) {
  [syncMark.textContent, syncMark.ariaLabel] = SYNC_MARKS[state];
  syncMark.disabled = state !== 'noCode';
}

async function sync() {
  const code = readFamilyCode();
  if (!code) {
    showSync('noCode');
    return;
  }
  if (syncing) {
    syncAgain = true;
    return;
  }
  syncing = true;
  try {
    const shared = await exchange(code, entries.filter((entry) => !entry.synced));
    if (shared) {
      const visibleIds = () => visibleEntries(entries).map((entry) => entry.id).join();
      const before = visibleIds();
      entries = mergeLogs(entries, shared.map((entry) => ({ ...entry, synced: true })));
      saveLog(localStorage, entries);
      // During a celebration the log is drawn when it ends.
      if (visibleIds() !== before && game.phase !== 'celebrating') renderLog();
    }
    showSync(shared ? 'shared' : 'noCode');
  } catch (error) {
    console.warn('Not shared yet', error);
    showSync('waiting');
  } finally {
    syncing = false;
  }
  if (syncAgain) {
    syncAgain = false;
    sync();
  }
}

function celebrate() {
  // Saved before the party, so closing the app halfway loses nothing.
  entries.push(newEntry(game.type, surprise));
  saveLog(localStorage, entries);
  sync();
  navigator.storage?.persist?.();
  update();
  const duration = showParty(party, game.type, surprise);
  playSound(game.type);
  navigator.vibrate?.(game.type === 'poop' ? [80, 60, 160] : 80);
  partyTimer = setTimeout(endParty, duration);
}

function endParty() {
  clearTimeout(partyTimer);
  hideParty(party);
  game.reset();
  update();
  renderLog();
}

const isTouched = (type) => [...fingers.values()].includes(type);

for (const { type, next } of nexts) {
  next.addEventListener('pointerdown', (event) => {
    // Reacts on touch down: toddlers press and slide rather than tap. The parent's
    // fingers must have left the icon first.
    if (!isTouched(type) && game.tap(type)) {
      celebrate();
      return;
    }
    fingers.set(event.pointerId, type);
    if (game.startHold(type)) update();
  });
}

function liftFinger(event) {
  if (event.pointerId === removeHold?.pointerId) cancelRemoveHold();
  if (event.type === 'pointerup') retrySound();
  const type = fingers.get(event.pointerId);
  fingers.delete(event.pointerId);
  if (!type || isTouched(type)) return;
  if (game.type === type && game.endHold()) update();
  if (game.phase === 'idle') wiggle(document.getElementById(type));
}
window.addEventListener('pointerup', liftFinger);
window.addEventListener('touchend', retrySound); // iPhones may not allow sound on pointerup
window.addEventListener('pointercancel', liftFinger);

doneList.addEventListener('click', (event) => {
  const tile = event.target.closest('.done');
  if (tile) showMemory(tile);
});

document.querySelector('#open-stats').addEventListener('click', () => {
  showStats(); // it may be a new day
  stats.showModal();
});
syncMark.addEventListener('click', () => connect.showModal());

connect.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = connect.querySelector('input');
  saveFamilyCode(codeFrom(input.value));
  input.value = '';
  connect.close();
  sync();
});

for (const sheet of [stats, connect, removal]) {
  sheet.querySelector('.close, .keep').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', (event) => {
    // A click on the sheet itself may be its padding; outside its box is the backdrop.
    const box = sheet.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom;
    if (event.target === sheet && !inside) sheet.close();
  });
}

// A long press must not open the browser's menu.
window.addEventListener('contextmenu', (event) => {
  if (!event.target.closest('input')) event.preventDefault(); // pasting needs it
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    fingers.clear();
    cancelRemoveHold();
    showAll = false;
    removal.close();
    stopSound();
    endParty();
  } else {
    // Another tab may have added entries.
    entries = mergeLogs(entries, loadLog(localStorage));
    renderLog();
    sync();
  }
});

window.addEventListener('online', sync);
window.addEventListener('hashchange', sync); // the family link was opened while the app was open

renderLog();
sync();

// Off during local development, where cached files would hide changes. Add ?sw to test it.
if (location.protocol === 'https:' || location.search === '?sw') {
  navigator.serviceWorker?.register('sw.js').catch((error) => console.error('No offline support', error));
}
