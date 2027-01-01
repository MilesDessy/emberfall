// What a match does to the board: power gems made and fired, roots broken, gems falling in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLS, POWER, ROWS, TUNING } from '../../js/data.js';
import {
  brokenRoots, clearCell, collapse, findMatches, firePowerGems, pickPowerGems, planClear, swapCells,
} from '../../js/rules.js';
import { CELL_COUNT, boardWith, cellAt, colOf, deadBoard, gridOf, rowOf } from './boards.mjs';

const FIRE = 0, WATER = 1;
const NO_POWER_GEMS = Array(CELL_COUNT).fill(0);

function rowRun(row, fromCol, length) {
  return Array.from({ length }, (_, k) => [row, fromCol + k]);
}

function columnRun(col, fromRow, length) {
  return Array.from({ length }, (_, k) => [fromRow + k, col]);
}

function runsOn(cells) {
  return findMatches(boardWith(FIRE, cells)).runs;
}

function sorted(cells) {
  return [...cells].sort((a, b) => a - b);
}

test('a run of three leaves no power gem', () => {
  assert.equal(pickPowerGems(runsOn(rowRun(2, 1, 3)), NO_POWER_GEMS, null).size, 0);
});

test('a long run nobody moved into keeps its power gem inside the run', () => {
  const run = rowRun(ROWS - 1, 0, TUNING.lineGemRunLength);

  const made = pickPowerGems(runsOn(run), NO_POWER_GEMS, null);

  assert.equal(made.size, 1);
  const [cell] = made.keys();
  assert.ok(run.some(([row, col]) => cellAt(row, col) === cell));
});

test('the power gem sits on the gem the player moved into the run', () => {
  const run = rowRun(3, 1, TUNING.lineGemRunLength);
  const moved = cellAt(3, 1), partner = cellAt(2, 1);

  const made = pickPowerGems(runsOn(run), NO_POWER_GEMS, [partner, moved]);

  assert.deepEqual([...made.keys()], [moved]);
});

test('a row run, a column run and a longer run leave three different power gems', () => {
  const [rowGem] = pickPowerGems(runsOn(rowRun(0, 0, TUNING.lineGemRunLength)), NO_POWER_GEMS, null).values();
  const [columnGem] = pickPowerGems(runsOn(columnRun(0, 0, TUNING.lineGemRunLength)), NO_POWER_GEMS, null).values();
  const [longGem] = pickPowerGems(runsOn(rowRun(0, 0, TUNING.prismRunLength)), NO_POWER_GEMS, null).values();

  assert.equal(rowGem, POWER.row);
  assert.equal(columnGem, POWER.column);
  assert.equal(longGem, POWER.prism);
});

test('a new power gem never replaces one already on the board', () => {
  const run = rowRun(1, 0, TUNING.lineGemRunLength);
  const taken = cellAt(1, 2);
  const powerGems = NO_POWER_GEMS.slice();
  powerGems[taken] = POWER.column;

  const made = pickPowerGems(runsOn(run), powerGems, [taken]);

  assert.equal(made.size, 1);
  assert.ok(!made.has(taken));
});

test('a row gem sweeps its row and a column gem its column', () => {
  const board = deadBoard();
  const gem = cellAt(2, 3);
  const asRow = NO_POWER_GEMS.slice(), asColumn = NO_POWER_GEMS.slice();
  asRow[gem] = POWER.row;
  asColumn[gem] = POWER.column;

  const row = firePowerGems(board, asRow, new Set([gem]));
  const column = firePowerGems(board, asColumn, new Set([gem]));

  assert.equal(row.cleared.size, COLS);
  assert.ok([...row.cleared].every((cell) => rowOf(cell) === 2));
  assert.equal(column.cleared.size, ROWS);
  assert.ok([...column.cleared].every((cell) => colOf(cell) === 3));
});

test('a prism sweeps every gem of its colour and nothing else', () => {
  const water = [[0, 0], [2, 5], [5, 1], [4, 4]];
  const board = boardWith(WATER, water);
  const powerGems = NO_POWER_GEMS.slice();
  powerGems[cellAt(0, 0)] = POWER.prism;

  const { cleared } = firePowerGems(board, powerGems, new Set([cellAt(0, 0)]));

  assert.deepEqual(sorted(cleared), sorted(water.map(([row, col]) => cellAt(row, col))));
});

test('a power gem reached by another goes off too', () => {
  const board = deadBoard();
  const powerGems = NO_POWER_GEMS.slice();
  const first = cellAt(2, 1), second = cellAt(2, 5);
  powerGems[first] = POWER.row;
  powerGems[second] = POWER.column;

  const { cleared, fired } = firePowerGems(board, powerGems, new Set([first]));

  assert.deepEqual(sorted(fired.map((gem) => gem.cell)), [first, second]);
  assert.equal(cleared.size, COLS + ROWS - 1);
});

test('a gem a power gem reached counts for half, a matched gem for one', () => {
  const grid = gridOf(boardWith(FIRE, rowRun(2, 0, 3)));
  grid.board[cellAt(2, 6)] = WATER;
  grid.pw[cellAt(2, 0)] = POWER.row;

  const step = planClear(grid, findMatches(grid.board), null);

  assert.equal(step.counts[FIRE], 3);
  assert.equal(step.counts[WATER], 0.5);
  assert.ok(step.reached.has(cellAt(2, 6)));
});

test('the gem a new power gem is made from stays on the board and still counts', () => {
  const grid = gridOf(boardWith(FIRE, rowRun(4, 1, TUNING.lineGemRunLength)));

  const step = planClear(grid, findMatches(grid.board), null);

  const [kept] = step.made.keys();
  assert.equal(step.cleared.size, TUNING.lineGemRunLength - 1);
  assert.ok(!step.cleared.has(kept));
  assert.equal(step.counts[FIRE], TUNING.lineGemRunLength);
});

test('roots beside a cleared gem snap; roots further off, or cleared themselves, do not', () => {
  const cleared = new Set([cellAt(2, 2), cellAt(2, 3)]);
  const vine = Array(CELL_COUNT).fill(0);
  const beside = cellAt(1, 2), diagonal = cellAt(1, 1), farAway = cellAt(5, 6);
  for (const cell of [beside, diagonal, farAway, cellAt(2, 3)]) vine[cell] = 1;

  assert.deepEqual(brokenRoots(cleared, vine), [beside]);
});

test('gems fall into the gaps with what they carry, and new gems fill the column from the top', () => {
  const grid = gridOf(deadBoard());
  const col = 3;
  const frozenGem = grid.board[cellAt(0, col)], powerGem = grid.board[cellAt(1, col)];
  grid.ice[cellAt(0, col)] = 2;
  grid.pw[cellAt(1, col)] = POWER.row;
  for (const row of [2, 3, 4]) clearCell(grid, cellAt(row, col));
  let asked = 0;

  const { moves, spawned } = collapse(grid, () => { asked++; return WATER; });

  assert.equal(grid.board[cellAt(3, col)], frozenGem);
  assert.equal(grid.ice[cellAt(3, col)], 2);
  assert.equal(grid.board[cellAt(4, col)], powerGem);
  assert.equal(grid.pw[cellAt(4, col)], POWER.row);
  assert.deepEqual(moves, [
    { from: cellAt(1, col), to: cellAt(4, col) },
    { from: cellAt(0, col), to: cellAt(3, col) },
  ]);
  assert.equal(asked, 3);
  assert.deepEqual(sorted(spawned.map((gem) => gem.cell)), [cellAt(0, col), cellAt(1, col), cellAt(2, col)]);
  for (const { cell, colour } of spawned) {
    assert.equal(grid.board[cell], WATER);
    assert.equal(colour, WATER);
    assert.equal(grid.ice[cell] + grid.pw[cell] + grid.vine[cell], 0);
  }
  assert.ok(grid.board.every((colour) => colour >= 0));
});

test('new gems start above the board, the lowest of them nearest to it', () => {
  const grid = gridOf(deadBoard());
  for (const row of [0, 1]) clearCell(grid, cellAt(row, 0));

  const { spawned } = collapse(grid, () => FIRE);

  const byCell = new Map(spawned.map((gem) => [gem.cell, gem.rowsAbove]));
  assert.ok(byCell.get(cellAt(1, 0)) < byCell.get(cellAt(0, 0)));
  assert.ok(byCell.get(cellAt(1, 0)) >= 1);
});

test('swapping two cells swaps everything they hold', () => {
  const grid = gridOf(deadBoard());
  const a = cellAt(1, 1), b = cellAt(1, 2);
  const [gemA, gemB] = [grid.board[a], grid.board[b]];
  grid.ice[a] = 2;
  grid.vine[b] = 1;
  grid.pw[b] = POWER.prism;

  swapCells(grid, a, b);

  assert.deepEqual([grid.board[a], grid.board[b]], [gemB, gemA]);
  assert.deepEqual([grid.ice[a], grid.ice[b]], [0, 2]);
  assert.deepEqual([grid.vine[a], grid.vine[b]], [1, 0]);
  assert.deepEqual([grid.pw[a], grid.pw[b]], [POWER.prism, 0]);
});
