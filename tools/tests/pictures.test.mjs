// The list of every picture the game can show, which an installed game fetches ahead for a day with no
// network: everything the game's tables make it draw has to be in it, and nothing that is not painted.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { CHAPTERS, FOES, HEROES, NAME } from '../../js/data.js';
import { towerCfg } from '../../js/rules.js';
import { CHEST, COIN, LOGO, SHARD, everyPicture, foeURL, gemURL, heroPortrait, mapURL, stageURL } from '../../js/art.js';
import { RECIPES, everyTexture } from '../../js/ui/fx-recipes.js';

const isPainted = (picture) => existsSync(new URL(`../../${picture}`, import.meta.url));
const pictureIn = (html) => html.match(/src="([^"]+)"/)[1];
const notListed = (drawn) => drawn.filter((picture) => !everyPicture().includes(picture));
const FIRST_FLOOR = 1;

test('the picture of every hero, foe and gem the game draws is in the list', () => {
  const portraits = HEROES.map((_, hero) => pictureIn(heroPortrait(hero, false)));
  const foes = Object.keys(FOES).map(foeURL);
  const gems = NAME.map((_, element) => gemURL(element));

  assert.deepEqual(notListed([...portraits, ...foes, ...gems]), []);
});

test('the background and the map of every chapter, and the background of the tower, are in the list', () => {
  const backgrounds = [...CHAPTERS.map((chapter) => chapter.bg), towerCfg(FIRST_FLOOR).bg].map(stageURL);
  const maps = CHAPTERS.map((chapter) => mapURL(chapter.bg));

  assert.deepEqual(notListed([...backgrounds, ...maps]), []);
});

test('every interface piece the scripts draw is in the list: a first screen does not show them all', () => {
  assert.deepEqual(notListed([COIN, SHARD, CHEST, LOGO].map(pictureIn)), []);
});

test('every picture in the list is a painted file', () => {
  assert.ok(everyPicture().length > 0);
  assert.deepEqual(everyPicture().filter((picture) => !isPainted(picture)), []);
});

test('every texture of every recipe is listed, those of a special or a move no battle has played yet too', () => {
  const listed = new Set(everyTexture());
  const played = Object.values(RECIPES).flatMap((recipe) => recipe.parts.flatMap((part) => part.texture));

  assert.ok(played.length > 0);
  assert.deepEqual(played.filter((texture) => !listed.has(texture)), []);
  assert.deepEqual([...listed].filter((texture) => !isPainted(`art/effects/${texture}.webp`)), []);
});
