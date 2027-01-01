// The rules of a fight that the player feels as numbers: how hard each side hits, what heals, and for how many
// turns a buff or a curse lasts. Every expected figure is worked out from the game's own tables.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLS, DARK, ELEMENTS, FOES, HEROES, LIGHT, MOVES, POWER, TIER, TUNING } from '../../js/data.js';
import * as battle from '../../js/battle.js';
import { findMatches, hasMove, towerCfg } from '../../js/rules.js';
import { STARTING_TEAM, cast, clock, dice, fight, holdFoes, lastTold, settled, slotOf, told } from './battle-kit.mjs';
import { CELL_COUNT, cellAt, colOf, deadBoard } from './boards.mjs';

const heroWith = (skill) => HEROES.findIndex((hero) => hero.skill === skill);
// fight() fields heroes that have not evolved, who cast the first of a special's two powers.
const powerOf = (skill) => HEROES[heroWith(skill)].specialPower[0];
const specialDamage = (S, skill, multiplier = 1) => Math.round(S.atk[slotOf(S, skill)] * powerOf(skill) * multiplier);

// Lets the turn run out: the enemies take their turn with no gem moved, so nothing but them changes the fight.
async function passTurn() {
  clock.advance(TUNING.turnSeconds * 1000);
  await settled();
}

async function healthLostToFirstFoe(S) {
  const healthBefore = S.hp;
  S.foes[0].turnsUntilMove = 1;
  await passTurn();
  return healthBefore - S.hp;
}

async function healthTakenBy(S, skill) {
  const healthBefore = S.foes[0].hp;
  await cast(S, skill);
  return healthBefore - S.foes[0].hp;
}

test('a boss below its enrage threshold hits harder; at the threshold it does not', async () => {
  // The Ashen Wyrm only ever attacks: what the team loses is the wyrm's attack.
  const S = await fight(['wyrm']);
  const boss = S.foes[0];
  // A health the threshold divides exactly, so that one value sits on it and the next one down is under it.
  boss.max = 1000;
  const thresholdHp = boss.max * TUNING.enragedBelowHealthFraction;
  assert.ok(Number.isInteger(thresholdHp));

  boss.hp = thresholdHp;
  assert.equal(await healthLostToFirstFoe(S), boss.atk);

  boss.hp = thresholdHp - 1;
  assert.equal(await healthLostToFirstFoe(S), Math.round(boss.atk * TUNING.enragedDamageMultiplier));
});

test('a foe that is no boss hits no harder however wounded', async () => {
  const S = await fight(['goblin']);
  S.foes[0].hp = 1;

  assert.equal(await healthLostToFirstFoe(S), S.foes[0].atk);
});

test('an enraged boss uses the fiercer form of a move that has one', async () => {
  const S = await fight(['lich']);
  const boss = S.foes[0];
  const nova = FOES.lich.pattern.indexOf('nova');

  Object.assign(boss, { patternIndex: nova, hp: boss.max });
  assert.equal(await healthLostToFirstFoe(S), Math.round(boss.atk * MOVES.nova.damageMultiplier));

  Object.assign(boss, { patternIndex: nova, hp: 1 });
  const enragedAttack = Math.round(boss.atk * TUNING.enragedDamageMultiplier);
  assert.equal(await healthLostToFirstFoe(S), Math.round(enragedAttack * MOVES.nova.enragedDamageMultiplier));
});

test("a foe's guard cuts what it takes for its turns, then wears off", async () => {
  const S = await fight(['knight']);
  const knight = S.foes[0];
  // Brann's fire is neither strong nor weak against the knight's light.
  const wholeDamage = specialDamage(S, 'strike');
  Object.assign(knight, { patternIndex: FOES.knight.pattern.indexOf('guard'), turnsUntilMove: 1 });

  await passTurn();
  holdFoes(S);

  for (let turn = 1; turn <= MOVES.guard.guardTurns; turn++) {
    assert.equal(await healthTakenBy(S, 'strike'), Math.round(wholeDamage * TUNING.guardDamageMultiplier), `turn ${turn}`);
    await passTurn();
  }
  assert.equal(await healthTakenBy(S, 'strike'), wholeDamage);
});

test('a regenerating foe gets back its share of full health each enemy turn, and no more than full', async () => {
  const S = await fight(['troll', 'goblin']);
  holdFoes(S);
  const [troll, goblin] = S.foes;
  troll.hp = goblin.hp = 1;

  await passTurn();
  assert.equal(troll.hp, 1 + Math.round(troll.max * FOES.troll.regenFraction));
  assert.equal(goblin.hp, 1);

  troll.hp = troll.max - 1;
  await passTurn();
  assert.equal(troll.hp, troll.max);
});

test('a mending foe heals its allies as it acts, up to full health, and never itself', async () => {
  const S = await fight(['beetle', 'goblin', 'goblin']);
  holdFoes(S);
  const [beetle, wounded, scratched] = S.foes;
  beetle.hp = wounded.hp = 1;
  scratched.hp = scratched.max - 1;
  beetle.turnsUntilMove = 1;

  await passTurn();

  assert.equal(wounded.hp, 1 + Math.round(wounded.max * FOES.beetle.mendFraction));
  assert.equal(scratched.hp, scratched.max);
  assert.equal(beetle.hp, 1);
});

test('gems frozen by a foe stay frozen for their turns, then thaw', async () => {
  const S = await fight(['shard']);
  S.foes[0].turnsUntilMove = 1;
  await passTurn();
  holdFoes(S);
  const frozenCells = lastTold('foeActs').frozenCells.slice().sort((a, b) => a - b);

  for (let turn = 1; turn < TUNING.freezeTurns; turn++) {
    await passTurn();
    assert.ok(frozenCells.every((cell) => S.ice[cell] > 0), `turn ${turn}`);
  }
  await passTurn();

  assert.ok(frozenCells.length > 0);
  assert.deepEqual(lastTold('moveOver').thawedCells, frozenCells);
  assert.ok(frozenCells.every((cell) => S.ice[cell] === 0));
});

const STURDY_HEALTH = 1e9;

// The starting five, their light hero making way for the recruit who has `skill`: the team keeps Brann's strike
// and a dark hero for the dark gems these tests clear.
const teamWithRecruit = (skill) => STARTING_TEAM.map((hero) => (HEROES[hero].e === LIGHT ? heroWith(skill) : hero));

// A lone imp that never acts and that no blow here can kill. It is fire: Brann's fire and the dark and light gems
// these tests clear are neither strong nor weak against it, so what it loses is exactly what a hit is worth.
async function fightDummy(options) {
  const S = await fight(['imp'], options);
  holdFoes(S);
  S.foes[0].hp = S.foes[0].max = STURDY_HEALTH;
  return S;
}

test('aegis blocks its share of each enemy hit for its turns, then the hits land whole', async () => {
  const S = await fight(['goblin'], { team: teamWithRecruit('aegis') });
  const foeAttack = S.foes[0].atk;

  await cast(S, 'aegis');

  for (let turn = 1; turn <= TUNING.aegisTurns; turn++) {
    assert.equal(await healthLostToFirstFoe(S), Math.round(foeAttack * (1 - powerOf('aegis'))), `turn ${turn}`);
  }
  assert.equal(await healthLostToFirstFoe(S), foeAttack);
});

test('a reap is doubled against a foe below its finishing threshold, and not at the threshold', async () => {
  const S = await fightDummy({ team: teamWithRecruit('reap') });
  const foe = S.foes[0];
  const lowestUnfinishedHp = Math.ceil(foe.max * TUNING.reapFinishBelowHealthFraction);

  foe.hp = lowestUnfinishedHp;
  assert.equal(await healthTakenBy(S, 'reap'), specialDamage(S, 'reap'));

  foe.hp = lowestUnfinishedHp - 1;
  assert.equal(await healthTakenBy(S, 'reap'), specialDamage(S, 'reap', TUNING.reapFinishMultiplier));
});

// The shortest run that matches: a longer one would leave a power gem behind.
const RUN_LENGTH = 3;
const run = (row, fromCol) => Array.from({ length: RUN_LENGTH }, (_, k) => [row, fromCol + k]);
// `runCount` runs, one to a row and alternately at its left and right end, so that no two touch.
const separateRuns = (runCount) => Array.from({ length: runCount }, (_, row) => run(row, row % 2 ? COLS - RUN_LENGTH : 0)).flat();
const darkRuns = (runCount) => [[DARK, separateRuns(runCount)]];
// A square of one colour, three gems a side: three runs across and three down.
const block = (fromRow, fromCol) => Array.from({ length: RUN_LENGTH }, (_, k) => run(fromRow + k, fromCol)).flat();

// Lays a board on which only the gems given can match: every other cell holds a gem like no other.
function layRuns(S, gemsByColour) {
  S.board = deadBoard();
  for (const [colour, cells] of gemsByColour) for (const [row, col] of cells) S.board[cellAt(row, col)] = colour;
}

// During a fever each new gem first rolls for a team colour. The highest roll the dice can queue is above that
// chance, and leaves the gem the colour queued after it.
const rollsForGem = (S, colour) => (S.fever.movesLeft > 0 ? [ELEMENTS.length - 1, colour] : [colour]);

// Queues the colours of the gems that fall in once the laid runs are cleared, so that no three line up: the
// new gem at (row, col) is given a colour that differs from its neighbours along the row and down the column.
function queueQuietRefill(S) {
  const cleared = [...findMatches(S.board).cells];
  for (let col = 0; col < COLS; col++) {
    const gemCount = cleared.filter((cell) => colOf(cell) === col).length;
    // A column fills from its lowest empty cell upwards.
    for (let row = gemCount - 1; row >= 0; row--) dice.thenRoll(rollsForGem(S, (row + 2 * col) % ELEMENTS.length));
  }
}

// Clears the runs laid on the board and returns the health that takes off the first foe. The runs already
// stand, so any swap sets them all off at once, and nothing that falls in matches: a combo of exactly as many
// runs as were laid, without scripting a cascade.
async function clearRuns(S, gemsByColour) {
  const healthBefore = S.foes[0].hp;
  layRuns(S, gemsByColour);
  queueQuietRefill(S);
  await battle.trySwap(CELL_COUNT - 2, CELL_COUNT - 1);
  return healthBefore - S.foes[0].hp;
}

function gemDamage(S, colour, gemCount, multiplier = 1) {
  const slot = S.team.findIndex((hero) => HEROES[hero].e === colour);
  return Math.round(S.atk[slot] * gemCount * TUNING.gemDamageFraction * multiplier);
}

test("each run more in a combo adds a step to the gems' damage", async () => {
  const S = await fightDummy();

  for (const runCount of [1, 2, 3]) {
    const comboMultiplier = 1 + TUNING.comboDamageStepFraction * (runCount - 1);
    assert.equal(await clearRuns(S, darkRuns(runCount)), gemDamage(S, DARK, runCount * RUN_LENGTH, comboMultiplier), `${runCount} runs`);
  }
});

test('the combo bonus stops growing at its cap', async () => {
  // A shockwave would take health off the foe as well.
  TIER.shock = Infinity;
  const S = await fightDummy();
  // Four blocks are twenty-four runs, more than the bonus needs to reach its cap.
  const blocks = [[DARK, [...block(0, 0), ...block(0, 4)]], [LIGHT, [...block(3, 0), ...block(3, 4)]]];

  const healthTaken = await clearRuns(S, blocks);

  const capped = ([colour, cells]) => gemDamage(S, colour, cells.length, TUNING.comboDamageMaxMultiplier);
  assert.equal(healthTaken, capped(blocks[0]) + capped(blocks[1]));
});

test('a combo as long as a surge charges every hero; one run shorter charges only the hero whose gems were cleared', async () => {
  for (const [runCount, surgePct] of [[TIER.surge - 1, 0], [TIER.surge, TUNING.surgeChargePct]]) {
    const S = await fightDummy();

    await clearRuns(S, darkRuns(runCount));

    const gemsChargePct = runCount * RUN_LENGTH * TUNING.chargePerGemPct;
    const charges = S.team.map((hero) => Math.min(100, (HEROES[hero].e === DARK ? gemsChargePct : 0) + surgePct));
    assert.deepEqual(S.charges, charges, `${runCount} runs`);
  }
});

test('every light gem cleared heals the team by its share of full health', async () => {
  for (const runCount of [1, 2]) {
    const S = await fightDummy();
    S.hp = 1;

    await clearRuns(S, [[LIGHT, separateRuns(runCount)]]);

    assert.equal(S.hp, 1 + Math.round(S.maxHp * TUNING.lightGemHealFraction * runCount * RUN_LENGTH), `${runCount} runs`);
  }
});

const shockwaveDamage = (S, multiplier = 1) => Math.round(S.atk.reduce((sum, attack) => sum + attack, 0) * TUNING.shockwaveDamageFraction * multiplier);

// Specials, gems and shockwaves are worth `multiplier` times their damage for the next `moveCount` moves, and no
// more after.
async function assertDamageMultipliedFor(S, moveCount, multiplier) {
  // Every match sets off a shockwave, so that one move shows both kinds of damage a match does.
  TIER.shock = 1;
  for (let move = 1; move <= moveCount + 1; move++) {
    const expected = move <= moveCount ? multiplier : 1;
    assert.equal(await healthTakenBy(S, 'strike'), specialDamage(S, 'strike', expected), `special before move ${move}`);
    const matchDamage = gemDamage(S, DARK, RUN_LENGTH, expected) + shockwaveDamage(S, expected);
    assert.equal(await clearRuns(S, darkRuns(1)), matchDamage, `gems and shockwave of move ${move}`);
  }
}

test('a warcry multiplies what specials, gems and shockwaves do for its moves, then stops', async () => {
  const S = await fightDummy({ team: teamWithRecruit('rally') });

  await cast(S, 'rally');

  await assertDamageMultipliedFor(S, TUNING.rallyMoves, powerOf('rally'));
});

test('the fever starts on the move that fills its meter, not before', async () => {
  const S = await fightDummy();
  // A combo of two adds one step to the meter: two steps short, the first leaves it short and the second fills it.
  S.fever.meterPct = 100 - 2 * TUNING.feverPctPerCombo;

  await clearRuns(S, darkRuns(2));
  assert.equal(lastTold('feverChanged').hasStarted, false);
  assert.equal(S.fever.movesLeft, 0);

  await clearRuns(S, darkRuns(2));
  assert.equal(lastTold('feverChanged').hasStarted, true);
  assert.equal(S.fever.movesLeft, TUNING.feverMoves);
});

test('a fever multiplies what specials, gems and shockwaves do for its moves, the move that started it not being one of them', async () => {
  const S = await fightDummy();
  S.fever.meterPct = 100 - TUNING.feverPctPerCombo;

  await clearRuns(S, darkRuns(2));

  await assertDamageMultipliedFor(S, TUNING.feverMoves, TUNING.feverDamageMultiplier);
});

// What leaves the player without a move: a board where no swap lines three up, or one whose every gem is held.
const STUCK_BOARDS = {
  'no swap matches': (S) => { S.board = deadBoard(); },
  'every gem is rooted': (S) => S.vine.fill(1),
};

test('a board with no move left is dealt afresh as the turn starts, with nothing frozen, rooted or powered on it', async () => {
  for (const [label, makeStuck] of Object.entries(STUCK_BOARDS)) {
    const S = await fight(['goblin']);
    holdFoes(S);
    makeStuck(S);
    // The frost outlasts the turn that is about to pass: only the new deal can lift it.
    S.ice[cellAt(0, 0)] = TUNING.freezeTurns + 1;
    S.pw[cellAt(1, 1)] = POWER.row;

    await passTurn();

    assert.ok(lastTold('boardShuffled'), label);
    assert.ok(hasMove(S.board), label);
    assert.equal(findMatches(S.board).cells.size, 0, label);
    for (const layer of [S.ice, S.vine, S.pw]) assert.ok(layer.every((mark) => mark === 0), label);
  }
});

test('a board that still has a move is left as it lies', async () => {
  const S = await fight(['goblin']);
  holdFoes(S);
  const board = S.board.slice();

  await passTurn();

  assert.deepEqual(S.board, board);
  assert.equal(told('boardShuffled').length, 0);
});

test('the same foe is sturdier and hits harder on each tower floor than on the one below', async () => {
  const goblinOnFloor = async (floor) => {
    battle.startBattle({ ...towerCfg(floor), waves: [['goblin']] });
    await settled();
    return battle.S.foes[0];
  };

  for (let floor = 2, below = await goblinOnFloor(1); floor <= 20; floor++) {
    const goblin = await goblinOnFloor(floor);
    assert.ok(goblin.max > below.max && goblin.atk > below.atk, `floor ${floor}`);
    below = goblin;
  }
});

// Not yet the rule: today a turn that runs out spends one move of each, though no gem was moved and the cards
// say "for your next moves". Whether it should is the owner's to decide; this test waits for that answer.
const TIMED_OUT_TURN = 'a timed-out turn uses up a Warcry move and a fever move: a rule change the owner has not decided';
test('a turn that runs out uses up no move of a warcry or of a fever', { todo: TIMED_OUT_TURN }, async () => {
  const S = await fight(['goblin'], { team: teamWithRecruit('rally') });
  holdFoes(S);
  await cast(S, 'rally');
  S.fever = { meterPct: 0, movesLeft: TUNING.feverMoves, isFresh: false };

  await passTurn();

  assert.equal(S.turns, 0);
  assert.equal(S.buffs.rallyMovesLeft, TUNING.rallyMoves);
  assert.equal(S.fever.movesLeft, TUNING.feverMoves);
});
