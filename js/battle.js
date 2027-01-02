import { COLS, DARK, ELEMENTS, FOES, HEROES, LIGHT, MOVES, ROWS, TIER, TUNING } from './data.js';
import {
  adv,
  brokenRoots,
  clearCell,
  collapse,
  drawCells,
  findMatches,
  foeMoveKey,
  hasMove,
  heroAtk,
  heroHp,
  matchesGrownBy,
  matchesWithPowerPair,
  newBoard,
  newGroupCount,
  planClearing,
  planGroups,
  swapCells,
} from './rules.js';
import { save } from './save.js';

/* The battle being fought, or the last one. The rules below read and change it; the view only reads it. */
let S = null;

/* Everything a battle shows goes through these calls on the injected view, and nothing else: the rules never
   touch the page. Each call says what has just happened, in plain data, once the state has changed. The
   battle waits for whatever the call returns, so a view method owns how long its own animation takes. */
const VIEW_EVENTS = [
  'battleStarts',
  'playerTurnStarts',
  'turnTimeLeft',
  'swapRefused',
  'gemsSwapped',
  'groupsGrew',
  'runEnds',
  'powerGemsSpent',
  'comboGrew',
  'powerGemsMade',
  'gemsCleared',
  'rootsBroken',
  'gemsFell',
  'cascadeOver',
  'teamHealed',
  'heroAttacks',
  'heroSweeps',
  'chargesChanged',
  'shockwave',
  'comboRewarded',
  'feverChanged',
  'moveOver',
  'bonusMove',
  'enemyTurnStarts',
  'foeWindsUp',
  'foeActs',
  'foesRegenerate',
  'poisonHurts',
  'enemyTurnOver',
  'boardShuffled',
  'waveCleared',
  'waveStarts',
  'heroCasts',
  'heroSpecial',
  'specialOver',
  'battleOver',
];
const silentView = Object.fromEntries(VIEW_EVENTS.map((event) => [event, () => undefined]));
const stoppedClock = { now: () => 0, setInterval: () => 0, clearInterval() {} };
const TIMER_TICK_MS = 100;

let view = silentView,
  clock = stoppedClock,
  random = () => Math.random(),
  onStart = () => {},
  onOver = () => {};

function setUpBattles(parts) {
  const given = parts.view ?? view,
    missing = VIEW_EVENTS.filter((event) => typeof given[event] !== 'function');
  if (missing.length) throw new Error(`the battle view lacks: ${missing.join(', ')}`);
  ({ view = view, clock = clock, random = random, onStart = onStart, onOver = onOver } = parts);
}

const rnd = (n) => (random() * n) | 0;
const emptyLayer = () => Array(ROWS * COLS).fill(0);
const cellsWhere = (isWanted) => S.board.flatMap((_, cell) => (isWanted(cell) ? [cell] : []));
const aliveFoes = () => S.foes.flatMap((foe, foeIndex) => (foe.hp > 0 ? [foeIndex] : []));
const isWaveCleared = () => S.foes.every((foe) => foe.hp <= 0);
const rallyMultiplier = () => (S.buffs.rallyMovesLeft > 0 ? S.buffs.rallyMultiplier : 1);
const feverMultiplier = () => (S.fever.movesLeft > 0 ? TUNING.feverDamageMultiplier : 1);

/* ---------- start and end ---------- */
function makeWave() {
  S.foes = S.waves[S.wave].map((key) => {
    const F = FOES[key],
      hp = Math.round(F.hp * S.difficulty * TUNING.foeHealthMultiplier);
    return {
      key,
      hp,
      max: hp,
      turnsUntilMove: F.cooldownTurns,
      atk: Math.round(F.atk * S.difficulty * TUNING.foeAttackMultiplier),
      patternIndex: 0,
    };
  });
  S.tgt = 0;
}
function startBattle(cfg) {
  const team = save.team.slice(),
    maxHp = team.reduce((sum, h) => sum + heroHp(save, h), 0);
  S = {
    mode: cfg.mode,
    stage: cfg.stage ?? -1,
    floor: cfg.floor || 0,
    name: cfg.name,
    waves: cfg.waves,
    difficulty: cfg.difficulty,
    bg: cfg.bg || 0,
    team,
    board: newBoard(random),
    ice: emptyLayer(),
    vine: emptyLayer(),
    pw: emptyLayer(),
    poison: { damagePerTurn: 0, turnsLeft: 0 },
    fever: { meterPct: 0, movesLeft: 0, isFresh: false },
    bonus: 0,
    wave: 0,
    maxHp,
    hp: maxHp,
    atk: team.map((h) => heroAtk(save, h)),
    ev: team.map((h) => save.heroes[h].ev),
    foes: [],
    charges: team.map(() => 0),
    tgt: 0,
    turns: 0,
    best: 0,
    phase: 'idle',
    run: null,
    buffs: { rallyMovesLeft: 0, rallyMultiplier: 1, aegisTurnsLeft: 0, aegisBlockedFraction: 0 },
  };
  if (cfg.hpFrac != null) S.hp = Math.max(1, Math.round(maxHp * cfg.hpFrac));
  if (cfg.charges) S.charges = cfg.charges.slice();
  if (cfg.carry) {
    S.board = cfg.carry.board.slice();
    S.pw = cfg.carry.pw.slice();
    S.fever = { ...cfg.carry.fever, isFresh: false };
  }
  makeWave();
  onStart();
  openBattle(S);
}
async function openBattle(battle) {
  await view.battleStarts({ mode: battle.mode, name: battle.name, floor: battle.floor });
  /* The player may have left, or started another battle, while this one was being announced. */
  if (S === battle && S.phase === 'idle') playerTurn();
}
async function endBattle(isWon) {
  S.phase = 'over';
  stopClock();
  await view.battleOver({ isWon });
  onOver({
    isWon,
    mode: S.mode,
    stage: S.stage,
    floor: S.floor,
    hp: S.hp,
    maxHp: S.maxHp,
    turns: S.turns,
    bestCombo: S.best,
    wavesCleared: S.wave,
    waveCount: S.waves.length,
    charges: S.charges.slice(),
    board: S.board.slice(),
    powerGems: S.pw.slice(),
    fever: { meterPct: S.fever.meterPct, movesLeft: S.fever.movesLeft },
  });
}
function abandonBattle() {
  S.phase = 'over';
  S.run = null;
  stopClock();
}

/* ---------- the clock ---------- */
/* The clock of a run: it counts down `spanMs` to `deadlineMs` and then calls `whenOut`. */
let timerId = 0,
  spanMs = 0,
  deadlineMs = 0,
  whenOut = null,
  pausedWithMsLeft = null;
function tickClock() {
  const leftMs = deadlineMs - clock.now();
  view.turnTimeLeft({ leftMs, turnMs: spanMs });
  if (leftMs > 0) return;
  stopClock();
  whenOut();
}
function runClock(leftMs) {
  stopClock();
  deadlineMs = clock.now() + leftMs;
  tickClock();
  if (leftMs > 0) timerId = clock.setInterval(tickClock, TIMER_TICK_MS);
}
function startClock(seconds, onOut) {
  spanMs = seconds * 1000;
  whenOut = onOut;
  runClock(spanMs);
}
function stopClock() {
  clock.clearInterval(timerId);
  timerId = 0;
  pausedWithMsLeft = null;
}
/* Time a good swap earns, on a clock that counts or on one that waits: never more than a full clock. */
function addToClock(ms) {
  if (pausedWithMsLeft === null) deadlineMs = Math.min(clock.now() + spanMs, deadlineMs + ms);
  else pausedWithMsLeft = Math.min(spanMs, pausedWithMsLeft + ms);
}
/* A clock that is paused picks up where it was: leaving the tab or opening a card costs the player no time. */
function pauseTurnTimer() {
  if (!timerId) return;
  const leftMs = deadlineMs - clock.now();
  stopClock();
  pausedWithMsLeft = leftMs;
}
function resumeTurnTimer() {
  if (pausedWithMsLeft === null) return;
  const leftMs = pausedWithMsLeft;
  pausedWithMsLeft = null;
  runClock(leftMs);
}
/* ---------- damage, healing and what sticks ---------- */
function target() {
  if (S.foes[S.tgt] && S.foes[S.tgt].hp > 0) return S.tgt;
  S.tgt = S.foes.findIndex((foe) => foe.hp > 0);
  return S.tgt;
}
function aimAt(foeIndex) {
  if (S.foes[foeIndex].hp <= 0) return false;
  S.tgt = foeIndex;
  return true;
}
function wound(foe, damage) {
  if (foe.guardTurnsLeft > 0) damage = Math.round(damage * TUNING.guardDamageMultiplier);
  foe.hp = Math.max(0, foe.hp - damage);
  return damage;
}
function strikeFoe(foeIndex, rawDamage, element) {
  const foe = S.foes[foeIndex],
    advantage = adv(element, FOES[foe.key].e),
    damage = wound(foe, Math.round(rawDamage * advantage));
  return {
    foeIndex,
    damage,
    element,
    isStrong: advantage > 1,
    isWeak: advantage < 1,
    hpLeft: foe.hp,
    isKilled: foe.hp <= 0,
  };
}
function healFoe(foe, amount) {
  const healed = Math.min(foe.max - foe.hp, amount);
  foe.hp += healed;
  return healed;
}
function healTeam(amount) {
  S.hp = Math.min(S.maxHp, S.hp + amount);
  return { amount, hp: S.hp, maxHp: S.maxHp };
}
function hurtTeam(rawDamage) {
  const isShielded = S.buffs.aegisTurnsLeft > 0,
    damage = isShielded ? Math.round(rawDamage * (1 - S.buffs.aegisBlockedFraction)) : rawDamage;
  S.hp = Math.max(0, S.hp - damage);
  return { damage, isShielded, hp: S.hp, maxHp: S.maxHp };
}
function freezeGems(count) {
  const cells = drawCells(
    cellsWhere((cell) => !S.ice[cell]),
    count,
    random,
  );
  for (const cell of cells) S.ice[cell] = TUNING.freezeTurns;
  return cells;
}
function rootGems(count) {
  const cells = drawCells(
    cellsWhere((cell) => !S.ice[cell] && !S.vine[cell]),
    count,
    random,
  );
  for (const cell of cells) S.vine[cell] = 1;
  return cells;
}
function poisonTeam(damagePerTurn) {
  const running = S.poison.turnsLeft > 0 ? S.poison.damagePerTurn : 0;
  S.poison = { damagePerTurn: Math.max(running, damagePerTurn), turnsLeft: TUNING.poisonTurns };
  return { damagePerTurn: S.poison.damagePerTurn, turns: S.poison.turnsLeft };
}
function thaw() {
  const thawed = [];
  for (const cell of cellsWhere((c) => S.ice[c] > 0)) if (--S.ice[cell] === 0) thawed.push(cell);
  return thawed;
}

/* ---------- a match, from the first gems cleared to a still board ---------- */
function nextGemColour() {
  const teamColours = [...new Set(S.team.map((h) => HEROES[h].e))];
  if (S.fever.movesLeft > 0 && random() < TUNING.feverTeamGemChance) return teamColours[rnd(teamColours.length)];
  return rnd(ELEMENTS.length);
}
/* One pass: the power gems caught in it are spent, the new ones appear, the rest is cleared and the board
   refills. */
async function clearAndRefill(plan, combo) {
  const cleared = [...plan.cleared],
    made = [...plan.made].map(([cell, tier]) => ({ cell, tier }));
  if (plan.spent.length) await view.powerGemsSpent({ spent: plan.spent, pair: plan.pair || null });
  if (combo > 1) await view.comboGrew({ combo });
  for (const { cell, tier } of made) {
    S.pw[cell] = tier;
    S.ice[cell] = 0;
  }
  if (made.length) await view.powerGemsMade({ made });
  await view.gemsCleared({ cells: cleared.map((cell) => ({ cell, colour: S.board[cell] })) });
  // A gem the match leaves as a power gem was matched like the ones cleared: roots break on it and beside it.
  const freed = brokenRoots(new Set([...plan.cleared, ...plan.made.keys()]), S.vine, plan.cleared);
  for (const cell of freed) S.vine[cell] = 0;
  if (freed.length) await view.rootsBroken({ cells: freed });
  for (const cell of cleared) clearCell(S, cell);
  await view.gemsFell({ cleared, ...collapse(S, nextGemColour) });
}
function planOfFallenGems() {
  const cells = findMatches(S.board).cells;
  return cells.size ? planGroups(S, cells) : null;
}
/* Plays `firstPlan` out, then whatever the falling gems match, until the board is still. Returns what it all
   came to: the gems of each colour, the combo, and the colours whose power gems were spent. */
async function resolve(firstPlan) {
  const counts = ELEMENTS.map(() => 0),
    sweepingColours = new Set();
  let combo = 0;
  for (let plan = firstPlan || planOfFallenGems(); plan; plan = planOfFallenGems()) {
    combo += plan.combo;
    plan.counts.forEach((gems, colour) => (counts[colour] += gems));
    for (const gem of plan.spent) sweepingColours.add(gem.colour);
    await clearAndRefill(plan, combo);
  }
  await view.cascadeOver({ combo });
  return { counts, combo, sweepingColours };
}
/* A hero strikes the target with the gems of their colour, or every foe when a power gem of that colour was
   spent. */
async function heroStrikes(slot, gemCount, multiplier, isSweep) {
  const heroIndex = S.team[slot],
    element = HEROES[heroIndex].e,
    rawDamage = S.atk[slot] * gemCount * TUNING.gemDamageFraction * multiplier;
  if (!isSweep) return view.heroAttacks({ slot, heroIndex, gemCount, ...strikeFoe(target(), rawDamage, element) });
  const hits = aliveFoes().map((foeIndex) => strikeFoe(foeIndex, rawDamage, element));
  return view.heroSweeps({ slot, heroIndex, gemCount, element, hits });
}
async function attack({ counts, combo, sweepingColours }) {
  const comboMultiplier = Math.min(
      TUNING.comboDamageMaxMultiplier,
      1 + TUNING.comboDamageStepFraction * (Math.max(1, combo) - 1),
    ),
    multiplier = comboMultiplier * rallyMultiplier() * feverMultiplier();
  if (counts[LIGHT]) {
    await view.teamHealed(healTeam(Math.round(S.maxHp * TUNING.lightGemHealFraction * counts[LIGHT])));
  }
  for (let slot = 0; slot < S.team.length; slot++) {
    const element = HEROES[S.team[slot]].e,
      gemCount = counts[element];
    if (!gemCount) continue;
    S.charges[slot] = Math.min(100, Math.round(S.charges[slot] + gemCount * TUNING.chargePerGemPct));
    if (isWaveCleared()) continue;
    await heroStrikes(slot, gemCount, multiplier, sweepingColours.has(element));
  }
  await view.chargesChanged({ charges: S.charges.slice() });
}
function shockwaveHits(combo) {
  const damage = Math.round(
    S.atk.reduce((sum, heroAttack) => sum + heroAttack, 0) *
      TUNING.shockwaveDamageFraction *
      (1 + TUNING.shockwaveExtraComboFraction * (combo - TIER.shock)) *
      rallyMultiplier() *
      feverMultiplier(),
  );
  return aliveFoes().map((foeIndex) => {
    const foe = S.foes[foeIndex];
    return { foeIndex, damage: wound(foe, damage), hpLeft: foe.hp, isKilled: foe.hp <= 0 };
  });
}
function fillFever(combo) {
  if (S.fever.movesLeft > 0 || combo <= 1) return false;
  S.fever.meterPct = Math.min(100, S.fever.meterPct + (combo - 1) * TUNING.feverPctPerCombo);
  if (S.fever.meterPct < 100) return false;
  S.fever = { meterPct: 0, movesLeft: TUNING.feverMoves, isFresh: true };
  return true;
}
async function comboRewards(combo, isMove) {
  const rewards = [];
  if (combo >= TIER.surge) {
    S.charges = S.charges.map((charge) => Math.min(100, charge + TUNING.surgeChargePct));
    rewards.push('surge');
    await view.chargesChanged({ charges: S.charges.slice() });
  }
  if (combo >= TIER.shock && !isWaveCleared()) {
    rewards.push('shockwave');
    await view.shockwave({ combo, hits: shockwaveHits(combo) });
  }
  if (isMove && combo >= TIER.bonus) {
    S.bonus = 1;
    rewards.push('bonusMove');
  }
  if (rewards.length) await view.comboRewarded({ combo, rewards });
  const hasStarted = isMove && fillFever(combo);
  await view.feverChanged({ meterPct: S.fever.meterPct, movesLeft: S.fever.movesLeft, hasStarted });
}
/* What every match sets off, whoever caused it: the cascade, the heroes' attacks, then the combo rewards.
   Only a move the player made (`isMove`) can earn a bonus move or fill the fever meter. */
async function playOut(firstPlan, isMove) {
  const outcome = await resolve(firstPlan);
  S.best = Math.max(S.best, outcome.combo);
  await attack(outcome);
  await comboRewards(outcome.combo, isMove);
}

/* ---------- the enemies' turn ---------- */
function foePrepares(foeIndex) {
  const foe = S.foes[foeIndex],
    spec = FOES[foe.key],
    move = foeMoveKey(foe),
    isEnraged = !!spec.isBoss && foe.hp < foe.max * TUNING.enragedBelowHealthFraction;
  if (spec.pattern) foe.patternIndex++;
  foe.turnsUntilMove = spec.cooldownTurns;
  return {
    foeIndex,
    move,
    isEnraged,
    attack: isEnraged ? Math.round(foe.atk * TUNING.enragedDamageMultiplier) : foe.atk,
  };
}
/* The value a move gives for `field`: its enraged twin when the foe is enraged and the move has one. A foe's
   plain attack also carries what the foe's own entry adds to it (a Shardling's attack freezes gems). */
function moveValue({ foeIndex, move, isEnraged }, field) {
  const spec = MOVES[move],
    enragedField = 'enraged' + field[0].toUpperCase() + field.slice(1),
    ownValue = move === 'attack' ? FOES[S.foes[foeIndex].key][field] : undefined;
  return (isEnraged ? spec[enragedField] : undefined) ?? spec[field] ?? ownValue;
}
function moveAfflicts(action) {
  const frozenGemCount = moveValue(action, 'frozenGemCount'),
    rootedGemCount = moveValue(action, 'rootedGemCount'),
    poisonMultiplier = moveValue(action, 'poisonMultiplier'),
    afflictions = {};
  if (frozenGemCount) afflictions.frozenCells = freezeGems(frozenGemCount);
  if (rootedGemCount) afflictions.rootedCells = rootGems(rootedGemCount);
  if (poisonMultiplier) afflictions.poison = poisonTeam(Math.round(action.attack * poisonMultiplier));
  return afflictions;
}
function mendAllies(foeIndex, mendFraction) {
  return aliveFoes()
    .filter((other) => other !== foeIndex && S.foes[other].hp < S.foes[other].max)
    .map((other) => {
      const ally = S.foes[other];
      return { foeIndex: other, amount: healFoe(ally, Math.round(ally.max * mendFraction)) };
    });
}
function moveHelpsFoes({ foeIndex, move, attack: foeAttack }) {
  const foe = S.foes[foeIndex],
    { drainFraction, guardTurns } = MOVES[move],
    mendFraction = FOES[foe.key].mendFraction,
    help = { mended: mendFraction ? mendAllies(foeIndex, mendFraction) : [] };
  if (drainFraction) help.drained = healFoe(foe, Math.round(foeAttack * drainFraction));
  if (guardTurns) help.guardTurns = foe.guardTurnsLeft = guardTurns;
  return help;
}
function foeMoveLands(action) {
  const damageMultiplier = moveValue(action, 'damageMultiplier'),
    hurt = damageMultiplier > 0 ? hurtTeam(Math.round(action.attack * damageMultiplier)) : null,
    afflictions = moveAfflicts(action),
    help = moveHelpsFoes(action);
  return { foeIndex: action.foeIndex, move: action.move, isEnraged: action.isEnraged, hurt, ...afflictions, ...help };
}
function foesRegenerate() {
  return aliveFoes()
    .filter((foeIndex) => FOES[S.foes[foeIndex].key].regenFraction && S.foes[foeIndex].hp < S.foes[foeIndex].max)
    .map((foeIndex) => {
      const foe = S.foes[foeIndex];
      return { foeIndex, amount: healFoe(foe, Math.round(foe.max * FOES[foe.key].regenFraction)) };
    });
}
async function poisonTicks() {
  if (S.poison.turnsLeft <= 0) return;
  const hurt = hurtTeam(S.poison.damagePerTurn);
  S.poison.turnsLeft--;
  await view.poisonHurts({ ...hurt, turnsLeft: S.poison.turnsLeft });
}
async function enemyTurn() {
  for (const foe of S.foes) if (foe.guardTurnsLeft > 0) foe.guardTurnsLeft--;
  for (const foeIndex of aliveFoes()) {
    if (--S.foes[foeIndex].turnsUntilMove > 0) continue;
    const action = foePrepares(foeIndex);
    await view.foeWindsUp({ foeIndex, move: action.move, isEnraged: action.isEnraged });
    await view.foeActs(foeMoveLands(action));
    if (S.hp <= 0) return;
  }
  await view.foesRegenerate({ heals: foesRegenerate() });
  await poisonTicks();
  if (S.hp <= 0) return;
  if (S.buffs.aegisTurnsLeft > 0) S.buffs.aegisTurnsLeft--;
  await view.enemyTurnOver();
}

/* ---------- the player's turn ---------- */
function tickBuffs() {
  if (S.buffs.rallyMovesLeft > 0) S.buffs.rallyMovesLeft--;
  /* The move that set the fever off does not use up one of its moves. */
  if (S.fever.isFresh) S.fever.isFresh = false;
  else if (S.fever.movesLeft > 0) S.fever.movesLeft--;
}
async function afterPlayer() {
  const thawedCells = thaw();
  tickBuffs();
  await view.moveOver({ thawedCells });
  if (isWaveCleared()) {
    S.bonus = 0;
    return nextWaveOrTurn();
  }
  if (S.bonus) {
    S.bonus = 0;
    await view.bonusMove();
    return playerTurn();
  }
  await view.enemyTurnStarts();
  await enemyTurn();
  if (S.hp <= 0) return endBattle(false);
  return playerTurn();
}
/* Whether any swap would still match more: on the whole board before a run, beside what it has matched during one. */
function hasMoveLeft() {
  const matched = S.run ? S.run.matched : new Set(),
    isStuck = S.board.map((_, cell) => S.ice[cell] || S.vine[cell] || matched.has(cell));
  return hasMove(S.board, isStuck, S.pw, matched);
}
async function playerTurn() {
  if (!hasMoveLeft()) {
    S.board = newBoard(random);
    for (const layer of [S.ice, S.pw, S.vine]) layer.fill(0);
    await view.boardShuffled();
  }
  S.phase = 'player';
  await view.playerTurnStarts({ readySlot: S.charges.findIndex((charge) => charge >= 100) });
}
async function nextWaveOrTurn() {
  await view.waveCleared();
  S.wave++;
  if (S.wave >= S.waves.length) return endBattle(true);
  makeWave();
  const boss = S.foes.find((foe) => FOES[foe.key].isBoss);
  await view.waveStarts({ waveNumber: S.wave + 1, waveCount: S.waves.length, bossKey: boss ? boss.key : null });
  return playerTurn();
}
/* ---------- a run: from the first swap that matches to the swap that does not, or to the end of its time ---------- */
/* The matched gems stay where they are, lit, until the run ends; `addedOrder` remembers which gem each swap
   brought into a group, for the power gem that group may leave, and `pairCells` the power gems swapped with each
   other, whose colours are cleared whole. */
function whyStuck(a, b) {
  const isLit = (cell) => S.run && S.run.matched.has(cell),
    stuck = [a, b].find((cell) => S.ice[cell] || S.vine[cell] || isLit(cell));
  if (stuck === undefined) return null;
  if (isLit(stuck)) return { cell: stuck, reason: 'matched' };
  return { cell: stuck, reason: S.vine[a] || S.vine[b] ? 'rooted' : 'frozen' };
}
function startRun() {
  S.phase = 'run';
  S.turns++;
  S.run = { matched: new Set(), addedOrder: [], swapCount: 0, groupsMade: 0, pairCells: [] };
  startClock(TUNING.comboSeconds, () => endRun('timeIsOut'));
}
function planOfRun(run) {
  const blastedColours = new Set(run.pairCells.map((cell) => S.board[cell])),
    plan = planGroups(S, run.matched, run.addedOrder, run.groupsMade, blastedColours);
  return { ...plan, pair: run.pairCells.length ? run.pairCells : null };
}
/* A swap that matches more: it is played at once and the next may follow before it has finished sliding. Every
   one after the first buys a little time, never more than a full clock. */
function growRun(a, b, matched, isPowerPair) {
  if (S.phase === 'player') startRun();
  else addToClock(TUNING.comboSecondsPerSwap * 1000);
  const run = S.run,
    added = [...matched].filter((cell) => !run.matched.has(cell));
  swapCells(S, a, b);
  run.swapCount++;
  for (const cell of [a, b]) if (added.includes(cell)) run.addedOrder[cell] = run.swapCount;
  if (isPowerPair) run.pairCells.push(a, b);
  run.groupsMade += isPowerPair ? 1 : newGroupCount(S.board, run.matched, matched);
  run.matched = matched;
  const plan = planOfRun(run),
    swapShown = view.gemsSwapped({ a, b, isUndone: false });
  view.groupsGrew({
    cells: added,
    combo: plan.combo,
    powerGems: [...plan.made].map(([cell, tier]) => ({ cell, tier })),
    pair: isPowerPair ? [a, b] : null,
  });
  return hasMoveLeft() ? undefined : endRunWithNothingLeft(swapShown);
}
/* No swap would match more: the player is not made to wait for the clock, only for the last swap to be seen. */
async function endRunWithNothingLeft(swapShown) {
  const run = closeRun();
  await swapShown;
  return playRunOut('noMovesLeft', planOfRun(run));
}
async function showSwapThatFails(a, b) {
  await view.gemsSwapped({ a, b, isUndone: false });
  await view.gemsSwapped({ a, b, isUndone: true });
}
/* Closes the run at once, so that no further swap is taken, and hands back what it had matched. */
function closeRun() {
  const run = S.run;
  S.phase = 'resolve';
  S.run = null;
  stopClock();
  return run;
}
async function playRunOut(reason, plan) {
  await view.runEnds({ reason });
  await playOut(plan, true);
  await afterPlayer();
}
/* The run ends when its time is up, or when asked to: the bot and the tests end it that way. */
function endRun(reason = 'asked') {
  if (S.phase !== 'run') return undefined;
  return playRunOut(reason, planOfRun(closeRun()));
}
async function endRunOnSwapThatFails(a, b) {
  const run = closeRun();
  await showSwapThatFails(a, b);
  return playRunOut('swapMatchedNothing', planOfRun(run));
}
async function trySwap(a, b) {
  if (S.phase !== 'player' && S.phase !== 'run') return undefined;
  const stuck = whyStuck(a, b);
  if (stuck) return view.swapRefused(stuck);
  const isPowerPair = S.pw[a] > 0 && S.pw[b] > 0,
    matchedWith = isPowerPair ? matchesWithPowerPair : matchesGrownBy,
    matched = matchedWith(S.board, S.run ? S.run.matched : new Set(), a, b);
  if (matched) return growRun(a, b, matched, isPowerPair);
  if (S.phase === 'run') return endRunOnSwapThatFails(a, b);
  S.phase = 'swap';
  await showSwapThatFails(a, b);
  S.phase = 'player';
  return undefined;
}

/* ---------- hero specials ---------- */
function weakestFoe() {
  return aliveFoes().reduce((weakest, foeIndex) => (S.foes[foeIndex].hp < S.foes[weakest].hp ? foeIndex : weakest));
}
function mostCommonColours(count) {
  const gems = ELEMENTS.map(() => 0);
  for (const colour of S.board) gems[colour]++;
  return ELEMENTS.slice()
    .sort((a, b) => gems[b] - gems[a])
    .slice(0, count);
}
/* What each special does to the battle, given the caster's `power`, `element` and `damage` (their attack
   times that power). Each returns what happened, for the view. `cascades` asks for the board to be played
   out afterwards, `firstPlan` for cells to be cleared before anything falls. */
const SKILLS = {
  strike: ({ damage, element }) => ({ hits: [strikeFoe(target(), damage, element)] }),
  wave: ({ damage, element }) => ({ hits: aliveFoes().map((foeIndex) => strikeFoe(foeIndex, damage, element)) }),
  reap({ damage, element }) {
    const foeIndex = weakestFoe(),
      foe = S.foes[foeIndex],
      isFinisher = foe.hp < foe.max * TUNING.reapFinishBelowHealthFraction;
    return { hits: [strikeFoe(foeIndex, damage * (isFinisher ? TUNING.reapFinishMultiplier : 1), element)] };
  },
  heal({ power }) {
    const healed = healTeam(Math.round(S.maxHp * power)),
      hasCuredPoison = S.poison.turnsLeft > 0;
    S.poison.turnsLeft = 0;
    return { healed, hasCuredPoison };
  },
  seal({ power }) {
    const foeIndexes = aliveFoes();
    for (const foeIndex of foeIndexes) S.foes[foeIndex].turnsUntilMove += power;
    return { delayed: { foeIndexes, turns: power } };
  },
  rally({ power }) {
    S.buffs.rallyMovesLeft = TUNING.rallyMoves;
    S.buffs.rallyMultiplier = power;
    return { rally: { damageMultiplier: power, moves: TUNING.rallyMoves } };
  },
  aegis({ power }) {
    S.buffs.aegisTurnsLeft = TUNING.aegisTurns;
    S.buffs.aegisBlockedFraction = power;
    return { aegis: { blockedFraction: power, turns: TUNING.aegisTurns } };
  },
  night({ power }) {
    const cells = drawCells(
      cellsWhere((cell) => S.board[cell] !== DARK),
      power,
      random,
    );
    for (const cell of cells) S.board[cell] = DARK;
    return { recoloured: { cells, colour: DARK }, cascades: true };
  },
  shatter({ power }) {
    const colours = mostCommonColours(power),
      cells = cellsWhere((cell) => colours.includes(S.board[cell]));
    return { shattered: { cells, colours }, cascades: true, firstPlan: planClearing(S, cells) };
  },
};
async function special(slot) {
  if (S.phase !== 'player' || S.charges[slot] < 100) return;
  stopClock();
  S.phase = 'special';
  S.charges[slot] = 0;
  const heroIndex = S.team[slot],
    hero = HEROES[heroIndex],
    cast = { slot, heroIndex, skill: hero.skill, element: hero.e, power: hero.specialPower[S.ev[slot] ? 1 : 0] };
  await view.heroCasts(cast);
  const { cascades, firstPlan, ...outcome } = SKILLS[hero.skill]({
    ...cast,
    damage: S.atk[slot] * rallyMultiplier() * feverMultiplier() * cast.power,
  });
  await view.heroSpecial({ ...cast, ...outcome });
  if (cascades) await playOut(firstPlan, false);
  await view.specialOver(cast);
  if (isWaveCleared()) return nextWaveOrTurn();
  return playerTurn();
}
export {
  S,
  VIEW_EVENTS,
  abandonBattle,
  aimAt,
  endRun,
  pauseTurnTimer,
  resumeTurnTimer,
  setUpBattles,
  special,
  startBattle,
  trySwap,
};
