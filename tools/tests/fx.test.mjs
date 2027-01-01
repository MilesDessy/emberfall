// The effects table against what it has to serve: the painted textures on disk, and everything a battle can
// ask an effect for.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { HEROES, MOVES } from '../../js/data.js';
import { POINTS_DEG, RECIPES, texturesFor } from '../../js/ui/fx-recipes.js';

const texturesOf = (recipe) => recipe.parts.flatMap((part) => part.texture);
const isPainted = (texture) => existsSync(new URL(`../../art/effects/${texture}.webp`, import.meta.url));

test('every texture a recipe plays is a painted file', () => {
  const missing = Object.values(RECIPES).flatMap(texturesOf).filter((texture) => !isPainted(texture));

  assert.deepEqual([...new Set(missing)], []);
});

test('every texture said to point somewhere is a painted file', () => {
  assert.deepEqual(Object.keys(POINTS_DEG).filter((texture) => !isPainted(texture)), []);
});

test('every special has its effect', () => {
  const skills = [...new Set(HEROES.map((hero) => hero.skill))];

  assert.deepEqual(skills.filter((skill) => !RECIPES[`skill.${skill}`]), []);
});

test('every foe move has its effect', () => {
  assert.deepEqual(Object.keys(MOVES).filter((move) => !RECIPES[`move.${move}`]), []);
});

test('a texture that follows the element has one picture for each element', () => {
  const elementCount = new Set(HEROES.map((hero) => hero.e)).size;
  const perElement = Object.values(RECIPES).flatMap((recipe) => recipe.parts).filter((part) => Array.isArray(part.texture));

  assert.ok(perElement.length > 0);
  for (const part of perElement) assert.equal(part.texture.length, elementCount);
});

test('a battle asks for the textures of its own specials and moves, and for no other special\'s or move\'s', () => {
  const ownRecipes = Object.keys(RECIPES).filter((name) => /^(skill|move)\./.test(name));
  const common = new Set(texturesFor([], []));

  for (const name of ownRecipes) {
    const [kind, key] = name.split('.'),
      asked = texturesFor(kind === 'skill' ? [key] : [], kind === 'move' ? [key] : []),
      others = ownRecipes.filter((other) => other !== name).flatMap((other) => texturesOf(RECIPES[other])),
      onlyOthers = others.filter((texture) => !common.has(texture) && !texturesOf(RECIPES[name]).includes(texture));

    assert.deepEqual(texturesOf(RECIPES[name]).filter((texture) => !asked.includes(texture)), [], name);
    assert.deepEqual(asked.filter((texture) => onlyOthers.includes(texture)), [], name);
  }
  assert.ok(ownRecipes.some((name) => texturesOf(RECIPES[name]).some((texture) => !common.has(texture))));
});
