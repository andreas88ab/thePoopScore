// The reward rules, free of DOM and timers so they can be tested directly.
// The phase lives in memory only, so the app can never reopen with an icon active.

export const HOLD_MS = 3000;
export const ACTIVE_MS = 3 * 60 * 1000;

export function createGame(now = Date.now) {
  let phase = 'idle'; // idle -> holding -> active -> celebrating -> idle
  let since = 0;
  let type = null; // 'pee' or 'poop': one at a time, so never two celebrations at once

  function go(next) {
    phase = next;
    since = now();
    return true;
  }

  return {
    get phase() { return phase; },

    get type() { return type; },

    startHold(wanted) {
      if (phase !== 'idle') return false;
      type = wanted;
      return go('holding');
    },

    /** Fingers lifted: cancels an unfinished hold. */
    endHold: () => phase === 'holding' && go('idle'),

    /** Call regularly. Returns true when the phase changed. */
    tick() {
      const elapsed = now() - since;
      if (phase === 'holding' && elapsed >= HOLD_MS) return go('active');
      if (phase === 'active' && elapsed >= ACTIVE_MS) return go('idle');
      return false;
    },

    /** Returns true only if this tap earned a celebration. */
    tap(tapped) {
      this.tick(); // a late timer must not let an expired icon through
      return phase === 'active' && tapped === type && go('celebrating');
    },

    /** Celebration over, or the app was put away. */
    reset: () => go('idle'),
  };
}
