// The list of every picture the game can show, which an installed game fetches ahead for a day with no
// network: it has to name what is painted for the game's own tables, and nothing that is not there.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { CHEST, COIN, LOGO, SHARD, everyPicture } from '../../js/art.js';
import { RECIPES, everyTexture } from '../../js/ui/fx-recipes.js';

const ART = new URL('../../art/', import.meta.url);
const paintedIn = (folder) => readdirSync(new URL(folder, ART)).map((file) => `art/${folder}${file}`);
const isPainted = (picture) => existsSync(new URL(`../../${picture}`, import.meta.url));
// The folders whose every picture stands for one entry of a table: a hero, a foe, an element, a stage look.
const FOLDERS_OF_THE_TABLES = ['heroes/', 'foes/', 'gems/', 'backgrounds/', 'maps/'];

test('every hero, foe, gem, background and map that is painted is in the list', () => {
  const listed = new Set(everyPicture());

  assert.deepEqual(FOLDERS_OF_THE_TABLES.flatMap(paintedIn).filter((picture) => !listed.has(picture)), []);
});

test('every interface piece the scripts draw is in the list: a first screen does not show them all', () => {
  const drawn = [COIN, SHARD, CHEST, LOGO].map((html) => html.match(/src="([^"]+)"/)[1]);

  assert.deepEqual(drawn.filter((picture) => !everyPicture().includes(picture)), []);
});

test('every picture in the list is a painted file', () => {
  assert.deepEqual(everyPicture().filter((picture) => !isPainted(picture)), []);
});

test('every texture of every recipe is listed, those of a special or a move no battle has played yet too', () => {
  const listed = new Set(everyTexture());
  const played = Object.values(RECIPES).flatMap((recipe) => recipe.parts.flatMap((part) => part.texture));

  assert.ok(played.length > 0);
  assert.deepEqual(played.filter((texture) => !listed.has(texture)), []);
  assert.deepEqual([...listed].filter((texture) => !isPainted(`art/effects/${texture}.webp`)), []);
});
