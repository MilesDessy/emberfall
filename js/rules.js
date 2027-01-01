import { CHAPTERS, COLS, FOES, HEROES, POWER, ROLE, ROWS, STAGES, TEAM_SIZE, TPOOL, TUNING } from './data.js';
/* ---------- board ---------- */
function adv(a, d) {
  if (
    (a === 0 && d === 2) ||
    (a === 2 && d === 1) ||
    (a === 1 && d === 0) ||
    (a === 3 && d === 4) ||
    (a === 4 && d === 3)
  )
    return TUNING.strongHitMultiplier;
  if ((d === 0 && a === 2) || (d === 2 && a === 1) || (d === 1 && a === 0)) return TUNING.weakHitMultiplier;
  return 1;
}
function findMatches(b) {
  const cells = new Set(),
    groups = [],
    runs = [];
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const t = b[r * COLS + c];
      let e = c + 1;
      while (e < COLS && b[r * COLS + e] === t) e++;
      if (t >= 0 && e - c >= 3) {
        groups.push(e - c);
        const rc = [];
        for (let k = c; k < e; k++) {
          cells.add(r * COLS + k);
          rc.push(r * COLS + k);
        }
        runs.push({ c: rc, d: 'h' });
      }
      c = e;
    }
  }
  for (let c = 0; c < COLS; c++) {
    let r = 0;
    while (r < ROWS) {
      const t = b[r * COLS + c];
      let e = r + 1;
      while (e < ROWS && b[e * COLS + c] === t) e++;
      if (t >= 0 && e - r >= 3) {
        groups.push(e - r);
        const rc = [];
        for (let k = r; k < e; k++) {
          cells.add(k * COLS + c);
          rc.push(k * COLS + c);
        }
        runs.push({ c: rc, d: 'v' });
      }
      r = e;
    }
  }
  return { cells, groups, runs };
}
function hasMove(b, ice) {
  const x = b.slice();
  for (let i = 0; i < x.length; i++) {
    if (ice && ice[i]) continue;
    const r = (i / COLS) | 0,
      c = i % COLS;
    for (const j of [
      c < COLS - 1 ? i + 1 : -1,
      r < ROWS - 1 ? i + COLS : -1,
      r < ROWS - 1 && c < COLS - 1 ? i + COLS + 1 : -1,
      r < ROWS - 1 && c > 0 ? i + COLS - 1 : -1,
    ]) {
      if (j < 0 || (ice && ice[j])) continue;
      [x[i], x[j]] = [x[j], x[i]];
      const ok = findMatches(x).cells.size > 0;
      [x[i], x[j]] = [x[j], x[i]];
      if (ok) return true;
    }
  }
  return false;
}
function newBoard(random) {
  let b;
  do {
    b = [];
    for (let i = 0; i < ROWS * COLS; i++) {
      const r = (i / COLS) | 0,
        c = i % COLS;
      let t;
      do {
        t = (random() * 5) | 0;
      } while ((c >= 2 && b[i - 1] === t && b[i - 2] === t) || (r >= 2 && b[i - COLS] === t && b[i - 2 * COLS] === t));
      b.push(t);
    }
  } while (!hasMove(b));
  return b;
}
/* A grid is the four arrays a battle keeps side by side, one entry a cell: board (colour, -1 when empty),
   ice (turns left frozen), vine (rooted or not) and pw (power gem kind). These three keep them in step. */
function clearCell(grid, cell) {
  grid.board[cell] = -1;
  grid.ice[cell] = 0;
  grid.pw[cell] = 0;
  grid.vine[cell] = 0;
}
function moveCell(grid, from, to) {
  for (const layer of [grid.board, grid.ice, grid.pw, grid.vine]) layer[to] = layer[from];
  clearCell(grid, from);
}
function swapCells(grid, a, b) {
  for (const layer of [grid.board, grid.ice, grid.pw, grid.vine]) [layer[a], layer[b]] = [layer[b], layer[a]];
}
const rowCells = (cell) => Array.from({ length: COLS }, (_, col) => ((cell / COLS) | 0) * COLS + col);
const columnCells = (cell) => Array.from({ length: ROWS }, (_, row) => row * COLS + (cell % COLS));
const sameColourCells = (board, cell) => board.flatMap((colour, other) => (colour === board[cell] ? [other] : []));
function sideNeighbours(cell) {
  const row = (cell / COLS) | 0,
    col = cell % COLS,
    out = [];
  if (col > 0) out.push(cell - 1);
  if (col < COLS - 1) out.push(cell + 1);
  if (row > 0) out.push(cell - COLS);
  if (row < ROWS - 1) out.push(cell + COLS);
  return out;
}
function powerGemKind(run) {
  if (run.c.length >= TUNING.prismRunLength) return POWER.prism;
  return run.d === 'h' ? POWER.row : POWER.column;
}
/* A long run leaves a power gem behind: on the cell the player moved when the run holds one (`movedCells`),
   otherwise in the middle of the run. Returns a Map of cell -> kind. */
function pickPowerGems(runs, powerGems, movedCells) {
  const made = new Map();
  for (const run of runs) {
    if (run.c.length < TUNING.lineGemRunLength) continue;
    const free = run.c.filter((cell) => !powerGems[cell] && !made.has(cell));
    if (!free.length) continue;
    const moved = movedCells ? free.find((cell) => movedCells.includes(cell)) : undefined;
    made.set(moved ?? free[free.length >> 1], powerGemKind(run));
  }
  return made;
}
function sweptBy(board, cell, kind) {
  if (kind === POWER.row) return rowCells(cell);
  if (kind === POWER.column) return columnCells(cell);
  return sameColourCells(board, cell);
}
/* Every power gem among the matched cells goes off, and so does any other it reaches. Returns the gems that
   fired, with the cells each swept, and the cells cleared only because a power gem reached them. */
function firePowerGems(board, powerGems, matchedCells) {
  const cleared = new Set(matchedCells),
    reached = new Set(),
    fired = [],
    hasFired = new Set(),
    waiting = [...matchedCells].filter((cell) => powerGems[cell]);
  while (waiting.length) {
    const cell = waiting.pop();
    if (hasFired.has(cell)) continue;
    hasFired.add(cell);
    const swept = sweptBy(board, cell, powerGems[cell]);
    fired.push({ cell, kind: powerGems[cell], swept });
    for (const other of swept.filter((c) => !cleared.has(c))) {
      cleared.add(other);
      reached.add(other);
      if (powerGems[other]) waiting.push(other);
    }
  }
  return { cleared, reached, fired };
}
/* What one pass over the board clears. A gem a power gem reached counts for half; the gem a new power gem is
   made from stays on the board and counts for one. */
function planClear(grid, matches, movedCells) {
  const made = pickPowerGems(matches.runs, grid.pw, movedCells),
    { cleared, reached, fired } = firePowerGems(grid.board, grid.pw, matches.cells),
    counts = [0, 0, 0, 0, 0];
  for (const cell of made.keys()) {
    cleared.delete(cell);
    counts[grid.board[cell]]++;
  }
  for (const cell of cleared) counts[grid.board[cell]] += reached.has(cell) ? 0.5 : 1;
  return { made, fired, cleared, reached, counts };
}
/* `count` of the candidates, picked at random. */
function drawCells(candidates, count, random) {
  const pool = candidates.slice();
  for (let last = pool.length - 1; last > 0; last--) {
    const other = (random() * (last + 1)) | 0;
    [pool[last], pool[other]] = [pool[other], pool[last]];
  }
  return pool.slice(0, count);
}
/* The move a foe makes next: the next one of its pattern, or a plain attack if it has none. */
function foeMoveKey(foe) {
  const pattern = FOES[foe.k].pat;
  return pattern ? pattern[foe.pi % pattern.length] : 'attack';
}
/* Roots snap when a gem beside them is cleared. */
function brokenRoots(clearedCells, vine) {
  const broken = new Set();
  for (const cell of clearedCells)
    for (const beside of sideNeighbours(cell)) if (vine[beside] && !clearedCells.has(beside)) broken.add(beside);
  return [...broken];
}
/* Gems fall into the gaps and `nextColour()` fills each column from the top. Returns every fall, lowest gem
   first in each column, and the new gems with how far above the board each one starts. */
function collapse(grid, nextColour) {
  const moves = [],
    spawned = [];
  for (let col = 0; col < COLS; col++) {
    let gapRow = ROWS - 1;
    for (let row = ROWS - 1; row >= 0; row--) {
      const cell = row * COLS + col;
      if (grid.board[cell] < 0) continue;
      if (gapRow !== row) {
        moveCell(grid, cell, gapRow * COLS + col);
        moves.push({ from: cell, to: gapRow * COLS + col });
      }
      gapRow--;
    }
    for (let row = gapRow, rowsAbove = 1; row >= 0; row--, rowsAbove++) {
      const cell = row * COLS + col;
      clearCell(grid, cell);
      grid.board[cell] = nextColour();
      spawned.push({ cell, colour: grid.board[cell], rowsAbove });
    }
  }
  return { moves, spawned };
}
const lvMult = (save, i) =>
  (1 + TUNING.levelStatStepFraction * (save.heroes[i].lv - 1)) *
  (save.heroes[i].ev ? TUNING.ultimateStatMultiplier : 1);
const heroAtk = (save, i) => Math.round(HEROES[i].atk * lvMult(save, i));
const heroHp = (save, i) => Math.round(HEROES[i].hp * lvMult(save, i));
const maxLv = (save, i) => (save.heroes[i].ev ? TUNING.ultimateLevelCap : TUNING.levelCap);
const upCost = (lv) => Math.round(TUNING.levelCostGold * lv ** TUNING.levelCostExponent);
const own = (save, i) => !!(save.heroes[i] && save.heroes[i].own);
function planAll(save) {
  const lv = save.heroes.map((h) => h.lv),
    gains = HEROES.map(() => 0);
  let gold = save.gold,
    spent = 0,
    n = 0;
  for (const pool of [save.team, HEROES.map((_, i) => i)]) {
    for (;;) {
      let b = -1;
      for (const i of pool) {
        if (!own(save, i) || lv[i] >= maxLv(save, i)) continue;
        if (b < 0 || lv[i] < lv[b] || (lv[i] === lv[b] && upCost(lv[i]) < upCost(lv[b]))) b = i;
      }
      if (b < 0) break;
      const c = upCost(lv[b]);
      if (c > gold) break;
      gold -= c;
      spent += c;
      lv[b]++;
      gains[b]++;
      n++;
    }
  }
  return { lv, gains, spent, n };
}
function planOne(save, i) {
  let lv = save.heroes[i].lv,
    g = save.gold,
    c = 0,
    n = 0;
  while (lv < maxLv(save, i) && upCost(lv) <= g) {
    g -= upCost(lv);
    c += upCost(lv);
    lv++;
    n++;
  }
  return { n, c, lv };
}
const unlocked = (save, i) => i === 0 || save.stages[i - 1].c > 0 || save.stages[i].c > 0;
const chUnlocked = (save, c) => unlocked(save, CHAPTERS[c].a);
const towerOpen = (save) => save.stages[CHAPTERS[0].b - 1].c > 0;
const spDesc = (i, ev) => HEROES[i].d(HEROES[i].px[ev ? 1 : 0]);
const chOf = (i) => STAGES[i].ch | 0;
const stageGold = (i) => {
  const C = CHAPTERS[chOf(i)];
  return C.g0 + C.gk * (i - C.a);
};
const stageShards = (i) => STAGES[i].fs || (STAGES[i].boss ? TUNING.bossFirstClearShards : 1);
const role = (i) => ROLE[HEROES[i].k];
const beatBy = (e) => [0, 1, 2, 3, 4].find((a) => adv(a, e) > 1);
const avgAdv = (i, els) => els.reduce((s, e) => s + adv(HEROES[i].e, e), 0) / els.length;
const avgHurt = (i, els) => els.reduce((s, e) => s + adv(e, HEROES[i].e), 0) / els.length;
function goalFoes(save) {
  for (let c = 0; c < CHAPTERS.length; c++) {
    const C = CHAPTERS[c];
    if (!chUnlocked(save, c)) break;
    if (save.stages.slice(C.a, C.b).some((x) => !x.c))
      return {
        name: C.n,
        keys: STAGES.slice(C.a, C.b).flatMap((s) => s.w.flat().flatMap((f) => (FOES[f].boss ? [f, f, f] : [f]))),
      };
  }
  return { name: 'the Endless Tower', keys: [...TPOOL, 'wyrm', 'wyrm', 'lich', 'lich'] };
}
function cfgFoes(cfg) {
  return cfg.mode === 'tower' ? towerFoes(cfg.floor) : STAGES[cfg.stage].w.flat();
}
function suggest(save, keys) {
  const els = keys.map((k) => FOES[k].e),
    avg = (f) => els.reduce((s, e) => s + f(e), 0) / els.length;
  const base = (i) =>
    (heroAtk(save, i) * avg((e) => adv(HEROES[i].e, e))) / avg((e) => adv(e, HEROES[i].e)) + heroHp(save, i) * 0.12;
  const left = HEROES.map((_, i) => i).filter((i) => own(save, i)),
    out = [],
    used = [0, 0, 0, 0, 0];
  while (out.length < TEAM_SIZE && left.length) {
    let b = 0;
    const sc = (i) => base(i) * (used[HEROES[i].e] ? 0.7 : 1);
    for (let k = 1; k < left.length; k++) if (sc(left[k]) > sc(left[b])) b = k;
    const i = left.splice(b, 1)[0];
    out.push(i);
    used[HEROES[i].e]++;
  }
  return out;
}
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const towerM = (n) =>
  +(TUNING.towerFirstFloorDifficulty * TUNING.towerDifficultyGrowthMultiplier ** (n - 1)).toFixed(3);
function towerFoes(n) {
  const r = prng(n * 7919 + 17),
    tier = Math.min(TPOOL.length, 3 + ((n / 3) | 0)),
    pick = () => TPOOL[(r() * tier) | 0];
  if (n % TUNING.towerMilestoneFloors === 0) {
    const boss = ['wyrm', 'lich', 'treant'][(n / TUNING.towerMilestoneFloors - 1) % 3];
    return n >= 15 ? [pick(), boss] : [boss];
  }
  const cnt = Math.min(3, (n < 3 ? 1 : n < 9 ? 2 : 3) + (n >= 3 && r() < 0.25 ? 1 : 0));
  return Array.from({ length: cnt }, pick);
}
function towerCfg(n, hpFrac, ch, carry) {
  return {
    mode: 'tower',
    floor: n,
    name: 'Endless Tower',
    waves: [towerFoes(n)],
    m: towerM(n),
    bg: 2,
    hpFrac,
    ch,
    carry,
  };
}
/* A climb can restart on the floor after the last milestone it passed. */
const towerCheckpoint = (bestFloor) => {
  const every = TUNING.towerMilestoneFloors;
  return bestFloor >= every ? Math.floor(bestFloor / every) * every + 1 : 0;
};
const starsFor = (healthFraction) =>
  healthFraction >= TUNING.threeStarHealthFraction ? 3 : healthFraction >= TUNING.twoStarHealthFraction ? 2 : 1;
const msGold = (n) => TUNING.towerMilestoneGoldPerFloor * n,
  msShards = (n) => TUNING.towerMilestoneShards + ((n / TUNING.towerFloorsPerExtraMilestoneShard) | 0);
function stageCfg(i) {
  const s = STAGES[i];
  return { mode: 'stage', stage: i, name: s.n, waves: s.w, m: s.m, bg: CHAPTERS[s.ch | 0].bg };
}
/* A chest that held no shard lengthens a dry run; a long enough run guarantees the next shard. */
function rollChest(chest, stars, goldBase, random) {
  const p = TUNING.chestShardChance + TUNING.chestShardChancePerExtraStar * Math.max(0, stars - 1);
  let sh = 0,
    gold = 0,
    lucky = false;
  if (chest.dry >= TUNING.chestDryRunCount || random() < p) {
    lucky = chest.dry >= TUNING.chestDryRunCount;
    sh = random() < TUNING.chestTwoShardChance ? 2 : 1;
    chest.dry = 0;
  } else {
    chest.dry++;
    gold = Math.round(goldBase * (TUNING.chestGoldMinFraction + random() * TUNING.chestGoldSpreadFraction));
  }
  return { sh, gold, lucky };
}
function reward(save, i, stars, random) {
  const sv = save.stages[i],
    first = sv.c === 0;
  let gold = stageGold(i) * (first ? TUNING.firstClearGoldMultiplier : 1),
    shards = 0;
  if (first) shards += stageShards(i);
  if (stars === 3 && sv.s < 3) shards++;
  const chest = rollChest(save.chest, stars, stageGold(i), random);
  sv.c++;
  sv.s = Math.max(sv.s, stars);
  save.gold += gold + chest.gold;
  save.shards += shards + chest.sh;
  return { gold, shards, first, chest };
}
export {
  adv,
  avgAdv,
  avgHurt,
  beatBy,
  brokenRoots,
  cfgFoes,
  chUnlocked,
  clearCell,
  collapse,
  drawCells,
  findMatches,
  firePowerGems,
  foeMoveKey,
  goalFoes,
  hasMove,
  heroAtk,
  heroHp,
  maxLv,
  msGold,
  moveCell,
  msShards,
  newBoard,
  own,
  pickPowerGems,
  planAll,
  planClear,
  planOne,
  prng,
  reward,
  role,
  rollChest,
  spDesc,
  stageCfg,
  stageGold,
  stageShards,
  starsFor,
  suggest,
  swapCells,
  towerCfg,
  towerCheckpoint,
  towerFoes,
  towerOpen,
  unlocked,
  upCost,
};
