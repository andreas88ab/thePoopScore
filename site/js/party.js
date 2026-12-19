import { emojiImage } from './emoji.js';

// Poop is the harder step, so it gets the bigger party.
const PARTIES = {
  poop: { ms: 4500, balloons: 12, confetti: 90 },
  pee: { ms: 3000, balloons: 5, confetti: 30 },
};

const COLOURS = ['#ff5d5d', '#ffb52e', '#34b87c', '#3d9bff', '#b66bff', '#ff7ac3'];

const random = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function add(party, className) {
  const element = document.createElement('div');
  element.className = className;
  party.append(element);
  return element;
}

function addBalloon(party, index, count, pace) {
  const balloon = add(party, 'balloon');
  balloon.style.left = `${(index / count) * 90 + random(-4, 4)}%`;
  balloon.style.background = COLOURS[index % COLOURS.length];
  balloon.animate(
    [
      { transform: 'translate(0, 0) rotate(-5deg)' },
      { transform: `translate(${random(-30, 30)}px, -75vh) rotate(5deg)`, offset: 0.5 },
      { transform: 'translate(0, -150vh) rotate(-5deg)' },
    ],
    { duration: random(2600, 3600) * pace, delay: random(0, 900) * pace, fill: 'both' },
  );
}

function addConfetti(party, index, pace) {
  const piece = add(party, 'confetti');
  const fromLeft = index % 2 === 0;
  const fromTop = index % 4 < 2;
  piece.style[fromLeft ? 'left' : 'right'] = '-14px';
  piece.style[fromTop ? 'top' : 'bottom'] = '-20px';
  piece.style.background = pick(COLOURS);
  const x = random(10, 85) * (fromLeft ? 1 : -1);
  const y = random(5, 55) * (fromTop ? 1 : -1);
  const turn = random(-720, 720);
  piece.animate(
    [
      { transform: 'translate(0, 0)', opacity: 1, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
      { transform: `translate(${x}vw, ${y}vh) rotate(${turn}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(${x}vw, ${y + 35}vh) rotate(${turn * 2}deg)`, opacity: 0 },
    ],
    { duration: random(2400, 3600) * pace, delay: random(0, 700) * pace, fill: 'both' },
  );
}

/** Returns how long the party lasts, in milliseconds. */
export function showParty(party, type, emoji) {
  const { ms, balloons, confetti } = PARTIES[type];
  const pace = ms / PARTIES.poop.ms;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm) {
    for (let i = 0; i < balloons; i++) addBalloon(party, i, balloons, pace);
    for (let i = 0; i < confetti; i++) addConfetti(party, i, pace);
  }
  const surprise = add(party, 'surprise');
  const image = document.createElement('img');
  image.src = emojiImage(emoji);
  image.alt = '';
  surprise.append(image);
  surprise.animate(
    calm
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.7 }, { transform: 'scale(1)' }],
    { duration: 600, easing: 'ease-out', fill: 'both' },
  );
  party.hidden = false;
  return ms;
}

export function hideParty(party) {
  party.hidden = true;
  party.replaceChildren();
}
