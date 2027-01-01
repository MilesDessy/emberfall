// The rules that need no page: matching, moves, elements, the tower's foes, the chest,
// level-up plans, stage rewards and what a cleared stage unlocks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS, COLS, FOES, HEROES, ROWS, TUNING } from '../../js/data.js';
import {
  adv, canEvolve, chUnlocked, drawCells, evolve, findMatches, foeMoveKey, hasMove, levelUp, levelUpAll,
  maxLv, maxOut, newBoard, planAll, prng, recruit, reward, rollChest, starsFor, towerCheckpoint, towerFoes,
  towerOpen, towerReward, unlocked, upCost,
} from '../../js/rules.js';
import { freshSave } from '../../js/save.js';
import { boardWith, cellAt, deadBoard } from './boards.mjs';

const FIRE = 0, WATER = 1, NATURE = 2, LIGHT = 3, DARK = 4;
const ALWAYS_UNLUCKY = () => 0.999, ALWAYS_LUCKY = () => 0;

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
  assert.deepEqual(runs[0].cells, [cellAt(0, 2), cellAt(0, 3), cellAt(0, 4), cellAt(0, 5)]);

  const vertical = findMatches(boardWith(DARK, [[0, 2], [1, 2], [2, 2]])).runs[0];
  assert.notEqual(vertical.direction, runs[0].direction);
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
    const bosses = foes.filter(foe => FOES[foe].isBoss);
    if (floor % 5 === 0) assert.ok(FOES[foes.at(-1)].isBoss && bosses.length === 1, `floor ${floor}`);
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

function costOfLevels(fromLevel, levels) {
  let cost = 0;
  for (let level = fromLevel; level < fromLevel + levels; level++) cost += upCost(level);
  return cost;
}

test('a level-up plan charges what its levels cost and never more than the gold at hand', () => {
  const save = freshSave();
  save.gold = 1000;

  const plan = planAll(save);

  const costOfGains = plan.gains.reduce((sum, levels, hero) => sum + costOfLevels(save.heroes[hero].lv, levels), 0);
  assert.ok(plan.n > 0);
  assert.equal(plan.gains.reduce((sum, levels) => sum + levels, 0), plan.n);
  assert.equal(plan.spent, costOfGains);
  assert.ok(plan.spent <= save.gold);
});

test('a level-up plan raises the lowest hero of the team first', () => {
  const save = freshSave();
  save.team.forEach(hero => { save.heroes[hero].lv = 3; });
  const behind = save.team[1];
  save.heroes[behind].lv = 1;
  save.gold = upCost(1);

  const { gains } = planAll(save);

  assert.deepEqual(gains.map((levels, hero) => (hero === behind ? 1 : 0)), gains);
});

test('a level-up plan serves the team before a lower-level hero on the bench', () => {
  const save = freshSave();
  const benched = HEROES.findIndex((_, hero) => !save.team.includes(hero));
  save.heroes[benched].own = 1;
  save.team.forEach(hero => { save.heroes[hero].lv = 2; });
  save.gold = upCost(2);

  const { gains } = planAll(save);

  assert.equal(gains[benched], 0);
  assert.equal(save.team.reduce((sum, hero) => sum + gains[hero], 0), 1);
});

test('a level-up plan stops at the level cap and skips heroes not recruited', () => {
  const save = freshSave();
  save.gold = 1e9;

  const plan = planAll(save);

  save.heroes.forEach((hero, index) => {
    if (hero.own) assert.equal(plan.lv[index], maxLv(save, index));
    else assert.equal(plan.gains[index], 0);
  });
});

test('a first clear pays more gold than a replay, and shards on top', () => {
  const save = freshSave();

  const first = reward(save, 0, 1, ALWAYS_UNLUCKY);
  const replay = reward(save, 0, 1, ALWAYS_UNLUCKY);

  assert.equal(first.first, true);
  assert.equal(replay.first, false);
  assert.ok(first.gold > replay.gold && replay.gold > 0);
  assert.ok(first.shards > 0);
  assert.equal(replay.shards, 0);
  assert.equal(save.stages[0].c, 2);
  assert.equal(save.gold, first.gold + first.chest.gold + replay.gold + replay.chest.gold);
  assert.equal(save.shards, first.shards);
});

test('three stars pay an extra shard the first time only, and the best result is kept', () => {
  const save = freshSave();
  reward(save, 0, 1, ALWAYS_UNLUCKY);

  const threeStars = reward(save, 0, 3, ALWAYS_UNLUCKY);
  const again = reward(save, 0, 3, ALWAYS_UNLUCKY);
  reward(save, 0, 2, ALWAYS_UNLUCKY);

  assert.equal(threeStars.shards, 1);
  assert.equal(again.shards, 0);
  assert.equal(save.stages[0].s, 3);
});

test('a fresh save opens only the first stage', () => {
  const save = freshSave();

  assert.equal(unlocked(save, 0), true);
  assert.equal(unlocked(save, 1), false);
  assert.equal(chUnlocked(save, 1), false);
  assert.equal(towerOpen(save), false);
});

test('clearing a stage opens the next one', () => {
  const save = freshSave();

  reward(save, 0, 1, ALWAYS_UNLUCKY);

  assert.equal(unlocked(save, 1), true);
  assert.equal(unlocked(save, 2), false);
});

test('beating the first chapter boss opens the second chapter and the tower', () => {
  const save = freshSave();
  const boss = CHAPTERS[0].endStage - 1;

  reward(save, boss, 1, ALWAYS_UNLUCKY);

  assert.equal(chUnlocked(save, 1), true);
  assert.equal(chUnlocked(save, 2), false);
  assert.equal(towerOpen(save), true);
});

test('a climb restarts on the floor after the last milestone passed, or from the bottom before the first', () => {
  const every = TUNING.towerMilestoneFloors;

  assert.equal(towerCheckpoint(0), 0);
  assert.equal(towerCheckpoint(every - 1), 0);
  assert.equal(towerCheckpoint(every), every + 1);
  assert.equal(towerCheckpoint(2 * every + 3), 2 * every + 1);
});

test('the more health is left, the more stars', () => {
  const justUnder = (fraction) => fraction - 0.001;

  assert.equal(starsFor(1), 3);
  assert.equal(starsFor(TUNING.threeStarHealthFraction), 3);
  assert.equal(starsFor(justUnder(TUNING.threeStarHealthFraction)), 2);
  assert.equal(starsFor(justUnder(TUNING.twoStarHealthFraction)), 1);
  assert.equal(starsFor(0.001), 1);
});

const FIRST_HERO = 0, FIRST_RECRUIT = HEROES.findIndex((hero) => hero.cost);

test('a level-up costs gold and adds one level; without the gold nothing happens', () => {
  const save = freshSave();
  const cost = upCost(save.heroes[FIRST_HERO].lv);
  save.gold = cost;

  assert.equal(levelUp(save, FIRST_HERO), true);
  assert.equal(save.heroes[FIRST_HERO].lv, 2);
  assert.equal(save.gold, 0);

  assert.equal(levelUp(save, FIRST_HERO), false);
  assert.equal(save.heroes[FIRST_HERO].lv, 2);
});

test('a hero at the level cap cannot be levelled further, whatever the gold', () => {
  const save = freshSave();
  save.gold = 1e9;
  save.heroes[FIRST_HERO].lv = maxLv(save, FIRST_HERO);

  assert.equal(levelUp(save, FIRST_HERO), false);
  assert.equal(maxOut(save, FIRST_HERO), false);
  assert.equal(save.gold, 1e9);
});

test('max buys single levels until the gold runs out or the cap is reached', () => {
  const stepped = freshSave(), maxed = freshSave();
  stepped.gold = maxed.gold = upCost(1) + upCost(2) + upCost(3) + 1;

  while (levelUp(stepped, FIRST_HERO));
  assert.equal(maxOut(maxed, FIRST_HERO), true);

  assert.equal(maxed.heroes[FIRST_HERO].lv, 4);
  assert.deepEqual(maxed, stepped);
});

test('level up all spends what its plan says and hands the plan back, or nothing when no level is affordable', () => {
  const save = freshSave();
  save.gold = 500;
  const planned = planAll(save);

  const done = levelUpAll(save);

  assert.deepEqual(done, planned);
  assert.equal(save.gold, 500 - planned.spent);
  assert.deepEqual(save.heroes.map((hero) => hero.lv), planned.lv);
  save.gold = 0;
  assert.equal(levelUpAll(save), null);
});

test('recruiting costs the hero its shards, once', () => {
  const save = freshSave();
  const cost = HEROES[FIRST_RECRUIT].cost;
  save.shards = cost - 1;
  assert.equal(recruit(save, FIRST_RECRUIT), false);

  save.shards = 2 * cost;
  assert.equal(recruit(save, FIRST_RECRUIT), true);
  assert.equal(save.heroes[FIRST_RECRUIT].own, 1);
  assert.equal(save.shards, cost);

  assert.equal(recruit(save, FIRST_RECRUIT), false);
  assert.equal(save.shards, cost);
});

test('evolving needs the level cap, the gold and the shards, and opens more levels', () => {
  const save = freshSave();
  save.gold = TUNING.evolveGold;
  save.shards = TUNING.evolveShards;
  assert.equal(evolve(save, FIRST_HERO), false);

  save.heroes[FIRST_HERO].lv = maxLv(save, FIRST_HERO);
  const capBefore = maxLv(save, FIRST_HERO);
  assert.equal(canEvolve(save, FIRST_HERO), true);
  assert.equal(evolve(save, FIRST_HERO), true);

  assert.equal(save.heroes[FIRST_HERO].ev, 1);
  assert.equal(save.gold, 0);
  assert.equal(save.shards, 0);
  assert.ok(maxLv(save, FIRST_HERO) > capBefore);
  save.gold = TUNING.evolveGold;
  save.shards = TUNING.evolveShards;
  assert.equal(evolve(save, FIRST_HERO), false);
});

test('a tower floor that is no milestone only records the climb', () => {
  const save = freshSave();

  const paid = towerReward(save, 1, ALWAYS_UNLUCKY);

  assert.deepEqual([paid.isRecord, paid.isMilestone, paid.gold, paid.shards, paid.chest], [true, false, 0, 0, null]);
  assert.equal(save.tower.best, 1);
  assert.equal(save.gold + save.shards, 0);
  assert.equal(towerReward(save, 1, ALWAYS_UNLUCKY).isRecord, false);
});

test('a milestone floor pays gold and a chest every time, and its shards the first time only', () => {
  const save = freshSave();
  const milestone = TUNING.towerMilestoneFloors;

  const first = towerReward(save, milestone, ALWAYS_UNLUCKY);
  const again = towerReward(save, milestone, ALWAYS_UNLUCKY);

  assert.ok(first.gold > 0 && first.shards > 0 && first.chest);
  assert.equal(again.gold, first.gold);
  assert.equal(again.shards, 0);
  assert.ok(again.chest);
  assert.equal(save.shards, first.shards);
  assert.equal(save.gold, first.gold + first.chest.gold + again.gold + again.chest.gold);
  assert.equal(save.tower.ms, milestone);
});

test('a foe with a pattern goes through it in order and starts over; one without only attacks', () => {
  const [patterned, pattern] = Object.entries(FOES).map(([key, foe]) => [key, foe.pattern]).find(([, moves]) => moves?.length > 1);
  const plain = Object.keys(FOES).find((key) => !FOES[key].pattern);

  const moves = pattern.concat(pattern).map((_, turn) => foeMoveKey({ key: patterned, patternIndex: turn }));

  assert.deepEqual(moves, pattern.concat(pattern));
  assert.equal(foeMoveKey({ key: plain, patternIndex: 3 }), 'attack');
});

test('cells are drawn without repeats, from the candidates only, the same way for the same dice', () => {
  const candidates = [3, 8, 13, 21, 34, 40];

  const drawn = drawCells(candidates, 4, prng(5));

  assert.equal(drawn.length, 4);
  assert.equal(new Set(drawn).size, 4);
  assert.ok(drawn.every((cell) => candidates.includes(cell)));
  assert.deepEqual(drawCells(candidates, 4, prng(5)), drawn);
  assert.equal(drawCells(candidates, 99, prng(5)).length, candidates.length);
  assert.deepEqual(candidates, [3, 8, 13, 21, 34, 40]);
});

import { towerCfg } from '../../js/rules.js';

test('the tower starts at its first-floor difficulty, and every floor is harder than the one below', () => {
  assert.equal(towerCfg(1).difficulty, TUNING.towerFirstFloorDifficulty);
  for (let floor = 2; floor <= 60; floor++) {
    assert.ok(towerCfg(floor).difficulty > towerCfg(floor - 1).difficulty, `floor ${floor}`);
  }
});

import { TEAM_SIZE } from '../../js/data.js';
import { suggest } from '../../js/rules.js';

const foeOf = (element) => Object.keys(FOES).find((foe) => FOES[foe].e === element);
const [FIRST_FIRE_HERO, SECOND_FIRE_HERO] = HEROES.flatMap((hero, index) => (hero.e === FIRE ? [index] : []));

function saveWithRecruits(recruits) {
  const save = freshSave();
  for (const hero of recruits) save.heroes[hero].own = 1;
  return save;
}

test('a suggested team is five different heroes, all of them recruited', () => {
  const save = saveWithRecruits([FIRST_RECRUIT]);

  for (const foe of Object.keys(FOES)) {
    const team = suggest(save, [foe]);
    assert.equal(team.length, TEAM_SIZE, foe);
    assert.equal(new Set(team).size, TEAM_SIZE, foe);
    assert.ok(team.every((hero) => save.heroes[hero].own), foe);
  }
});

test('against foes of fire, water or nature, the suggested team is led by a hero whose element beats them', () => {
  const save = saveWithRecruits(HEROES.keys());

  for (const element of [FIRE, WATER, NATURE]) {
    const [leader] = suggest(save, [foeOf(element)]);
    assert.ok(adv(HEROES[leader].e, element) > 1, `${HEROES[leader].n} against ${element}`);
  }
});

test('light and dark foes call for the same team: what a hero gains by hitting them hard, it loses by being hit hard', () => {
  const save = saveWithRecruits(HEROES.keys());

  assert.deepEqual(suggest(save, [foeOf(LIGHT)]), suggest(save, [foeOf(DARK)]));
});

test('a second hero of an element is taken where the element is strong, and gives way to another element where it is not', () => {
  const save = saveWithRecruits([SECOND_FIRE_HERO]);
  const fireHeroesIn = (team) => team.filter((hero) => HEROES[hero].e === FIRE);

  assert.deepEqual(fireHeroesIn(suggest(save, [foeOf(NATURE)])).sort((a, b) => a - b), [FIRST_FIRE_HERO, SECOND_FIRE_HERO]);
  assert.deepEqual(fireHeroesIn(suggest(save, [foeOf(LIGHT)])), [FIRST_FIRE_HERO]);
});

test('of two heroes of one element, the better trained one is suggested', () => {
  for (const [trained, untrained] of [[FIRST_FIRE_HERO, SECOND_FIRE_HERO], [SECOND_FIRE_HERO, FIRST_FIRE_HERO]]) {
    const save = saveWithRecruits([SECOND_FIRE_HERO]);
    save.heroes[trained].lv = maxLv(save, trained);

    const team = suggest(save, [foeOf(LIGHT)]);

    assert.ok(team.includes(trained) && !team.includes(untrained), HEROES[trained].n);
  }
});
