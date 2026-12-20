// The parent's overview: totals, then one line per day with the newest first.

import { dailyCounts } from './store.js';

const COUNTS = ['pee', 'poop'];
const MARKS = { 'dry-day': 'Dry day', 'dry-night': 'Dry night' }; // the night that ended that morning

const formatDay = (at) =>
  new Date(at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function line(label) {
  const row = document.createElement('tr');
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.append(heading);
  return row;
}

function totalLine(days) {
  const row = line('Total');
  row.className = 'total';
  for (const type of [...COUNTS, ...Object.keys(MARKS)]) {
    row.insertCell().textContent = days.reduce((sum, day) => sum + day[type], 0);
  }
  return row;
}

function dayLine(day, onToggle) {
  const label = formatDay(day.at);
  const row = line(label);
  for (const type of COUNTS) row.insertCell().textContent = day[type];
  for (const [type, name] of Object.entries(MARKS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'check';
    button.ariaPressed = String(day[type] === 1);
    button.ariaLabel = `${name}, ${label}`;
    button.textContent = day[type] ? '✓' : '';
    button.addEventListener('click', () => onToggle(type, day.at));
    row.insertCell().append(button);
  }
  return row;
}

export function renderStats(body, entries, onToggle) {
  const days = dailyCounts(entries);
  body.replaceChildren(totalLine(days), ...days.map((day) => dayLine(day, onToggle)));
}
