// The rules that need no page: matching, moves, elements, the tower's foes, the chest.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLS, FOES, ROWS } from '../../js/data.js';
import { adv, findMatches, hasMove, newBoard, prng, rollChest, towerFoes } from '../../js/rules.js';

const FIRE = 0, WATER = 1, NATURE = 2, LIGHT = 3, DARK = 4;
const ALWAYS_UNLUCKY = () => 0.999, ALWAYS_LUCKY = () => 0;

// A board on which no gem has an equal neighbour: nothing matches and no swap can match.
function deadBoard() {
  return Array.from({ length: ROWS * COLS }, (_, cell) => 10 + cell);
}

function cellAt(row, col) {
  return row * COLS + col;
}

// The dead board with `colour` laid on the given [row, col] cells.
function boardWith(colour, cells) {
  const board = deadBoard();
  for (const [row, col] of cells) board[cellAt(row, col)] = colour;
  return board;
}

test('three in a row match, two do not', () => {
  const three = findMatches(boardWith(FIRE, [[2, 1], [2, 2], [2, 3]]));
  assert.deepEqual([...three.cells].sort((a, b) => a - b), [cellAt(2, 1), cellAt(2, 2), cellAt(2, 3)]);

  const two = findMatches(boardWith(FIRE, [[2, 1], [2, 2]]));
  assert.equal(two.cells.size, 0);
});

test('three in a column match', () => {
  const match = findMatches(boardWith(WATER, [[1, 4], [2, 4], [3, 4]]));
  assert.deepEqual([...match.cells].sort((a, b) => a - b), [cellAt(1, 4), cellAt(2, 4), cellAt(3, 4)]);
});

test('a diagonal line is not a match', () => {
  assert.equal(findMatches(boardWith(FIRE, [[1, 1], [2, 2], [3, 3]])).cells.size, 0);
});

test('a row and a column sharing a gem are two groups', () => {
  const corner = findMatches(boardWith(NATURE, [[3, 0], [3, 1], [3, 2], [4, 2], [5, 2]]));
  assert.equal(corner.groups.length, 2);
  assert.equal(corner.cells.size, 5);
});

test('a run reports its cells in order and its direction', () => {
  const { runs } = findMatches(boardWith(DARK, [[0, 2], [0, 3], [0, 4], [0, 5]]));
  assert.equal(runs.length, 1);
  assert.deepEqual(runs[0].c, [cellAt(0, 2), cellAt(0, 3), cellAt(0, 4), cellAt(0, 5)]);

  const vertical = findMatches(boardWith(DARK, [[0, 2], [1, 2], [2, 2]])).runs[0];
  assert.notEqual(vertical.d, runs[0].d);
});

test('an emptied cell never counts towards a match', () => {
  const EMPTY = -1;
  assert.equal(findMatches(boardWith(EMPTY, [[2, 1], [2, 2], [2, 3]])).cells.size, 0);
});

test('a board has a move when one swap lines three up, diagonals included', () => {
  assert.equal(hasMove(deadBoard()), false);

  const sideways = boardWith(FIRE, [[2, 1], [2, 2], [3, 3]]);
  assert.equal(hasMove(sideways), true);

  const diagonalOnly = boardWith(LIGHT, [[4, 0], [4, 1], [5, 3]]);
  assert.equal(hasMove(diagonalOnly), true);
});

test('a frozen gem cannot make the move, whichever side of the swap it is on', () => {
  for (const mover of [[3, 3], [1, 3]]) {
    const board = boardWith(FIRE, [[2, 1], [2, 2], mover]);
    const frozen = Array(ROWS * COLS).fill(0);
    assert.equal(hasMove(board, frozen), true);

    frozen[cellAt(...mover)] = 1;
    assert.equal(hasMove(board, frozen), false);
  }
});

test('a new board starts with no match on it and at least one move', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const board = newBoard(prng(seed));
    assert.equal(board.length, ROWS * COLS);
    assert.equal(findMatches(board).cells.size, 0, `seed ${seed}`);
    assert.equal(hasMove(board), true, `seed ${seed}`);
  }
});

test('fire beats nature beats water beats fire, and is weak the other way round', () => {
  for (const [strong, weak] of [[FIRE, NATURE], [NATURE, WATER], [WATER, FIRE]]) {
    assert.ok(adv(strong, weak) > 1, `${strong} against ${weak}`);
    assert.ok(adv(weak, strong) < 1, `${weak} against ${strong}`);
  }
});

test('light and dark beat each other, and neither touches the triangle', () => {
  assert.ok(adv(LIGHT, DARK) > 1);
  assert.ok(adv(DARK, LIGHT) > 1);
  for (const element of [FIRE, WATER, NATURE]) {
    assert.equal(adv(LIGHT, element), 1);
    assert.equal(adv(element, DARK), 1);
  }
});

test('an element is neutral against itself', () => {
  for (const element of [FIRE, WATER, NATURE, LIGHT, DARK]) assert.equal(adv(element, element), 1);
});

test('a tower floor always holds the same foes', () => {
  for (let floor = 1; floor <= 60; floor++) assert.deepEqual(towerFoes(floor), towerFoes(floor), `floor ${floor}`);
});

test('every fifth tower floor ends with a boss, the others have none', () => {
  for (let floor = 1; floor <= 60; floor++) {
    const foes = towerFoes(floor);
    assert.ok(foes.length >= 1);
    const bosses = foes.filter(foe => FOES[foe].boss);
    if (floor % 5 === 0) assert.ok(FOES[foes.at(-1)].boss && bosses.length === 1, `floor ${floor}`);
    else assert.equal(bosses.length, 0, `floor ${floor}`);
  }
});

test('an unlucky chest holds gold and lengthens the dry streak', () => {
  const chest = { dry: 0 };

  const loot = rollChest(chest, 1, 100, ALWAYS_UNLUCKY);

  assert.equal(loot.sh, 0);
  assert.ok(loot.gold > 0);
  assert.equal(chest.dry, 1);
});

test('a lucky chest holds a shard and ends the dry streak', () => {
  const chest = { dry: 3 };

  const loot = rollChest(chest, 1, 100, ALWAYS_LUCKY);

  assert.ok(loot.sh > 0);
  assert.equal(loot.gold, 0);
  assert.equal(chest.dry, 0);
});

test('the worst luck still ends in a shard, after which the streak starts over', () => {
  const chest = { dry: 0 };
  const loots = [];
  do loots.push(rollChest(chest, 1, 100, ALWAYS_UNLUCKY)); while (!loots.at(-1).sh && loots.length < 100);

  assert.ok(loots.at(-1).sh > 0);
  assert.equal(loots.at(-1).lucky, true);
  assert.ok(loots.length > 1);
  assert.equal(rollChest(chest, 1, 100, ALWAYS_UNLUCKY).sh, 0);
});
