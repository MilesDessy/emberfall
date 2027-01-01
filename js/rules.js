import {
  BEATS,
  CHAPTERS,
  COLS,
  ELEMENTS,
  FOES,
  HEROES,
  HERO_IDS,
  POWER,
  ROLE,
  ROWS,
  STAGES,
  TEAM_SIZE,
  TPOOL,
  TUNING,
} from './data.js';

/* ---------- elements ---------- */
function adv(attacker, defender) {
  if (BEATS[attacker] === defender) return TUNING.strongHitMultiplier;
  if (BEATS[defender] === attacker) return TUNING.weakHitMultiplier;
  return 1;
}
const beatBy = (element) => BEATS.indexOf(element);

/* ---------- the board ---------- */
const MATCH_LENGTH = 3;
const rowCells = (cell) => Array.from({ length: COLS }, (_, col) => ((cell / COLS) | 0) * COLS + col);
const columnCells = (cell) => Array.from({ length: ROWS }, (_, row) => row * COLS + (cell % COLS));
const ROW_LINES = Array.from({ length: ROWS }, (_, row) => rowCells(row * COLS)),
  COLUMN_LINES = Array.from({ length: COLS }, (_, col) => columnCells(col));
function runsAlong(board, line, direction) {
  const runs = [];
  for (let start = 0, end; start < line.length; start = end) {
    const colour = board[line[start]];
    end = start + 1;
    while (end < line.length && board[line[end]] === colour) end++;
    if (colour >= 0 && end - start >= MATCH_LENGTH) runs.push({ cells: line.slice(start, end), direction });
  }
  return runs;
}
/* Every run of three or more, rows first. A gem in a row run and a column run belongs to both groups. */
function findMatches(board) {
  const runs = [
    ...ROW_LINES.flatMap((line) => runsAlong(board, line, 'row')),
    ...COLUMN_LINES.flatMap((line) => runsAlong(board, line, 'column')),
  ];
  return { cells: new Set(runs.flatMap((run) => run.cells)), groups: runs.map((run) => run.cells.length), runs };
}
/* The right, lower and two lower-diagonal neighbours: over the whole board, every touching pair once. */
function laterNeighbours(cell) {
  const hasRight = cell % COLS < COLS - 1,
    hasLeft = cell % COLS > 0,
    out = [];
  if (hasRight) out.push(cell + 1);
  if (cell + COLS >= ROWS * COLS) return out;
  out.push(cell + COLS);
  if (hasRight) out.push(cell + COLS + 1);
  if (hasLeft) out.push(cell + COLS - 1);
  return out;
}
function swapMatches(board, a, b) {
  [board[a], board[b]] = [board[b], board[a]];
  const isMatch = findMatches(board).cells.size > 0;
  [board[a], board[b]] = [board[b], board[a]];
  return isMatch;
}
function hasMove(board, isStuck = []) {
  const trial = board.slice();
  return trial.some(
    (_, cell) =>
      !isStuck[cell] && laterNeighbours(cell).some((other) => !isStuck[other] && swapMatches(trial, cell, other)),
  );
}
function wouldMatch(board, cell, colour) {
  const row = (cell / COLS) | 0,
    col = cell % COLS,
    endsRowRun = col >= 2 && board[cell - 1] === colour && board[cell - 2] === colour,
    endsColumnRun = row >= 2 && board[cell - COLS] === colour && board[cell - 2 * COLS] === colour;
  return endsRowRun || endsColumnRun;
}
function newBoard(random) {
  let board;
  do {
    board = [];
    for (let cell = 0; cell < ROWS * COLS; cell++) {
      let colour;
      do colour = (random() * ELEMENTS.length) | 0;
      while (wouldMatch(board, cell, colour));
      board.push(colour);
    }
  } while (!hasMove(board));
  return board;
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
  if (run.cells.length >= TUNING.prismRunLength) return POWER.prism;
  return run.direction === 'row' ? POWER.row : POWER.column;
}
/* A long run leaves a power gem behind: on the cell the player moved when the run holds one (`movedCells`),
   otherwise in the middle of the run. Returns a Map of cell -> kind. */
function pickPowerGems(runs, powerGems, movedCells) {
  const made = new Map();
  for (const run of runs) {
    if (run.cells.length < TUNING.lineGemRunLength) continue;
    const free = run.cells.filter((cell) => !powerGems[cell] && !made.has(cell));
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
    counts = ELEMENTS.map(() => 0);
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

/* ---------- foes ---------- */
/* The move a foe makes next: the next one of its pattern, or a plain attack if it has none. */
function foeMoveKey(foe) {
  const pattern = FOES[foe.key].pattern;
  return pattern ? pattern[foe.patternIndex % pattern.length] : 'attack';
}
/* A boss weighs as much as three ordinary foes when a team is judged against a list of them. */
const weightedByBoss = (foeKeys) => foeKeys.flatMap((k) => (FOES[k].isBoss ? [k, k, k] : [k]));

/* ---------- heroes: stats, levels, recruiting ---------- */
const lvMult = (save, i) =>
  (1 + TUNING.levelStatStepFraction * (save.heroes[i].lv - 1)) *
  (save.heroes[i].ev ? TUNING.ultimateStatMultiplier : 1);
const heroAtk = (save, i) => Math.round(HEROES[i].atk * lvMult(save, i));
const heroHp = (save, i) => Math.round(HEROES[i].hp * lvMult(save, i));
const maxLv = (save, i) => (save.heroes[i].ev ? TUNING.ultimateLevelCap : TUNING.levelCap);
const upCost = (lv) => Math.round(TUNING.levelCostGold * lv ** TUNING.levelCostExponent);
const own = (save, i) => !!(save.heroes[i] && save.heroes[i].own);
const ownedHeroes = (save) => HERO_IDS.filter((i) => own(save, i));
const spDesc = (i, ev) => HEROES[i].describe(HEROES[i].specialPower[ev ? 1 : 0]);
const role = (i) => ROLE[HEROES[i].skill];
function lowestLevelHero(save, pool, levels) {
  let lowest = -1;
  for (const i of pool) {
    if (!own(save, i) || levels[i] >= maxLv(save, i)) continue;
    if (lowest < 0 || levels[i] < levels[lowest]) lowest = i;
  }
  return lowest;
}
/* The levels the gold at hand buys when it is spread over the team first, then over every hero, always
   raising the lowest one. */
function planAll(save) {
  const lv = save.heroes.map((h) => h.lv),
    gains = HEROES.map(() => 0);
  let gold = save.gold;
  for (const pool of [save.team, HERO_IDS]) {
    for (
      let i = lowestLevelHero(save, pool, lv);
      i >= 0 && upCost(lv[i]) <= gold;
      i = lowestLevelHero(save, pool, lv)
    ) {
      gold -= upCost(lv[i]);
      lv[i]++;
      gains[i]++;
    }
  }
  return { lv, gains, spent: save.gold - gold, n: gains.reduce((sum, levels) => sum + levels, 0) };
}
function planOne(save, i) {
  let lv = save.heroes[i].lv,
    gold = save.gold;
  while (lv < maxLv(save, i) && upCost(lv) <= gold) gold -= upCost(lv++);
  return { n: lv - save.heroes[i].lv, c: save.gold - gold, lv };
}
/* Each purchase changes the save and says whether it went through. */
function levelUp(save, i) {
  const hero = save.heroes[i],
    cost = upCost(hero.lv);
  if (save.gold < cost || hero.lv >= maxLv(save, i)) return false;
  save.gold -= cost;
  hero.lv++;
  return true;
}
function maxOut(save, i) {
  const plan = planOne(save, i);
  if (!own(save, i) || !plan.n) return false;
  save.gold -= plan.c;
  save.heroes[i].lv = plan.lv;
  return true;
}
function levelUpAll(save) {
  const plan = planAll(save);
  if (!plan.n) return null;
  save.gold -= plan.spent;
  plan.lv.forEach((lv, i) => (save.heroes[i].lv = lv));
  return plan;
}
function recruit(save, i) {
  if (own(save, i) || save.shards < HEROES[i].cost) return false;
  save.shards -= HEROES[i].cost;
  save.heroes[i].own = 1;
  return true;
}
function canEvolve(save, i) {
  const hero = save.heroes[i];
  return hero.lv >= TUNING.levelCap && !hero.ev && save.gold >= TUNING.evolveGold && save.shards >= TUNING.evolveShards;
}
function evolve(save, i) {
  if (!canEvolve(save, i)) return false;
  save.gold -= TUNING.evolveGold;
  save.shards -= TUNING.evolveShards;
  save.heroes[i].ev = 1;
  return true;
}

/* ---------- which heroes suit which foes ---------- */
/* How hard an element hits a list of foe elements on average, and how hard they hit it back. */
const elementAdv = (element, els) => els.reduce((sum, e) => sum + adv(element, e), 0) / els.length;
const elementHurt = (element, els) => els.reduce((sum, e) => sum + adv(e, element), 0) / els.length;
const avgAdv = (i, els) => elementAdv(HEROES[i].e, els);
const avgHurt = (i, els) => elementHurt(HEROES[i].e, els);
function suggest(save, keys) {
  const els = keys.map((k) => FOES[k].e),
    worth = (i) => (heroAtk(save, i) * avgAdv(i, els)) / avgHurt(i, els) + heroHp(save, i) * 0.12,
    left = ownedHeroes(save),
    team = [],
    used = ELEMENTS.map(() => 0);
  /* A second hero of an element already in the team is worth less: its gems are already being used. */
  const score = (i) => worth(i) * (used[HEROES[i].e] ? 0.7 : 1);
  while (team.length < TEAM_SIZE && left.length) {
    const best = left.reduce((top, i) => (score(i) > score(top) ? i : top));
    left.splice(left.indexOf(best), 1);
    team.push(best);
    used[HEROES[best].e]++;
  }
  return team;
}
/* The hero to recruit next, judged against the foes of the player's current goal: the best fighter there,
   with a bonus for bringing a role the player has nobody for. Null once every hero is recruited. */
function recruitAdvice(save) {
  const candidates = HERO_IDS.filter((i) => !own(save, i));
  if (!candidates.length) return null;
  const goal = goalFoes(save),
    els = goal.keys.map((k) => FOES[k].e),
    rolesOwned = new Set(ownedHeroes(save).map(role)),
    fit = (i) =>
      (((HEROES[i].atk + HEROES[i].hp * 0.12) * avgAdv(i, els)) / avgHurt(i, els)) *
      (rolesOwned.has(role(i)) ? 1 : 1.35),
    i = candidates.reduce((best, candidate) => (fit(candidate) > fit(best) ? candidate : best));
  return {
    i,
    goalName: goal.name,
    beats: avgAdv(i, els) >= 1.1 ? [...new Set(els)].filter((e) => adv(HEROES[i].e, e) > 1) : [],
    isFirstOfRole: !rolesOwned.has(role(i)),
  };
}

/* ---------- stages, chapters and what a win pays ---------- */
const unlocked = (save, i) => i === 0 || save.stages[i - 1].c > 0 || save.stages[i].c > 0;
const chUnlocked = (save, c) => unlocked(save, CHAPTERS[c].firstStage);
const towerOpen = (save) => save.stages[CHAPTERS[0].endStage - 1].c > 0;
const chapterOf = (i) => STAGES[i].chapter | 0;
const stageGold = (i) => {
  const C = CHAPTERS[chapterOf(i)];
  return C.firstStageGold + C.goldPerStage * (i - C.firstStage);
};
const stageShards = (i) => STAGES[i].firstClearShards || (STAGES[i].isBoss ? TUNING.bossFirstClearShards : 1);
function stageCfg(i) {
  const s = STAGES[i];
  return {
    mode: 'stage',
    stage: i,
    name: s.n,
    waves: s.waves,
    difficulty: s.difficulty,
    bg: CHAPTERS[chapterOf(i)].bg,
  };
}
/* The foes of the first chapter still to be finished, or of the tower once every chapter is. */
function goalFoes(save) {
  for (let c = 0; c < CHAPTERS.length && chUnlocked(save, c); c++) {
    const C = CHAPTERS[c];
    if (save.stages.slice(C.firstStage, C.endStage).some((stage) => !stage.c))
      return { name: C.n, keys: weightedByBoss(STAGES.slice(C.firstStage, C.endStage).flatMap((s) => s.waves.flat())) };
  }
  return { name: 'the Endless Tower', keys: [...TPOOL, 'wyrm', 'wyrm', 'lich', 'lich'] };
}
const starsFor = (healthFraction) =>
  healthFraction >= TUNING.threeStarHealthFraction ? 3 : healthFraction >= TUNING.twoStarHealthFraction ? 2 : 1;
/* A chest that held no shard lengthens a dry run; a long enough run guarantees the next shard. */
function rollChest(chest, stars, goldBase, random) {
  const shardChance = TUNING.chestShardChance + TUNING.chestShardChancePerExtraStar * Math.max(0, stars - 1),
    lucky = chest.dry >= TUNING.chestDryRunCount;
  if (lucky || random() < shardChance) {
    chest.dry = 0;
    return { sh: random() < TUNING.chestTwoShardChance ? 2 : 1, gold: 0, lucky };
  }
  chest.dry++;
  const goldFraction = TUNING.chestGoldMinFraction + random() * TUNING.chestGoldSpreadFraction;
  return { sh: 0, gold: Math.round(goldBase * goldFraction), lucky: false };
}
function reward(save, i, stars, random) {
  const sv = save.stages[i],
    first = sv.c === 0,
    gold = stageGold(i) * (first ? TUNING.firstClearGoldMultiplier : 1),
    shards = (first ? stageShards(i) : 0) + (stars === 3 && sv.s < 3 ? 1 : 0),
    chest = rollChest(save.chest, stars, stageGold(i), random);
  sv.c++;
  sv.s = Math.max(sv.s, stars);
  save.gold += gold + chest.gold;
  save.shards += shards + chest.sh;
  return { gold, shards, first, chest };
}

/* ---------- the Endless Tower ---------- */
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
const TOWER_BOSSES = ['wyrm', 'lich', 'treant'];
const towerDifficulty = (n) =>
  +(TUNING.towerFirstFloorDifficulty * TUNING.towerDifficultyGrowthMultiplier ** (n - 1)).toFixed(3);
function towerFoeCount(n, roll) {
  if (n < 3) return 1;
  return Math.min(3, (n < 9 ? 2 : 3) + (roll() < 0.25 ? 1 : 0));
}
/* The same floor always holds the same foes: the card that announces a floor and the fight must agree. */
function towerFoes(n) {
  const roll = prng(n * 7919 + 17),
    poolSize = Math.min(TPOOL.length, 3 + ((n / 3) | 0)),
    pick = () => TPOOL[(roll() * poolSize) | 0];
  if (n % TUNING.towerMilestoneFloors) return Array.from({ length: towerFoeCount(n, roll) }, pick);
  const boss = TOWER_BOSSES[(n / TUNING.towerMilestoneFloors - 1) % TOWER_BOSSES.length];
  return n >= 15 ? [pick(), boss] : [boss];
}
function towerCfg(n, hpFrac, charges, carry) {
  return {
    mode: 'tower',
    floor: n,
    name: 'Endless Tower',
    waves: [towerFoes(n)],
    difficulty: towerDifficulty(n),
    bg: 2,
    hpFrac,
    charges,
    carry,
  };
}
function cfgFoes(cfg) {
  return cfg.mode === 'tower' ? towerFoes(cfg.floor) : STAGES[cfg.stage].waves.flat();
}
/* A climb can restart on the floor after the last milestone it passed. */
const towerCheckpoint = (bestFloor) => {
  const every = TUNING.towerMilestoneFloors;
  return bestFloor >= every ? Math.floor(bestFloor / every) * every + 1 : 0;
};
const msGold = (n) => TUNING.towerMilestoneGoldPerFloor * n,
  msShards = (n) => TUNING.towerMilestoneShards + ((n / TUNING.towerFloorsPerExtraMilestoneShard) | 0);
/* What clearing a floor pays and records: a best floor, and on a milestone gold, first-time shards and a chest. */
function towerReward(save, floor, random) {
  const tower = save.tower,
    isMilestone = floor % TUNING.towerMilestoneFloors === 0,
    isRecord = floor > tower.best,
    gold = isMilestone ? msGold(floor) : 0,
    shards = isMilestone && floor > tower.ms ? msShards(floor) : 0,
    chest = isMilestone ? rollChest(save.chest, 3, gold * TUNING.towerChestGoldFraction, random) : null;
  tower.best = Math.max(tower.best, floor);
  if (isMilestone) tower.ms = Math.max(tower.ms, floor);
  save.gold += gold + (chest ? chest.gold : 0);
  save.shards += shards + (chest ? chest.sh : 0);
  return { isMilestone, isRecord, gold, shards, chest };
}
export {
  adv,
  avgAdv,
  beatBy,
  brokenRoots,
  canEvolve,
  cfgFoes,
  chUnlocked,
  chapterOf,
  clearCell,
  collapse,
  drawCells,
  elementAdv,
  evolve,
  findMatches,
  firePowerGems,
  foeMoveKey,
  goalFoes,
  hasMove,
  heroAtk,
  heroHp,
  levelUp,
  levelUpAll,
  maxLv,
  maxOut,
  moveCell,
  msGold,
  msShards,
  newBoard,
  own,
  ownedHeroes,
  pickPowerGems,
  planAll,
  planClear,
  planOne,
  prng,
  recruit,
  recruitAdvice,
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
  towerReward,
  unlocked,
  upCost,
  weightedByBoss,
};
