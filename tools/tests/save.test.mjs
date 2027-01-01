// What a stored save must look like to be loaded, and how a damaged one is tidied.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEROES, STAGES } from '../../js/data.js';
import { maxLv } from '../../js/rules.js';
import { freshSave, normaliseSave } from '../../js/save.js';

const STARTING_HEROES = [0, 1, 2, 3, 4];
const FIRST_RECRUIT = 5;

function savedWith(changes) {
  return { ...freshSave(), ...changes };
}

test('a save the game wrote is loaded exactly as it was stored', () => {
  const stored = savedWith({ gold: 320, shards: 4, seen: 1 });
  stored.heroes[2].lv = 7;
  stored.stages[0] = { c: 3, s: 2 };

  assert.equal(JSON.stringify(normaliseSave(stored)), JSON.stringify(stored));
});

test('keys the game no longer reads stay in the save', () => {
  const stored = savedWith({ nw2: 1, nw5: 1, tipSkill: 1 });

  assert.equal(JSON.stringify(normaliseSave(stored)), JSON.stringify(stored));
});

test('the loaded save is a copy of what was stored', () => {
  const stored = freshSave();

  const loaded = normaliseSave(stored);
  loaded.heroes[0].lv = 9;
  loaded.gold = 500;

  assert.deepEqual(stored, freshSave());
});

test('anything that is not a save of the current format is refused', () => {
  const current = freshSave();
  const refused = [
    null,
    'not a save',
    42,
    { ...current, v: current.v - 1 },
    { ...current, v: current.v + 1 },
    { ...current, sl: undefined },
    { ...current, heroes: 'none' },
    { ...current, stages: undefined },
  ];

  for (const stored of refused) assert.equal(normaliseSave(stored), null, JSON.stringify(stored)?.slice(0, 60));
});

test('a hero level outside the possible range is brought back into it', () => {
  const stored = freshSave();
  stored.heroes[0].lv = 999;
  stored.heroes[1].lv = -4;

  const { heroes } = normaliseSave(stored);

  const highestLevel = maxLv({ heroes: [{ ev: 1 }] }, 0);
  assert.equal(heroes[0].lv, highestLevel);
  assert.equal(heroes[1].lv, freshSave().heroes[1].lv);
});

test('the starting heroes are always owned, and a missing hero is added unrecruited', () => {
  const stored = freshSave();
  stored.heroes[0].own = 0;
  stored.heroes.length = FIRST_RECRUIT;

  const { heroes } = normaliseSave(stored);

  assert.equal(heroes.length, HEROES.length);
  for (const hero of STARTING_HEROES) assert.equal(heroes[hero].own, 1);
  assert.equal(heroes[FIRST_RECRUIT].own, 0);
});

test('a team that could not be fielded falls back to the starting five', () => {
  const unownedInTeam = savedWith({ team: [0, 1, 2, 3, FIRST_RECRUIT] });
  const sameHeroTwice = savedWith({ team: [0, 0, 1, 2, 3] });
  const tooFew = savedWith({ team: [0, 1] });

  for (const stored of [unownedInTeam, sameHeroTwice, tooFew]) {
    assert.deepEqual(normaliseSave(stored).team, STARTING_HEROES);
  }
});

test('a team of owned heroes is kept, recruits included', () => {
  const stored = savedWith({ team: [FIRST_RECRUIT, 1, 2, 3, 4] });
  stored.heroes[FIRST_RECRUIT].own = 1;

  assert.deepEqual(normaliseSave(stored).team, stored.team);
});

test('missing stages are added uncleared and impossible results are capped', () => {
  const stored = freshSave();
  stored.stages = [{ c: 2, s: 99 }, { c: -3, s: 1 }];

  const { stages } = normaliseSave(stored);

  assert.equal(stages.length, STAGES.length);
  assert.equal(stages[0].c, 2);
  assert.ok(stages[0].s < 99);
  assert.equal(stages[1].c, 0);
  assert.deepEqual(stages.at(-1), freshSave().stages.at(-1));
});

test('money cannot be negative and a lost section comes back as new', () => {
  const stored = savedWith({ gold: -50, shards: 'many', tower: undefined, chest: null, ch: 99 });

  const loaded = normaliseSave(stored);

  assert.equal(loaded.gold, 0);
  assert.equal(loaded.shards, 0);
  assert.deepEqual(loaded.tower, freshSave().tower);
  assert.deepEqual(loaded.chest, freshSave().chest);
  assert.ok(loaded.ch < 99 && loaded.ch >= 0);
});
