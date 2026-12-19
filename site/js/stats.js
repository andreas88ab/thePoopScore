// The parent's overview: totals, then one line per day with the newest first.

import { dailyCounts } from './store.js';

const formatDay = (at) =>
  new Date(at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function line(label, { pee, poop }) {
  const row = document.createElement('tr');
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.append(heading);
  for (const count of [pee, poop]) row.insertCell().textContent = count;
  return row;
}

export function renderStats(body, entries) {
  const days = dailyCounts(entries);
  const total = { pee: 0, poop: 0 };
  for (const { pee, poop } of days) {
    total.pee += pee;
    total.poop += poop;
  }
  const totalLine = line('Total', total);
  totalLine.className = 'total';
  body.replaceChildren(totalLine, ...days.map((day) => line(formatDay(day.at), day)));
}
