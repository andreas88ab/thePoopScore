// The surprises. Their images are Noto Emoji vector files: Android's own emoji are
// small bitmaps and turn blurry at this size.

export const GROUPS = [
  { chance: 0.7, emoji: ['⭐', '🌈', '🐶', '🚀', '🐱', '🐰', '🐻', '🐸', '🐵', '🐷', '🐥', '🦁', '🐼', '🚗', '🚂', '🍓', '🍦', '🌻'] },
  { chance: 0.25, emoji: ['🦄', '🦋', '🐙', '🦖', '🐳', '🚒', '🚜', '🦊', '🐧', '🎂'] },
  { chance: 0.05, emoji: ['🐉', '👑', '🤖', '💎', '🛸'] },
];

export const emojiImage = (emoji) => `img/emoji/${emoji.codePointAt(0).toString(16)}.svg`;

/**
 * Draws a group by chance, then one of its emoji shown least often so far. So none
 * repeats until the rest of its group has been shown.
 */
export function pickEmoji(entries, random = Math.random) {
  let roll = random();
  const { emoji: group } = GROUPS.find(({ chance }) => (roll -= chance) < 0) ?? GROUPS[0];
  const timesShown = (emoji) => entries.filter((entry) => entry.emoji === emoji).length;
  const fewest = Math.min(...group.map(timesShown));
  const candidates = group.filter((emoji) => timesShown(emoji) === fewest);
  return candidates[Math.floor(random() * candidates.length)];
}
