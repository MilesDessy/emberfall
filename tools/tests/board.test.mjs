// What clearing gems does to the board: roots broken, gems falling in, and what a gem carries with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brokenRoots, clearCell, collapse, swapCells } from '../../js/rules.js';
import { CELL_COUNT, cellAt, deadBoard, gridOf } from './boards.mjs';

const FIRE = 0, WATER = 1;
const sorted = (cells) => [...cells].sort((a, b) => a - b);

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
  grid.pw[cellAt(1, col)] = 1;
  for (const row of [2, 3, 4]) clearCell(grid, cellAt(row, col));
  let asked = 0;

  const { moves, spawned } = collapse(grid, () => { asked++; return WATER; });

  assert.equal(grid.board[cellAt(3, col)], frozenGem);
  assert.equal(grid.ice[cellAt(3, col)], 2);
  assert.equal(grid.board[cellAt(4, col)], powerGem);
  assert.equal(grid.pw[cellAt(4, col)], 1);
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
  grid.pw[b] = 3;

  swapCells(grid, a, b);

  assert.deepEqual([grid.board[a], grid.board[b]], [gemB, gemA]);
  assert.deepEqual([grid.ice[a], grid.ice[b]], [0, 2]);
  assert.deepEqual([grid.vine[a], grid.vine[b]], [1, 0]);
  assert.deepEqual([grid.pw[a], grid.pw[b]], [3, 0]);
});
