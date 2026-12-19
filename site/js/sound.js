// Short synthesised sounds, so there are no audio files to load.
// Browsers keep audio locked until a touch has ended. A sound requested before
// that is played at the first unlock.

let context;
let waiting = null;

function play(notes) {
  const start = context.currentTime + 0.02;
  for (const [frequency, delay, length] of notes) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, start + delay);
    volume.gain.linearRampToValueAtTime(0.25, start + delay + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, start + delay + length);
    tone.connect(volume).connect(context.destination);
    tone.start(start + delay);
    tone.stop(start + delay + length);
  }
}

function request(notes) {
  if (context?.state === 'running') play(notes);
  else waiting = notes;
}

/** Call when a touch ends. */
export async function unlockSound() {
  try {
    // On iPhone, play in silent mode too, as Android does.
    if (!context && navigator.audioSession) navigator.audioSession.type = 'playback';
    context ??= new AudioContext();
    if (context.state !== 'running') await context.resume();
    if (waiting) play(waiting);
    waiting = null;
  } catch (error) {
    console.error('No sound', error);
  }
}

export const forgetWaitingSound = () => { waiting = null; };

export const ding = () => request([[880, 0, 0.35], [1318.5, 0.1, 0.6]]);

const FANFARES = {
  pee: [[523.25, 0, 0.25], [659.25, 0.14, 0.25], [783.99, 0.28, 0.7]],
  poop: [
    [523.25, 0, 0.25], [659.25, 0.14, 0.25], [783.99, 0.28, 0.25], [1046.5, 0.42, 0.7],
    [783.99, 0.8, 0.25], [1046.5, 0.95, 0.9], [1318.5, 0.95, 0.9],
  ],
};

export const fanfare = (type) => request(FANFARES[type]);
