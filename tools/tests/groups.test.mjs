// Groups and power gems: what the matched gems of a turn come to. Pure rules, no battle.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TIER_NUMERALS, TUNING } from '../../js/data.js';
import { findMatches, hasMove, matchedGroups, matchesGrownBy, newGroupCount, planClearing, planGroups, planPowerPair, tierOf } from '../../js/rules.js';
import { CELL_COUNT, boardWith, cellAt, deadBoard, gridOf } from './boards.mjs';

const FIRE = 0, WATER = 1;
const TOP_TIER = TIER_NUMERALS.length - 1;

function rowRun(row, fromCol, length) {
  return Array.from({ length }, (_, k) => [row, fromCol + k]);
}

function columnRun(col, fromRow, length) {
  return Array.from({ length }, (_, k) => [fromRow + k, col]);
}

const cellsOf = (places) => places.map(([row, col]) => cellAt(row, col));
const matchedOn = (board) => findMatches(board).cells;

// A grid with one colour laid on `places`, and what its matches come to.
function planOf(places, { addedOrder = [], powerGems = {} } = {}) {
  const grid = gridOf(boardWith(FIRE, places));
  for (const [cell, tier] of Object.entries(powerGems)) grid.pw[cell] = tier;
  return planGroups(grid, matchedOn(grid.board), addedOrder);
}

test('matched gems of one colour that touch are one group, whatever shape they make', () => {
  const shapes = {
    L: [...rowRun(5, 0, 3), ...columnRun(0, 3, 2)],
    T: [...rowRun(0, 1, 3), ...columnRun(2, 1, 2)],
    H: [...columnRun(1, 0, 3), ...columnRun(3, 0, 3), [1, 2]],
    'two rows, one on the other': [...rowRun(2, 0, 3), ...rowRun(3, 1, 3)],
  };

  for (const [shape, places] of Object.entries(shapes)) {
    const board = boardWith(FIRE, places);
    const groups = matchedGroups(board, matchedOn(board));
    assert.equal(groups.length, 1, shape);
    assert.deepEqual(groups[0].cells, cellsOf(places).sort((a, b) => a - b), shape);
  }
});

test('runs that do not touch, or are not of one colour, are groups of their own', () => {
  const apart = boardWith(FIRE, [...rowRun(0, 0, 3), ...rowRun(2, 0, 3)]);
  const twoColours = boardWith(FIRE, rowRun(0, 0, 3));
  for (const [row, col] of rowRun(1, 0, 3)) twoColours[cellAt(row, col)] = WATER;

  assert.equal(matchedGroups(apart, matchedOn(apart)).length, 2);
  assert.deepEqual(matchedGroups(twoColours, matchedOn(twoColours)).map((group) => group.colour).sort(), [FIRE, WATER]);
});

test('runs that touch only corner to corner are two groups', () => {
  const cornerToCorner = boardWith(FIRE, [...rowRun(0, 0, 3), ...rowRun(1, 3, 3)]);

  assert.equal(matchedGroups(cornerToCorner, matchedOn(cornerToCorner)).length, 2);
});

test('a swap is good when it matches more than was matched, and leaves the board as it was', () => {
  // Two fire gems on the bottom row wait for a third, which stands one row up; two more wait beside them.
  const board = boardWith(FIRE, [[5, 0], [5, 1], [4, 2], [5, 4], [4, 3]]);
  const before = board.slice();

  const first = matchesGrownBy(board, new Set(), cellAt(4, 2), cellAt(5, 2));
  assert.deepEqual([...first].sort((a, b) => a - b), cellsOf(rowRun(5, 0, 3)));
  assert.deepEqual(board, before);

  [board[cellAt(4, 2)], board[cellAt(5, 2)]] = [board[cellAt(5, 2)], board[cellAt(4, 2)]];
  const extended = matchesGrownBy(board, first, cellAt(4, 3), cellAt(5, 3));
  assert.deepEqual([...extended].sort((a, b) => a - b), cellsOf(rowRun(5, 0, 5)));
  assert.equal(matchesGrownBy(board, first, cellAt(0, 0), cellAt(0, 1)), null);
});

test('a swap makes a new group only when what it matches touches nothing matched before', () => {
  // The bottom row: three fire gems at each end, and the gem between them not yet fire.
  const ends = [...rowRun(5, 0, 3), ...rowRun(5, 4, 3)];
  const left = new Set(cellsOf(rowRun(5, 0, 3)));
  const both = new Set(cellsOf(ends));
  const joined = boardWith(FIRE, rowRun(5, 0, 7));
  const longer = boardWith(FIRE, rowRun(5, 0, 4));

  assert.equal(newGroupCount(boardWith(FIRE, ends), new Set(), left), 1);
  assert.equal(newGroupCount(boardWith(FIRE, ends), left, both), 1);
  assert.equal(newGroupCount(joined, both, matchedOn(joined)), 0);
  assert.equal(newGroupCount(longer, left, matchedOn(longer)), 0);
});

test('a group leaves a power gem from five gems on, one tier higher for each gem more, up to the top tier', () => {
  const first = TUNING.powerGemFromSize;

  assert.deepEqual([first - 2, first - 1].map(tierOf), [0, 0]);
  assert.deepEqual([first, first + 1, first + 2, first + 3].map(tierOf), [1, 2, 3, 4]);
  assert.equal(tierOf(first + TOP_TIER - 1), TOP_TIER);
  assert.equal(tierOf(CELL_COUNT), TOP_TIER);
  assert.equal(planOf(rowRun(2, 0, first - 1)).made.size, 0);
});

test('the power gem sits on the last gem the player added to the group, stays on the board and still counts', () => {
  const places = rowRun(2, 0, TUNING.powerGemFromSize);
  const addedOrder = [];
  addedOrder[cellAt(2, 1)] = 1;
  addedOrder[cellAt(2, 3)] = 2;

  const plan = planOf(places, { addedOrder });

  assert.deepEqual([...plan.made], [[cellAt(2, 3), 1]]);
  assert.equal(plan.cleared.has(cellAt(2, 3)), false);
  assert.equal(plan.cleared.size, places.length - 1);
  assert.equal(plan.counts[FIRE], places.length);
});

test('a group no swap made keeps its power gem on its last gem', () => {
  const shape = [...rowRun(1, 0, 3), ...columnRun(0, 2, 2)];

  assert.deepEqual([...planOf(shape).made.keys()], [cellAt(3, 0)]);
});

test('each group adds one to the combo, and a power gem caught in one is spent for its tier', () => {
  const twoGroups = [...rowRun(0, 0, 3), ...rowRun(3, 0, 4)];
  const heldAt = cellAt(3, 1), tier = 3;

  const plain = planOf(twoGroups);
  const withGem = planOf(twoGroups, { powerGems: { [heldAt]: tier } });

  assert.equal(plain.combo, 2);
  assert.deepEqual(plain.spent, []);
  assert.equal(withGem.combo, 2 + tier);
  assert.deepEqual(withGem.spent, [{ cell: heldAt, tier, colour: FIRE }]);
  assert.equal(withGem.cleared.has(heldAt), true);
});

test('two power gems swapped clear every gem of their colours, for one in the combo and their tiers', () => {
  const grid = gridOf(boardWith(FIRE, [[5, 0], [0, 3], [2, 6]]));
  const water = cellsOf([[5, 1], [3, 3]]);
  for (const cell of water) grid.board[cell] = WATER;
  // A dark run stands elsewhere: it is played out as on any other turn.
  const dark = cellsOf(rowRun(1, 0, 3));
  for (const cell of dark) grid.board[cell] = 4;
  grid.pw[cellAt(5, 0)] = 1;
  grid.pw[cellAt(5, 1)] = 2;

  const groupsMadeInTheRun = 1;
  const plan = planPowerPair(grid, new Set(dark), [], cellAt(5, 0), cellAt(5, 1), groupsMadeInTheRun);

  assert.deepEqual([...plan.cleared].sort((a, b) => a - b), [...cellsOf([[5, 0], [0, 3], [2, 6]]), ...water, ...dark].sort((a, b) => a - b));
  assert.equal(plan.combo, 1 + 1 + 2 + groupsMadeInTheRun);
  assert.deepEqual(plan.spent.map((gem) => gem.colour).sort(), [FIRE, WATER]);
  assert.deepEqual([plan.counts[FIRE], plan.counts[WATER], plan.counts[4]], [3, 2, 3]);
});

test('gems cleared outright count for their colour, and a power gem among them is spent', () => {
  const grid = gridOf(boardWith(WATER, [[0, 0], [4, 4]]));
  grid.pw[cellAt(4, 4)] = 2;

  const plan = planClearing(grid, cellsOf([[0, 0], [4, 4]]));

  assert.equal(plan.counts[WATER], 2);
  assert.equal(plan.combo, 2);
  assert.equal(plan.made.size, 0);
});

test('two power gems that touch are a move on a board where nothing else matches, unless one is held', () => {
  const board = deadBoard();
  const powerGems = Array(CELL_COUNT).fill(0);
  powerGems[cellAt(2, 2)] = 1;
  powerGems[cellAt(2, 3)] = 1;
  const held = Array(CELL_COUNT).fill(0);
  held[cellAt(2, 3)] = 1;

  assert.equal(hasMove(board), false);
  assert.equal(hasMove(board, [], powerGems), true);
  assert.equal(hasMove(board, held, powerGems), false);
});
