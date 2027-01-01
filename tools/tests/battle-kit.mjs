// What the battle tests share: a view that shows nothing but remembers what it was told, a clock the test moves
// by hand, dice it seeds, and the few steps every test takes to start a fight and play it.
import assert from 'node:assert/strict';
import { beforeEach } from 'node:test';
import { COLS, ELEMENTS, HEROES, TIER, TUNING } from '../../js/data.js';
import * as battle from '../../js/battle.js';
import { findMatches, prng, stageCfg } from '../../js/rules.js';
import { freshSave, setSave } from '../../js/save.js';

const STARTING_TEAM = [0, 1, 2, 3, 4];
const FIRST_STAGE = 0, LAST_STAGE = 44;
const HELD_COOLDOWN = 9;

let seen, clock, dice;
const COMBO_REWARDS = { ...TIER };

// A view that shows nothing and takes no time, but remembers what it was told.
function recordingView() {
  const view = Object.fromEntries(battle.VIEW_EVENTS.map((event) => [event, (payload) => void seen.push({ event, ...payload })]));
  return view;
}

function handClock() {
  let nowMs = 0, nextId = 1;
  const ticking = new Map();
  return {
    now: () => nowMs,
    setInterval(tick) { ticking.set(nextId, tick); return nextId++; },
    clearInterval: (id) => ticking.delete(id),
    advance(ms) { nowMs += ms; for (const tick of [...ticking.values()]) tick(); },
  };
}

// Seeded dice; `thenRoll` queues the colours of the next gems to fall in.
function seededDice(seed) {
  const roll = prng(seed), queued = [];
  const dice = () => (queued.length ? (queued.shift() + 0.5) / 5 : roll());
  dice.thenRoll = (colours) => queued.push(...colours);
  return dice;
}

const colOf = (cell) => cell % COLS;
const settled = () => new Promise((done) => setImmediate(done));
const told = (event) => seen.filter((call) => call.event === event);
const lastTold = (event) => told(event).at(-1);

// A long enough cascade earns a bonus move, which skips the enemy turn some of these tests wait for.
function noBonusMoves() {
  TIER.bonus = Infinity;
}

beforeEach(() => {
  Object.assign(TIER, COMBO_REWARDS);
  seen = [];
  clock = handClock();
  dice = seededDice(7);
  battle.setUpBattles({ view: recordingView(), clock, random: dice, onOver: (result) => seen.push({ event: 'over', ...result }) });
});

async function fight(foes, { team = STARTING_TEAM, level = 10, stage = FIRST_STAGE } = {}) {
  const save = freshSave();
  save.heroes.forEach((hero) => Object.assign(hero, { own: 1, lv: level }));
  save.team = team;
  setSave(save);
  battle.startBattle(foes ? { ...stageCfg(stage), waves: [foes] } : stageCfg(stage));
  await settled();
  return battle.S;
}

function firstMatchingSwap(S) {
  for (let cell = 0; cell < S.board.length; cell++) {
    for (const other of [cell + 1, cell + COLS]) {
      const wraps = other === cell + 1 && other % COLS === 0;
      if (wraps || other >= S.board.length || [cell, other].some((c) => S.ice[c] || S.vine[c])) continue;
      const swapped = S.board.slice();
      [swapped[cell], swapped[other]] = [swapped[other], swapped[cell]];
      if (findMatches(swapped).cells.size) return [cell, other];
    }
  }
  throw new Error('no swap matches');
}

// One swap and no more: the run it starts is ended at once, and the turn plays out.
async function swapAndEnd(a, b) {
  await battle.trySwap(a, b);
  await battle.endRun();
}

// Three fire gems that one swap lines up on the top row, on gems that are neither frozen nor rooted, so that
// nothing else on the board matches or moves: no gem lies above the top row to fall.
function layTopRowMatch(S) {
  const FIRE = 0, isHeld = (cell) => S.ice[cell] || S.vine[cell];
  for (let col = 0; col + 2 < COLS; col++) {
    const row = [col, col + 1, col + 2], below = col + 2 + COLS;
    if ([...row, below].some(isHeld)) continue;
    const board = S.board.slice();
    for (const cell of [col, col + 1, below]) board[cell] = FIRE;
    if (board[col + 2] === FIRE) continue;
    const swapped = board.slice();
    [swapped[col + 2], swapped[below]] = [swapped[below], swapped[col + 2]];
    if (findMatches(board).cells.size || [...findMatches(swapped).cells].some((cell) => cell >= COLS)) continue;
    S.board = board;
    return [below, col + 2];
  }
  throw new Error('no room on the top row');
}

// A turn in which only the enemies matter: the heroes strike for nothing and are given nothing for it, no gem
// heals, and but for three gems of the top row the board stays as it lies.
async function passTurn(S) {
  const { atk, charges } = S,
    healFraction = TUNING.lightGemHealFraction;
  S.atk = atk.map(() => 0);
  TUNING.lightGemHealFraction = 0;
  await swapAndEnd(...layTopRowMatch(S)).finally(() => (TUNING.lightGemHealFraction = healFraction));
  Object.assign(S, { atk, charges: charges.slice() });
}

async function playMove(S) {
  await swapAndEnd(...firstMatchingSwap(S));
}

async function playToTheEnd(S) {
  for (let actions = 0; S.phase !== 'over'; actions++) {
    assert.equal(S.phase, 'player');
    assert.ok(actions < 500, 'the battle should have ended');
    const charged = S.charges.findIndex((charge) => charge >= 100);
    if (charged >= 0) await battle.special(charged);
    else await playMove(S);
  }
}

const disarm = (S) => { S.atk = S.atk.map(() => 0); };
const holdFoes = (S) => S.foes.forEach((foe) => { foe.turnsUntilMove = HELD_COOLDOWN; });
const layBoard = (S, rows) => { S.board = rows.flat(); };
const slotOf = (S, skill) => S.team.findIndex((hero) => HEROES[hero].skill === skill);

async function cast(S, skill) {
  const slot = slotOf(S, skill);
  S.charges[slot] = 100;
  await battle.special(slot);
  return lastTold('heroSpecial');
}

// During a fever each new gem first rolls for a team colour. The highest roll the dice can queue is above that
// chance, and leaves the gem the colour queued after it.
const rollsForGem = (S, colour) => (S.fever.movesLeft > 0 ? [ELEMENTS.length - 1, colour] : [colour]);

// Queues the colours of the gems that fall in once `cleared` (the runs standing on the board, if not given) is
// gone, so that no three line up: the
// new gem at (row, col) is given a colour that differs from its neighbours along the row and down the column.
function queueQuietRefill(S, cleared = [...findMatches(S.board).cells]) {
  for (let col = 0; col < COLS; col++) {
    const gemCount = cleared.filter((cell) => colOf(cell) === col).length;
    // A column fills from its lowest empty cell upwards.
    for (let row = gemCount - 1; row >= 0; row--) dice.thenRoll(rollsForGem(S, (row + 2 * col) % ELEMENTS.length));
  }
}

export {
  HELD_COOLDOWN, LAST_STAGE, STARTING_TEAM, cast, clock, dice, disarm, fight, firstMatchingSwap, holdFoes, lastTold,
  layBoard, noBonusMoves, passTurn, playMove, playToTheEnd, queueQuietRefill, recordingView, seededDice, seen, settled, slotOf, swapAndEnd, told,
};
