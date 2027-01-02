// A run: the turn from the first swap that matches to the swap that does not, or to the end of its time. Fought
// with no page, on a clock the test moves by hand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DARK, HEROES, TIER, TIER_NUMERALS, TUNING } from '../../js/data.js';
import * as battle from '../../js/battle.js';
import { clock, disarm, fight, holdFoes, lastTold, queueQuietRefill, settled, told } from './battle-kit.mjs';
import { cellAt, deadBoard } from './boards.mjs';

const FIRE = 0;
const COMBO_MS = TUNING.comboSeconds * 1000,
  EXTRA_MS = TUNING.comboSecondsPerSwap * 1000;
const slotOfColour = (S, colour) => S.team.findIndex((hero) => HEROES[hero].e === colour);

// Two fire gems on the bottom row wait for a third that stands one row up; two dark gems on the top row wait
// for theirs one row down. Nothing else on the board can match, but for a spare match in the top right corner,
// of a colour of its own: a run with nothing left to match ends by itself.
const FIRE_SWAP = [cellAt(4, 2), cellAt(5, 2)],
  DARK_SWAP = [cellAt(1, 2), cellAt(0, 2)],
  IDLE_SWAP = [cellAt(3, 5), cellAt(3, 6)];
const SPARE = 6,
  SPARE_SWAP = [cellAt(1, 6), cellAt(0, 6)];
function deadBoardWithASpareMatch() {
  const board = deadBoard();
  for (const cell of [cellAt(0, 4), cellAt(0, 5), cellAt(1, 6)]) board[cell] = SPARE;
  return board;
}
function layTwoMatchesToMake(S) {
  S.board = deadBoardWithASpareMatch();
  for (const cell of [cellAt(5, 0), cellAt(5, 1), cellAt(4, 2)]) S.board[cell] = FIRE;
  for (const cell of [cellAt(0, 0), cellAt(0, 1), cellAt(1, 2)]) S.board[cell] = DARK;
}
// As above, with two more fire gems placed so that a second swap brings the bottom row to five.
const FIFTH_GEM_SWAP = [cellAt(4, 3), cellAt(5, 3)];
function layAGroupOfFiveToMake(S) {
  layTwoMatchesToMake(S);
  for (const cell of [cellAt(4, 3), cellAt(5, 4)]) S.board[cell] = FIRE;
}

// A fight in which only the gems change anything: the foes wait, and nothing that falls in matches.
async function quietFight(lay, foes = ['goblin']) {
  const S = await fight(foes);
  holdFoes(S);
  lay(S);
  return S;
}
async function endQuietly(S) {
  queueQuietRefill(S, [...S.run.matched]);
  await battle.endRun();
}

test('nothing is timed before the first swap; a swap that matches starts the clock of the run', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  clock.advance(60_000);
  await settled();
  assert.equal(told('turnTimeLeft').length, 0);
  assert.equal(S.phase, 'player');

  battle.trySwap(...FIRE_SWAP);

  assert.equal(S.phase, 'run');
  assert.equal(S.turns, 1);
  assert.equal(lastTold('turnTimeLeft').leftMs, COMBO_MS);
});

test('swaps that match more are taken one after another, and all of it plays out when the time is up', async () => {
  TIER.bonus = Infinity;
  const S = await quietFight(layTwoMatchesToMake);
  const health = S.foes[0].hp;

  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...DARK_SWAP);
  assert.equal(S.phase, 'run');
  assert.equal(S.foes[0].hp, health);
  assert.equal(lastTold('groupsGrew').combo, 2);
  queueQuietRefill(S, [...S.run.matched]);
  clock.advance(COMBO_MS);
  await settled();

  assert.equal(lastTold('runEnds').reason, 'timeIsOut');
  assert.deepEqual(told('heroAttacks').map((hit) => hit.element).sort(), [FIRE, DARK]);
  assert.ok(S.foes[0].hp < health);
  assert.equal(lastTold('cascadeOver').combo, 2);
  assert.equal(told('enemyTurnStarts').length, 1);
  assert.equal(S.turns, 1);
  assert.equal(S.phase, 'player');
});

test('each swap after the first buys a little time', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  battle.trySwap(...FIRE_SWAP);
  clock.advance(COMBO_MS - EXTRA_MS);
  const leftBefore = lastTold('turnTimeLeft').leftMs;

  battle.trySwap(...DARK_SWAP);
  clock.advance(0);

  assert.equal(lastTold('turnTimeLeft').leftMs, leftBefore + EXTRA_MS);
  assert.equal(S.phase, 'run');
});

test('a swap never leaves more than a full clock', async () => {
  await quietFight(layTwoMatchesToMake);
  battle.trySwap(...FIRE_SWAP);
  clock.advance(EXTRA_MS / 2);

  battle.trySwap(...DARK_SWAP);
  clock.advance(0);

  assert.equal(lastTold('turnTimeLeft').leftMs, COMBO_MS);
});

// The two matches, and no spare one.
function layNothingMoreThanTwoMatches(S) {
  layTwoMatchesToMake(S);
  S.board[SPARE_SWAP[0]] = 7;
}

test('a run ends at once when nothing more can be matched, and plays out all it had', async () => {
  const S = await quietFight(layNothingMoreThanTwoMatches);
  const health = S.foes[0].hp;
  battle.trySwap(...FIRE_SWAP);
  assert.equal(S.phase, 'run');
  queueQuietRefill(S, [cellAt(5, 0), cellAt(5, 1), cellAt(5, 2), cellAt(0, 0), cellAt(0, 1), cellAt(0, 2)]);

  await battle.trySwap(...DARK_SWAP);

  assert.equal(lastTold('runEnds').reason, 'noMovesLeft');
  assert.deepEqual(told('heroAttacks').map((hit) => hit.element).sort(), [FIRE, DARK]);
  assert.ok(S.foes[0].hp < health);
  assert.equal(S.turns, 1);
  assert.equal(S.phase, 'player');
});

for (const [layer, held] of [
  ['ice', 'frozen'],
  ['vine', 'rooted'],
])
  test(`a match that only a ${held} gem could make does not keep a run open`, async () => {
    const S = await quietFight((battleState) => {
      layTwoMatchesToMake(battleState);
      for (const cell of SPARE_SWAP) battleState[layer][cell] = 2;
    });
    battle.trySwap(...FIRE_SWAP);
    assert.equal(S.phase, 'run');

    await battle.trySwap(...DARK_SWAP);

    assert.equal(lastTold('runEnds').reason, 'noMovesLeft');
  });

test('a match that only a gem already matched could make does not keep a run open', async () => {
  const S = await quietFight((battleState) => {
    battleState.board = deadBoard();
    for (const cell of [cellAt(5, 0), cellAt(5, 1), cellAt(4, 2)]) battleState.board[cell] = FIRE;
    // Once the bottom row is matched, only one of its own gems could stand under these two and make a column.
    for (const cell of [cellAt(2, 1), cellAt(3, 1)]) battleState.board[cell] = FIRE;
  });

  const isPlayedOut = battle.trySwap(...FIRE_SWAP);
  assert.notEqual(S.phase, 'run');
  await isPlayedOut;

  assert.equal(lastTold('runEnds').reason, 'noMovesLeft');
});

test('two power gems that touch keep a run open when nothing else can be matched', async () => {
  const S = await quietFight((battleState) => {
    layNothingMoreThanTwoMatches(battleState);
    battleState.pw[cellAt(3, 3)] = 1;
    battleState.pw[cellAt(3, 4)] = 1;
  });

  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...DARK_SWAP);

  assert.equal(S.phase, 'run');
});

test('a gem that is matched stays where it is for the rest of the run', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  battle.trySwap(...FIRE_SWAP);
  const board = S.board.slice();

  await battle.trySwap(cellAt(5, 0), cellAt(4, 0));

  assert.equal(lastTold('swapRefused').reason, 'matched');
  assert.deepEqual(S.board, board);
  assert.equal(S.phase, 'run');
});

test('a swap that matches nothing more ends the run, and costs nothing else', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  const health = S.foes[0].hp;
  battle.trySwap(...FIRE_SWAP);
  const idleGems = IDLE_SWAP.map((cell) => S.board[cell]);
  queueQuietRefill(S, [...S.run.matched]);

  await battle.trySwap(...IDLE_SWAP);

  assert.equal(lastTold('runEnds').reason, 'swapMatchedNothing');
  assert.equal(lastTold('gemsSwapped').isUndone, true);
  assert.deepEqual(IDLE_SWAP.map((cell) => S.board[cell]), idleGems);
  assert.ok(S.foes[0].hp < health);
  assert.equal(S.hp, S.maxHp);
  assert.equal(S.turns, 1);
  assert.equal(S.phase, 'player');
});

test('a group brought to five leaves a power gem of the first tier on the last gem swapped into it', async () => {
  const S = await quietFight(layAGroupOfFiveToMake);

  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...FIFTH_GEM_SWAP);
  assert.deepEqual(lastTold('groupsGrew').powerGems, [{ cell: cellAt(5, 3), tier: 1 }]);
  await endQuietly(S);

  assert.deepEqual(told('powerGemsMade')[0].made, [{ cell: cellAt(5, 3), tier: 1 }]);
  assert.equal(told('gemsCleared')[0].cells.some((gem) => gem.cell === cellAt(5, 3)), false);
});

test('a match frees the rooted gem beside it even where the gem it touches stays as a power gem', async () => {
  const S = await quietFight(layAGroupOfFiveToMake);
  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...FIFTH_GEM_SWAP);
  // The gem above the last one swapped in: of the five matched, it touches only the one that stays.
  const rooted = cellAt(4, 3);
  S.vine[rooted] = 1;

  await endQuietly(S);

  assert.deepEqual(told('rootsBroken').map((broken) => broken.cells), [[rooted]]);
  assert.equal(S.vine.some(Boolean), false);
});

test('the combo of a run never goes down: joining two groups keeps both, and adds nothing', async () => {
  const S = await quietFight((battleState) => {
    battleState.board = deadBoardWithASpareMatch();
    // Two fire gems at each end of the bottom row; above the third, fourth and seventh cells, the gems to swap in.
    for (const col of [0, 1, 4, 5]) battleState.board[cellAt(5, col)] = FIRE;
    for (const col of [2, 3, 6]) battleState.board[cellAt(4, col)] = FIRE;
  });

  battle.trySwap(cellAt(4, 2), cellAt(5, 2));
  battle.trySwap(cellAt(4, 6), cellAt(5, 6));
  battle.trySwap(cellAt(4, 3), cellAt(5, 3));
  const shownAfterEachSwap = told('groupsGrew').map((grown) => grown.combo);
  await endQuietly(S);

  assert.deepEqual(shownAfterEachSwap, [1, 2, 2]);
  assert.equal(S.run, null);
  assert.equal(told('cascadeOver')[0].combo, 2);
});

test('a group of eight or more leaves a power gem of the top tier', async () => {
  const S = await quietFight((battleState) => {
    battleState.board = deadBoardWithASpareMatch();
    // The bottom row but for its fourth gem, which waits one row up, and two more up the first column.
    for (const col of [0, 1, 2, 4, 5, 6]) battleState.board[cellAt(5, col)] = FIRE;
    for (const cell of [cellAt(4, 3), cellAt(4, 0), cellAt(3, 0)]) battleState.board[cell] = FIRE;
  });

  battle.trySwap(cellAt(4, 3), cellAt(5, 3));
  await endQuietly(S);

  assert.deepEqual(told('powerGemsMade')[0].made, [{ cell: cellAt(5, 3), tier: TIER_NUMERALS.length - 1 }]);
});

test('a power gem caught in a match sends its colour at every foe, and adds its tier to the combo', async () => {
  const tier = 2;
  const S = await quietFight(layTwoMatchesToMake, ['goblin', 'goblin', 'goblin']);
  const health = S.foes.map((foe) => foe.hp);
  S.pw[cellAt(5, 0)] = tier;

  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...DARK_SWAP);
  await endQuietly(S);

  const sweep = lastTold('heroSweeps');
  assert.equal(sweep.slot, slotOfColour(S, FIRE));
  assert.deepEqual(sweep.hits.map((hit) => hit.foeIndex), [0, 1, 2]);
  assert.ok(S.foes.every((foe, index) => foe.hp < health[index]));
  assert.deepEqual(told('heroAttacks').map((hit) => hit.element), [DARK]);
  assert.deepEqual(lastTold('powerGemsSpent').spent, [{ cell: cellAt(5, 0), tier, colour: FIRE }]);
  assert.equal(lastTold('powerGemsSpent').pair, null);
  assert.equal(lastTold('cascadeOver').combo, 2 + tier);
  assert.equal(S.pw[cellAt(5, 0)], 0);
});

// Two power gems that touch in the middle of the board, of colours nothing else in the layout matches, beside the
// two matches there are to make.
const WATER = 1,
  NATURE = 2;
const PAIR_SWAP = [cellAt(3, 3), cellAt(3, 4)];
function layAPowerPairAndTwoMatches(S) {
  layTwoMatchesToMake(S);
  PAIR_SWAP.forEach((cell, k) => {
    S.board[cell] = [WATER, NATURE][k];
    S.pw[cell] = [1, 3][k];
  });
}
const cellsOfColours = (S, ...colours) => S.board.flatMap((colour, cell) => (colours.includes(colour) ? [cell] : []));
const inOrder = (cells) => [...cells].sort((a, b) => a - b);

test('two power gems that touch may be swapped as the first move: both colours light up and the run goes on', async () => {
  const S = await quietFight(layAPowerPairAndTwoMatches);

  battle.trySwap(...PAIR_SWAP);

  assert.equal(S.phase, 'run');
  assert.equal(S.turns, 1);
  assert.equal(lastTold('turnTimeLeft').leftMs, COMBO_MS);
  assert.deepEqual(inOrder(S.run.matched), cellsOfColours(S, WATER, NATURE));
  assert.deepEqual(inOrder(lastTold('groupsGrew').cells), cellsOfColours(S, WATER, NATURE));
  assert.equal(lastTold('groupsGrew').combo, 1 + 1 + 3);
  assert.deepEqual(inOrder(lastTold('groupsGrew').pair), inOrder(PAIR_SWAP));
  assert.equal(told('gemsCleared').length, 0);
});

test('what is matched after two power gems were swapped plays out together with their blast', async () => {
  const S = await quietFight(layAPowerPairAndTwoMatches, ['goblin', 'goblin']);
  disarm(S);

  battle.trySwap(...PAIR_SWAP);
  battle.trySwap(...FIRE_SWAP);
  assert.equal(lastTold('groupsGrew').pair, null);
  const lit = inOrder(S.run.matched);
  assert.ok(lit.length > cellsOfColours(S, WATER, NATURE).length);
  await endQuietly(S);

  assert.deepEqual(inOrder(told('gemsCleared')[0].cells.map((gem) => gem.cell)), lit);
  assert.deepEqual(told('heroSweeps').map((sweep) => sweep.element).sort(), [WATER, NATURE]);
  assert.ok(told('heroSweeps').every((sweep) => sweep.hits.length === 2));
  assert.deepEqual(told('heroAttacks').map((hit) => hit.element), [FIRE]);
  assert.equal(told('cascadeOver')[0].combo, 1 + 1 + 3 + 1);
  assert.deepEqual(inOrder(lastTold('powerGemsSpent').pair), inOrder(PAIR_SWAP));
  assert.equal(S.turns, 1);
  assert.equal(S.phase, 'player');
});

test('two power gems swapped in the middle of a run buy a little time, like any other good swap', async () => {
  await quietFight(layAPowerPairAndTwoMatches);
  battle.trySwap(...FIRE_SWAP);
  clock.advance(COMBO_MS - EXTRA_MS);
  const leftBefore = lastTold('turnTimeLeft').leftMs;

  battle.trySwap(...PAIR_SWAP);
  clock.advance(0);

  assert.equal(lastTold('turnTimeLeft').leftMs, leftBefore + EXTRA_MS);
  assert.equal(lastTold('groupsGrew').combo, 1 + 1 + 1 + 3);
});

test('after two power gems were swapped, a swap that matches nothing still ends the run with all it had', async () => {
  const S = await quietFight(layAPowerPairAndTwoMatches);
  disarm(S);
  battle.trySwap(...PAIR_SWAP);
  // Two dark gems that touch change places with nothing to gain.
  const idle = [cellAt(0, 0), cellAt(0, 1)];
  queueQuietRefill(S, [...S.run.matched]);

  await battle.trySwap(...idle);

  assert.equal(lastTold('runEnds').reason, 'swapMatchedNothing');
  assert.deepEqual(told('heroSweeps').map((sweep) => sweep.element).sort(), [WATER, NATURE]);
});

test('a group whose colour two power gems blast is cleared whole: it leaves no power gem', async () => {
  const S = await quietFight((battleState) => {
    layAGroupOfFiveToMake(battleState);
    PAIR_SWAP.forEach((cell) => {
      battleState.board[cell] = FIRE;
      battleState.pw[cell] = 1;
    });
  });
  disarm(S);
  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...FIFTH_GEM_SWAP);
  assert.equal(lastTold('groupsGrew').powerGems.length, 1);

  battle.trySwap(...PAIR_SWAP);
  assert.deepEqual(lastTold('groupsGrew').powerGems, []);
  await endQuietly(S);

  assert.equal(told('powerGemsMade').length, 0);
  assert.equal(S.pw.some(Boolean), false);
});

test('two pairs of power gems may be swapped in one run, and every colour of both is cleared whole', async () => {
  const LIGHT = 3;
  const second = [cellAt(2, 0), cellAt(3, 0)];
  const S = await quietFight((battleState) => {
    layAGroupOfFiveToMake(battleState);
    const colours = [FIRE, WATER, LIGHT, NATURE];
    [...PAIR_SWAP, ...second].forEach((cell, k) => {
      battleState.board[cell] = colours[k];
      battleState.pw[cell] = 2;
    });
  });
  disarm(S);
  battle.trySwap(...FIRE_SWAP);
  battle.trySwap(...FIFTH_GEM_SWAP);
  const comboBefore = lastTold('groupsGrew').combo;

  battle.trySwap(...PAIR_SWAP);
  battle.trySwap(...second);
  assert.equal(lastTold('groupsGrew').combo, comboBefore + 2 * (1 + 2 + 2));
  assert.deepEqual(lastTold('groupsGrew').powerGems, []);
  await endQuietly(S);

  assert.equal(told('powerGemsMade').length, 0);
  assert.deepEqual(told('heroSweeps').map((sweep) => sweep.element).sort(), [FIRE, WATER, NATURE, LIGHT]);
});

// Four water gems on the bottom row leave its fourth cell free; a fifth waits three cells above it, over two
// fire gems that a swap completes into a column of three. The water gem that falls in makes a row of five.
const FALLING_FIFTH_SWAP = [cellAt(3, 2), cellAt(3, 3)],
  KEPT_OF_THE_FALLEN_FIVE = cellAt(5, 5);
function layAFiveForFallingGems(S) {
  const WATER = 1;
  S.board = deadBoard();
  for (const col of [1, 2, 4, 5]) S.board[cellAt(5, col)] = WATER;
  S.board[cellAt(2, 3)] = WATER;
  for (const cell of [cellAt(5, 3), cellAt(4, 3), cellAt(3, 2)]) S.board[cell] = FIRE;
}

test('a group of five made by falling gems leaves a power gem too', async () => {
  const S = await quietFight(layAFiveForFallingGems);
  disarm(S);

  await battle.trySwap(...FALLING_FIFTH_SWAP);
  await battle.endRun();

  const fallen = told('powerGemsMade')[0].made;
  assert.deepEqual(fallen, [{ cell: KEPT_OF_THE_FALLEN_FIVE, tier: 1 }]);
});

test('a rooted gem that a group keeps as its power gem comes out of its roots', async () => {
  const S = await quietFight(layAFiveForFallingGems);
  disarm(S);
  S.vine[KEPT_OF_THE_FALLEN_FIVE] = 1;

  await battle.trySwap(...FALLING_FIFTH_SWAP);
  await battle.endRun();

  assert.deepEqual(told('rootsBroken').map((broken) => broken.cells), [[KEPT_OF_THE_FALLEN_FIVE]]);
  assert.equal(S.vine.some(Boolean), false);
});

test('a paused run picks up with the time it had left', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  battle.trySwap(...FIRE_SWAP);
  clock.advance(1000);

  battle.pauseTurnTimer();
  clock.advance(60_000);
  await settled();
  assert.equal(S.phase, 'run');
  battle.resumeTurnTimer();

  assert.equal(lastTold('turnTimeLeft').leftMs, COMBO_MS - 1000);
});

test('a swap made while the clock waits keeps the time it earned', async () => {
  await quietFight(layTwoMatchesToMake);
  battle.trySwap(...FIRE_SWAP);
  clock.advance(2000);

  battle.pauseTurnTimer();
  battle.trySwap(...DARK_SWAP);
  battle.resumeTurnTimer();

  assert.equal(lastTold('turnTimeLeft').leftMs, COMBO_MS - 2000 + EXTRA_MS);
});

test('no special is cast while a run is on', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  S.charges[0] = 100;
  battle.trySwap(...FIRE_SWAP);

  await battle.special(0);

  assert.equal(told('heroCasts').length, 0);
  assert.equal(S.charges[0], 100);
});

test('a battle left in the middle of a run stops its clock', async () => {
  const S = await quietFight(layTwoMatchesToMake);
  battle.trySwap(...FIRE_SWAP);

  battle.abandonBattle();
  const ticksToldBefore = told('turnTimeLeft').length;
  clock.advance(COMBO_MS);
  await settled();

  assert.equal(told('turnTimeLeft').length, ticksToldBefore);
  assert.equal(told('runEnds').length, 0);
  assert.equal(S.phase, 'over');
});
