// A battle with no page: the rules run against a view that shows nothing, a clock the test moves by hand
// and dice it seeds.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { COLS, DARK, FOES, HEROES, MOVES, POWER, ROWS, TIER, TUNING } from '../../js/data.js';
import * as battle from '../../js/battle.js';
import { findMatches, foeMoveKey, prng, stageCfg } from '../../js/rules.js';
import { freshSave, setSave } from '../../js/save.js';
import { cellAt } from './boards.mjs';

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

test('a whole stage is fought and won with no page', async () => {
  const S = await fight(null);

  await playToTheEnd(S);

  const result = lastTold('over');
  assert.equal(result.isWon, true);
  assert.equal(result.wavesCleared, result.waveCount);
  assert.ok(result.waveCount > 1);
  assert.ok(result.turns > 0);
  assert.ok(S.foes.every((foe) => foe.hp === 0));
  assert.equal(seen.filter((call) => call.event === 'battleOver' || call.event === 'over').length, 2);
});

test('the same dice give the same battle', async () => {
  const events = [];
  for (let run = 0; run < 2; run++) {
    seen = [];
    dice = seededDice(99);
    battle.setUpBattles({ random: dice });
    await playToTheEnd(await fight(null));
    events.push(JSON.stringify(seen));
  }

  assert.equal(events[0], events[1]);
});

test('a team far too weak for the stage loses, and is told so', async () => {
  const S = await fight(null, { level: 1, stage: LAST_STAGE });

  await playToTheEnd(S);

  assert.equal(lastTold('over').isWon, false);
  assert.equal(S.hp, 0);
});

test('every hit a hero lands is shown with who struck whom, with what and for how much', async () => {
  TIER.shock = Infinity;
  const S = await fight(['goblin', 'goblin']);
  const healthBefore = S.foes.map((foe) => foe.hp);

  await playMove(S);

  const hits = told('heroAttacks');
  assert.ok(hits.length > 0);
  for (const hit of hits) {
    assert.equal(hit.heroIndex, S.team[hit.slot]);
    assert.equal(hit.element, HEROES[hit.heroIndex].e);
    assert.ok(hit.damage > 0 && hit.gemCount > 0);
  }
  const dealt = hits.reduce((sum, hit) => sum + hit.damage, 0);
  const lost = S.foes.reduce((sum, foe, index) => sum + healthBefore[index] - foe.hp, 0);
  assert.equal(dealt, lost);
});

// A board with no match on it. Swapping the third and fourth gems of the fourth row lines up three water
// gems in the third column; the fire gem above them then falls into the bottom row and makes a run of four.
const CASCADE_BOARD = [
  [2, 3, 4, 2, 3, 4, 2],
  [3, 4, 2, 3, 4, 2, 3],
  [4, 2, 0, 4, 2, 3, 4],
  [2, 3, 4, 1, 3, 4, 2],
  [3, 4, 1, 2, 4, 2, 3],
  [0, 0, 1, 0, 2, 1, 2],
];
const CASCADE_SWAP = [cellAt(3, 2), cellAt(3, 3)];
// The gems that fall in make no further match.
const CASCADE_REFILL = [1, 1, 0, 1, 4, 1];

test('a line gem made by falling gems appears in the run that made it', async () => {
  const S = await fight(['goblin']);
  disarm(S);
  holdFoes(S);
  layBoard(S, CASCADE_BOARD);
  dice.thenRoll(CASCADE_REFILL);

  await battle.trySwap(...CASCADE_SWAP);

  const powerGemCells = S.pw.flatMap((kind, cell) => (kind ? [cell] : []));
  assert.equal(powerGemCells.length, 1);
  assert.equal(Math.floor(powerGemCells[0] / COLS), ROWS - 1);
  assert.equal(S.pw[powerGemCells[0]], POWER.row);
  assert.equal(lastTold('powerGemsMade').made[0].cell, powerGemCells[0]);
});

test('the gems that fell are reported as they now lie on the board', async () => {
  const S = await fight(['goblin']);
  disarm(S);
  holdFoes(S);
  layBoard(S, CASCADE_BOARD);
  dice.thenRoll(CASCADE_REFILL);

  await battle.trySwap(...CASCADE_SWAP);

  const falls = told('gemsFell');
  assert.equal(falls.length, 2);
  for (const { spawned } of falls.slice(-1)) for (const gem of spawned) assert.equal(S.board[gem.cell], gem.colour);
  assert.ok(S.board.every((colour) => colour >= 0));
  assert.equal(findMatches(S.board).cells.size, 0);
});

// A board with no match on it. The same swap lines up three water gems in the third column and three dark
// gems in the fourth.
const TWO_COLOUR_BOARD = [
  [2, 3, 4, 2, 3, 4, 2],
  [3, 4, 2, 4, 4, 2, 3],
  [4, 2, 0, 4, 2, 3, 4],
  [2, 3, 4, 1, 3, 4, 2],
  [3, 4, 1, 2, 4, 2, 3],
  [0, 3, 1, 0, 2, 1, 2],
];
// Mira and Isolde (both water) with Vex (dark) between them, then Brann and Thorn.
const WATER_DARK_WATER_TEAM = [1, 4, 6, 0, 2];

test('heroes after the killing blow still charge from their gems', async () => {
  const S = await fight(['goblin'], { team: WATER_DARK_WATER_TEAM });
  layBoard(S, TWO_COLOUR_BOARD);
  S.foes[0].hp = 1;

  await battle.trySwap(...CASCADE_SWAP);

  const [firstWater, , secondWater] = S.charges;
  assert.equal(S.foes[0].hp, 0);
  assert.ok(firstWater > 0);
  assert.equal(secondWater, firstWater);
});

test('a guarding foe takes less from a shockwave than one with its guard down', async () => {
  const S = await fight(['goblin', 'knight', 'knight']);
  holdFoes(S);
  S.foes[0].hp = S.foes[0].max = 1e9;
  S.foes[2].guardTurnsLeft = 2;
  TIER.shock = 1;

  await playMove(S);

  const [, open, guarded] = lastTold('shockwave').hits;
  assert.ok(guarded.damage > 0 && guarded.damage < open.damage);
});

test('when the turn runs out the enemies act and no move is counted', async () => {
  const S = await fight(['goblin']);
  holdFoes(S);

  clock.advance(TUNING.turnSeconds * 1000 - 1);
  await settled();
  assert.equal(S.foes[0].turnsUntilMove, HELD_COOLDOWN);

  clock.advance(1);
  await settled();
  assert.equal(S.foes[0].turnsUntilMove, HELD_COOLDOWN - 1);
  assert.equal(S.turns, 0);
  assert.equal(S.phase, 'player');
  assert.equal(told('timeIsUp').length, 1);
});

test('a swap that matches nothing is shown going and coming back, and costs no move', async () => {
  const S = await fight(['goblin']);
  layBoard(S, CASCADE_BOARD);
  const board = S.board.slice();

  await battle.trySwap(cellAt(0, 0), cellAt(0, 1));

  assert.deepEqual(told('gemsSwapped').map((swap) => swap.isUndone), [false, true]);
  assert.deepEqual(S.board, board);
  assert.equal(S.turns, 0);
});

test('a frozen or rooted gem refuses to move and says why', async () => {
  const S = await fight(['goblin']);
  const [a, b] = firstMatchingSwap(S);
  S.vine[a] = 1;

  await battle.trySwap(a, b);
  S.vine[a] = 0;
  S.ice[b] = 2;
  await battle.trySwap(a, b);

  assert.deepEqual(told('swapRefused').map((refusal) => [refusal.cell, refusal.reason]), [[a, 'rooted'], [b, 'frozen']]);
  assert.equal(S.turns, 0);
});

const movesOfEveryFoe = Object.entries(FOES).flatMap(([foe, spec]) =>
  (spec.pattern ?? ['attack']).map((move, position) => ({ foe, move, position })),
);

function assertTeamHurtAsShown(S, shown, before, label) {
  const poisonTick = told('poisonHurts').reduce((sum, tick) => sum + tick.damage, 0);
  assert.equal(before.teamHp - S.hp, (shown.hurt ? shown.hurt.damage : 0) + poisonTick, label);
  assert.equal(!!shown.hurt, MOVES[shown.move].damageMultiplier > 0, label);
}

function assertBoardMarkedAsShown(S, shown, label) {
  for (const cell of shown.frozenCells ?? []) assert.ok(S.ice[cell] > 0, label);
  for (const cell of shown.rootedCells ?? []) assert.ok(S.vine[cell] > 0, label);
}

function assertStatusAsShown(S, shown, before, label) {
  if (shown.poison) assert.ok(S.poison.turnsLeft > 0 && S.poison.damagePerTurn === shown.poison.damagePerTurn, label);
  if (shown.guardTurns) assert.ok(S.foes[0].guardTurnsLeft > 0, label);
  if (shown.drained) assert.equal(S.foes[0].hp, before.foeHp + shown.drained, label);
  for (const heal of shown.mended) assert.equal(S.foes[heal.foeIndex].hp, before.allyHp + heal.amount, label);
}

test('every move of every foe lands and is shown as what it did', async () => {
  noBonusMoves();
  for (const { foe, move, position } of movesOfEveryFoe) {
    const S = await fight([foe, 'goblin']);
    disarm(S);
    holdFoes(S);
    Object.assign(S.foes[0], { patternIndex: position, turnsUntilMove: 1, hp: Math.round(S.foes[0].max * 0.9) });
    S.foes[1].hp = Math.round(S.foes[1].max * 0.5);
    const before = { teamHp: S.hp, foeHp: S.foes[0].hp, allyHp: S.foes[1].hp };
    seen = [];

    await playMove(S);

    const label = `${foe} ${move}`;
    assert.equal(told('foeActs').length, 1, label);
    const shown = lastTold('foeActs');
    assert.equal(shown.move, move, label);
    assert.ok(S.foes[0].turnsUntilMove > 1, label);
    const pattern = FOES[foe].pattern ?? ['attack'];
    assert.equal(foeMoveKey(S.foes[0]), pattern[(position + 1) % pattern.length], label);
    assertTeamHurtAsShown(S, shown, before, label);
    assertBoardMarkedAsShown(S, shown, label);
    assertStatusAsShown(S, shown, before, label);
  }
});

test('the moves that freeze, root, poison, drain and guard each do so', async () => {
  noBonusMoves();
  const doing = (effect) => movesOfEveryFoe.filter(({ move }) => MOVES[move][effect]).map(({ move }) => move);

  assert.ok(doing('frozenGemCount').length && doing('rootedGemCount').length && doing('poisonMultiplier').length);
  assert.ok(doing('drainFraction').length && doing('guardTurns').length);
  for (const [effect, shownAs] of [['frozenGemCount', 'frozenCells'], ['rootedGemCount', 'rootedCells'], ['poisonMultiplier', 'poison'], ['drainFraction', 'drained'], ['guardTurns', 'guardTurns']]) {
    const { foe, position } = movesOfEveryFoe.find(({ move }) => MOVES[move][effect]);
    const S = await fight([foe]);
    disarm(S);
    Object.assign(S.foes[0], { patternIndex: position, turnsUntilMove: 1, hp: Math.round(S.foes[0].max * 0.9) });

    await playMove(S);

    assert.ok(lastTold('foeActs')[shownAs], `${foe}: ${effect}`);
  }
});

test('a foe with its own way of attacking freezes, roots or poisons as it hits', async () => {
  noBonusMoves();
  for (const [foe, shownAs] of [['shard', 'frozenCells'], ['thorn', 'rootedCells'], ['weaver', 'poison']]) {
    const S = await fight([foe]);
    disarm(S);
    S.foes[0].turnsUntilMove = 1;

    await playMove(S);

    const shown = lastTold('foeActs');
    assert.equal(shown.move, 'attack', foe);
    assert.ok(shown.hurt.damage > 0, foe);
    assert.ok(shown[shownAs], foe);
  }
});

test('every special does what it says, and is shown with its caster and its effect', async () => {
  const everyHero = HEROES.map((_, hero) => hero);
  for (const hero of everyHero) {
    const team = [hero, ...everyHero.filter((other) => other !== hero)].slice(0, STARTING_TEAM.length);
    const S = await fight(['knight', 'troll'], { team });
    holdFoes(S);
    S.hp = Math.round(S.maxHp / 2);
    S.charges[0] = 100;

    await battle.special(0);

    const shown = lastTold('heroSpecial');
    assert.equal(shown.skill, HEROES[hero].skill, HEROES[hero].n);
    assert.equal(shown.heroIndex, hero);
    assert.equal(shown.slot, 0);
    assert.equal(S.charges[0] < 100, true, HEROES[hero].n);
    assert.equal(S.phase, 'player', HEROES[hero].n);
  }
});

test('a strike hits the targeted foe, a wave every foe, a reap the weakest', async () => {
  const team = [0, 1, 8, 2, 3];
  const foes = ['knight', 'troll', 'knight'];

  let S = await fight(foes, { team });
  battle.aimAt(1);
  assert.deepEqual((await cast(S, 'strike')).hits.map((hit) => hit.foeIndex), [1]);

  S = await fight(foes, { team });
  assert.deepEqual((await cast(S, 'wave')).hits.map((hit) => hit.foeIndex), [0, 1, 2]);

  S = await fight(foes, { team });
  S.foes[2].hp = 10;
  const [reaped] = (await cast(S, 'reap')).hits;
  assert.equal(reaped.foeIndex, 2);
  assert.equal(reaped.isKilled, true);
});

test('the specials that help the team heal it, cure it, delay the foes, rally it and shield it', async () => {
  const team = [2, 3, 5, 7, 0];
  const S = await fight(['knight', 'troll'], { team });
  holdFoes(S);
  S.hp = Math.round(S.maxHp / 2);
  S.poison = { damagePerTurn: 50, turnsLeft: 2 };

  const healed = await cast(S, 'heal');
  assert.ok(S.hp > Math.round(S.maxHp / 2));
  assert.equal(healed.hasCuredPoison, true);
  assert.equal(S.poison.turnsLeft, 0);

  await cast(S, 'seal');
  assert.ok(S.foes.every((foe) => foe.turnsUntilMove > HELD_COOLDOWN));

  await cast(S, 'rally');
  assert.ok(S.buffs.rallyMovesLeft > 0 && S.buffs.rallyMultiplier > 1);

  await cast(S, 'aegis');
  assert.ok(S.buffs.aegisTurnsLeft > 0 && S.buffs.aegisBlockedFraction > 0);
});

test('night turns gems dark and shatter clears the commonest colour, and both set the board off', async () => {
  const team = [4, 6, 0, 1, 2];
  let S = await fight(['knight'], { team });
  holdFoes(S);
  const darkBefore = S.board.filter((colour) => colour === DARK).length;

  const night = await cast(S, 'night');
  assert.equal(night.recoloured.cells.length, HEROES[4].specialPower[0]);
  assert.ok(night.recoloured.cells.length + darkBefore >= 3);

  S = await fight(['knight'], { team });
  holdFoes(S);
  seen = [];
  const shatter = await cast(S, 'shatter');
  assert.ok(shatter.shattered.cells.length >= S.board.length / 5);
  assert.deepEqual(told('gemsCleared')[0].cells.map((gem) => gem.cell), shatter.shattered.cells);
  assert.equal(findMatches(S.board).cells.size, 0);
});

test('a view that lacks an event is refused at once', () => {
  const view = recordingView();
  delete view.heroAttacks;

  assert.throws(() => battle.setUpBattles({ view }), /heroAttacks/);
});
