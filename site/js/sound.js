// Short sounds, calculated here as WAV audio and played by an ordinary audio element.
// Not Web Audio: on iPhone that can stay locked or be muted by silent mode.

const RATE = 44100;
const ATTACK = 0.015; // seconds
const PEAK = 0.25;

// Notes as [frequency, start, length], in hertz and seconds.
const SOUNDS = {
  ding: [[880, 0, 0.35], [1318.5, 0.1, 0.6]],
  pee: [[523.25, 0, 0.25], [659.25, 0.14, 0.25], [783.99, 0.28, 0.7]],
  poop: [
    [523.25, 0, 0.25], [659.25, 0.14, 0.25], [783.99, 0.28, 0.25], [1046.5, 0.42, 0.7],
    [783.99, 0.8, 0.25], [1046.5, 0.95, 0.9], [1318.5, 0.95, 0.9],
  ],
};

function volumeAt(time, length) {
  if (time < ATTACK) return (PEAK * time) / ATTACK;
  return PEAK * (0.001 / PEAK) ** ((time - ATTACK) / (length - ATTACK)); // fades out
}

function toWav(notes) {
  const count = Math.ceil(RATE * Math.max(...notes.map(([, start, length]) => start + length)));
  const samples = new Float32Array(count);
  for (const [frequency, start, length] of notes) {
    const first = Math.round(start * RATE);
    for (let i = 0; i < length * RATE && first + i < count; i++) {
      const time = i / RATE;
      const triangle = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * frequency * time));
      samples[first + i] += triangle * volumeAt(time, length);
    }
  }

  const view = new DataView(new ArrayBuffer(44 + count * 2));
  const text = (offset, value) => [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + count * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // uncompressed
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, count * 2, true);
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true));
  return new Blob([view], { type: 'audio/wav' });
}

const addresses = Object.fromEntries(
  Object.entries(SOUNDS).map(([name, notes]) => [name, URL.createObjectURL(toWav(notes))]),
);

// One element for everything: once a touch has started it, it may play at any time.
const player = new Audio();
let waiting = false;

async function start() {
  const sound = player.src;
  try {
    await player.play();
    if (player.src === sound) waiting = false; // not if a newer sound is waiting
  } catch (error) {
    // Not allowed before a touch has ended: retrySound tries again. An aborted sound
    // was replaced by a newer one.
    if (!['NotAllowedError', 'AbortError'].includes(error.name)) console.error('No sound', error);
  }
}

export function playSound(name) {
  player.src = addresses[name];
  waiting = true;
  start();
}

/** Call when a touch ends. Plays a sound that was not allowed earlier. */
export function retrySound() {
  if (waiting) start();
}

export function stopSound() {
  waiting = false;
  player.pause();
}
