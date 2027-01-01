// What the battle tests share: a view that shows nothing but remembers what it was told, a clock the test moves
// by hand, dice it seeds, and the few steps every test takes to start a fight and play it.
import assert from 'node:assert/strict';
import { beforeEach } from 'node:test';
import { COLS, HEROES, TIER } from '../../js/data.js';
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
  view.isPlayerWatching = () => true;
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

async function playMove(S) {
  await battle.trySwap(...firstMatchingSwap(S));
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

export {
  HELD_COOLDOWN, LAST_STAGE, STARTING_TEAM, cast, clock, dice, disarm, fight, firstMatchingSwap, holdFoes, lastTold,
  layBoard, noBonusMoves, playMove, playToTheEnd, recordingView, seededDice, seen, settled, slotOf, told,
};
