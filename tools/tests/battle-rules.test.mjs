// The rules of a fight that the player feels as numbers: how hard each side hits, what heals, and for how many
// turns a buff or a curse lasts. Every expected figure is worked out from the game's own tables.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOES, HEROES, LIGHT, MOVES, TUNING } from '../../js/data.js';
import { STARTING_TEAM, cast, clock, fight, holdFoes, lastTold, settled, slotOf } from './battle-kit.mjs';

const heroWith = (skill) => HEROES.findIndex((hero) => hero.skill === skill);
// fight() fields heroes that have not evolved, who cast the first of a special's two powers.
const powerOf = (skill) => HEROES[heroWith(skill)].specialPower[0];
const specialDamage = (S, skill, multiplier = 1) => Math.round(S.atk[slotOf(S, skill)] * powerOf(skill) * multiplier);

// Lets the turn run out: the enemies take their turn with no gem moved, so nothing but them changes the fight.
async function passTurn() {
  clock.advance(TUNING.turnSeconds * 1000);
  await settled();
}

async function healthLostToFirstFoe(S) {
  const healthBefore = S.hp;
  S.foes[0].turnsUntilMove = 1;
  await passTurn();
  return healthBefore - S.hp;
}

async function healthTakenBy(S, skill) {
  const healthBefore = S.foes[0].hp;
  await cast(S, skill);
  return healthBefore - S.foes[0].hp;
}

test('a boss below its enrage threshold hits harder; at the threshold it does not', async () => {
  // The Ashen Wyrm only ever attacks: what the team loses is the wyrm's attack.
  const S = await fight(['wyrm']);
  const boss = S.foes[0];
  const lowestCalmHp = Math.ceil(boss.max * TUNING.enragedBelowHealthFraction);

  boss.hp = lowestCalmHp;
  assert.equal(await healthLostToFirstFoe(S), boss.atk);

  boss.hp = lowestCalmHp - 1;
  assert.equal(await healthLostToFirstFoe(S), Math.round(boss.atk * TUNING.enragedDamageMultiplier));
});

test('a foe that is no boss hits no harder however wounded', async () => {
  const S = await fight(['goblin']);
  S.foes[0].hp = 1;

  assert.equal(await healthLostToFirstFoe(S), S.foes[0].atk);
});

test('an enraged boss uses the fiercer form of a move that has one', async () => {
  const S = await fight(['lich']);
  const boss = S.foes[0];
  const nova = FOES.lich.pattern.indexOf('nova');

  Object.assign(boss, { patternIndex: nova, hp: boss.max });
  assert.equal(await healthLostToFirstFoe(S), Math.round(boss.atk * MOVES.nova.damageMultiplier));

  Object.assign(boss, { patternIndex: nova, hp: 1 });
  const enragedAttack = Math.round(boss.atk * TUNING.enragedDamageMultiplier);
  assert.equal(await healthLostToFirstFoe(S), Math.round(enragedAttack * MOVES.nova.enragedDamageMultiplier));
});

test("a foe's guard cuts what it takes for its turns, then wears off", async () => {
  const S = await fight(['knight']);
  const knight = S.foes[0];
  // Brann's fire is neither strong nor weak against the knight's light.
  const wholeDamage = specialDamage(S, 'strike');
  Object.assign(knight, { patternIndex: FOES.knight.pattern.indexOf('guard'), turnsUntilMove: 1 });

  await passTurn();
  holdFoes(S);

  for (let turn = 1; turn <= MOVES.guard.guardTurns; turn++) {
    assert.equal(await healthTakenBy(S, 'strike'), Math.round(wholeDamage * TUNING.guardDamageMultiplier), `turn ${turn}`);
    await passTurn();
  }
  assert.equal(await healthTakenBy(S, 'strike'), wholeDamage);
});

test('a regenerating foe gets back its share of full health each enemy turn, and no more than full', async () => {
  const S = await fight(['troll', 'goblin']);
  holdFoes(S);
  const [troll, goblin] = S.foes;
  troll.hp = goblin.hp = 1;

  await passTurn();
  assert.equal(troll.hp, 1 + Math.round(troll.max * FOES.troll.regenFraction));
  assert.equal(goblin.hp, 1);

  troll.hp = troll.max - 1;
  await passTurn();
  assert.equal(troll.hp, troll.max);
});

test('a mending foe heals its allies as it acts, up to full health, and never itself', async () => {
  const S = await fight(['beetle', 'goblin', 'goblin']);
  holdFoes(S);
  const [beetle, wounded, scratched] = S.foes;
  beetle.hp = wounded.hp = 1;
  scratched.hp = scratched.max - 1;
  beetle.turnsUntilMove = 1;

  await passTurn();

  assert.equal(wounded.hp, 1 + Math.round(wounded.max * FOES.beetle.mendFraction));
  assert.equal(scratched.hp, scratched.max);
  assert.equal(beetle.hp, 1);
});

test('gems frozen by a foe stay frozen for their turns, then thaw', async () => {
  const S = await fight(['shard']);
  S.foes[0].turnsUntilMove = 1;
  await passTurn();
  holdFoes(S);
  const frozenCells = lastTold('foeActs').frozenCells.slice().sort((a, b) => a - b);

  for (let turn = 1; turn < TUNING.freezeTurns; turn++) {
    await passTurn();
    assert.ok(frozenCells.every((cell) => S.ice[cell] > 0), `turn ${turn}`);
  }
  await passTurn();

  assert.ok(frozenCells.length > 0);
  assert.deepEqual(lastTold('moveOver').thawedCells, frozenCells);
  assert.ok(frozenCells.every((cell) => S.ice[cell] === 0));
});

const STURDY_HEALTH = 1e9;

// The starting five, their light hero making way for the recruit who has `skill`: the team keeps Brann's strike
// and a dark hero for the dark gems these tests clear.
const teamWithRecruit = (skill) => STARTING_TEAM.map((hero) => (HEROES[hero].e === LIGHT ? heroWith(skill) : hero));

// A lone imp that never acts and that no blow here can kill. It is fire: Brann's fire and the dark and light gems
// these tests clear are neither strong nor weak against it, so what it loses is exactly what a hit is worth.
async function fightDummy(options) {
  const S = await fight(['imp'], options);
  holdFoes(S);
  S.foes[0].hp = S.foes[0].max = STURDY_HEALTH;
  return S;
}

test('aegis blocks its share of each enemy hit for its turns, then the hits land whole', async () => {
  const S = await fight(['goblin'], { team: teamWithRecruit('aegis') });
  const foeAttack = S.foes[0].atk;

  await cast(S, 'aegis');

  for (let turn = 1; turn <= TUNING.aegisTurns; turn++) {
    assert.equal(await healthLostToFirstFoe(S), Math.round(foeAttack * (1 - powerOf('aegis'))), `turn ${turn}`);
  }
  assert.equal(await healthLostToFirstFoe(S), foeAttack);
});

test('a reap is doubled against a foe below its finishing threshold, and not at the threshold', async () => {
  const S = await fightDummy({ team: teamWithRecruit('reap') });
  const foe = S.foes[0];
  const lowestUnfinishedHp = Math.ceil(foe.max * TUNING.reapFinishBelowHealthFraction);

  foe.hp = lowestUnfinishedHp;
  assert.equal(await healthTakenBy(S, 'reap'), specialDamage(S, 'reap'));

  foe.hp = lowestUnfinishedHp - 1;
  assert.equal(await healthTakenBy(S, 'reap'), specialDamage(S, 'reap', TUNING.reapFinishMultiplier));
});
