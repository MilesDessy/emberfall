// Boards for the node tests, built from the game's own dimensions.
import { COLS, ROWS } from '../../js/data.js';

export const CELL_COUNT = ROWS * COLS;

export function cellAt(row, col) {
  return row * COLS + col;
}

// A board on which no gem has an equal neighbour: nothing matches and no swap can match.
export function deadBoard() {
  return Array.from({ length: CELL_COUNT }, (_, cell) => 10 + cell);
}

// The dead board with `colour` laid on the given [row, col] cells.
export function boardWith(colour, cells) {
  const board = deadBoard();
  for (const [row, col] of cells) board[cellAt(row, col)] = colour;
  return board;
}

// A board with nothing frozen, rooted or powered on it.
export function gridOf(board) {
  const none = () => Array(CELL_COUNT).fill(0);
  return { board, ice: none(), vine: none(), pw: none() };
}

export function rowOf(cell) {
  return Math.floor(cell / COLS);
}

export function colOf(cell) {
  return cell % COLS;
}
