import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIVE_MS, HOLD_MS, createGame } from '../../site/js/game.js';

function setup() {
  let time = 1000;
  const game = createGame(() => time);
  const wait = (ms) => { time += ms; return game.tick(); };
  const activate = () => { game.startHold('poop'); wait(HOLD_MS); };
  return { game, wait, activate, skip: (ms) => { time += ms; } };
}

test('a full hold activates, and one activation gives one celebration', () => {
  const { game, activate } = setup();
  activate();
  assert.equal(game.phase, 'active');
  assert.equal(game.tap('poop'), true);
  assert.equal(game.tap('poop'), false);
  game.reset();
  assert.equal(game.tap('poop'), false);
});

test('a tap without activation gives nothing', () => {
  assert.equal(setup().game.tap('poop'), false);
});

test('releasing early cancels, and short holds do not add up', () => {
  const { game, wait } = setup();
  for (let i = 0; i < 3; i++) {
    game.startHold('poop');
    wait(HOLD_MS - 1);
    game.endHold();
    assert.equal(game.phase, 'idle');
  }
});

test('lifting the fingers after a full hold keeps the icon active', () => {
  const { game, activate } = setup();
  activate();
  game.endHold();
  assert.equal(game.phase, 'active');
});

test('the active icon expires after 3 minutes', () => {
  const { game, wait, activate } = setup();
  activate();
  wait(ACTIVE_MS - 1);
  assert.equal(game.phase, 'active');
  wait(1);
  assert.equal(game.phase, 'idle');
});

test('an expired icon gives nothing even if the timer is late', () => {
  const { game, activate, skip } = setup();
  activate();
  skip(ACTIVE_MS);
  assert.equal(game.tap('poop'), false);
});

test('no new hold can start while active or celebrating', () => {
  const { game, activate } = setup();
  activate();
  assert.equal(game.startHold('poop'), false);
  game.tap('poop');
  assert.equal(game.startHold('poop'), false);
});

test('only one icon at a time: the other one can neither start nor be tapped', () => {
  const { game, activate } = setup();
  activate();
  assert.equal(game.startHold('pee'), false);
  assert.equal(game.tap('pee'), false);
  assert.equal(game.phase, 'active');
  assert.equal(game.tap('poop'), true);
});
