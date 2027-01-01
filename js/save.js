import { CHAPTERS, HEROES, NH, STAGES, TEAM_SIZE, TUNING } from './data.js';

/* The save, stored as JSON under KEY in the browser's localStorage. Its field names are short because they
   are stored: renaming one needs a migration of every player's save.

     v        format version, always 2
     sl       stage layout version, always 2 (fifteen stages a chapter)
     gold     gold owned
     shards   shards owned
     heroes   one entry per hero, in HEROES order:
                lv   level, 1 to 20
                ev   1 once evolved into the Ultimate form
                own  1 once recruited (the five starting heroes always are)
     stages   one entry per stage, in STAGES order:
                c    times cleared
                s    best stars, 0 to 3
     team     the five hero indexes last taken into battle
     tower    best  highest floor cleared
              ms    highest milestone floor whose shards have been paid
              runs  climbs started
              auto  1 when the next floor starts by itself after a win
     chest    dry   chests opened in a row that held no shard
     ch       chapter shown on the map, 0 to 2
     t        when the save was last written, in milliseconds since 1970
     seen     1 once the intro has been dismissed
     tipSkill 1 once a special has been used; absent until then

   A save written by an earlier release may also carry nw2 to nw5, which nothing reads any more. */
const KEY = 'emberfall-save-v1';
const STARTING_TEAM = [0, 1, 2, 3, 4];
const FRESH_TOWER = { best: 0, ms: 0, runs: 0, auto: 1 },
  FRESH_CHEST = { dry: 0 };

const isStarter = (hero) => STARTING_TEAM.includes(hero);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const isRecord = (value) => !!value && typeof value === 'object';
function freshSave() {
  return {
    v: 2,
    sl: 2,
    gold: 0,
    shards: 0,
    heroes: HEROES.map((_, hero) => ({ lv: 1, ev: 0, own: isStarter(hero) ? 1 : 0 })),
    stages: STAGES.map(() => ({ c: 0, s: 0 })),
    team: STARTING_TEAM.slice(),
    tower: { ...FRESH_TOWER },
    chest: { ...FRESH_CHEST },
    ch: 0,
    t: 0,
    seen: 0,
  };
}
/* v:2 with stage layout 2 is the only format this site has ever written: anything else is not one of our saves. */
function isCurrentFormat(stored) {
  return (
    isRecord(stored) &&
    stored.v === 2 &&
    stored.sl === 2 &&
    Array.isArray(stored.heroes) &&
    Array.isArray(stored.stages)
  );
}
function tidyHero(stored, hero) {
  const isKnown = isRecord(stored) && typeof stored.lv === 'number';
  return {
    lv: isKnown ? clamp(stored.lv | 0, 1, TUNING.ultimateLevelCap) : 1,
    ev: isKnown && stored.ev ? 1 : 0,
    own: isStarter(hero) || (isKnown && stored.own) ? 1 : 0,
  };
}
function tidyStage(stored) {
  const isKnown = isRecord(stored) && typeof stored.c === 'number';
  return isKnown ? { c: Math.max(0, stored.c | 0), s: clamp(stored.s | 0, 0, 3) } : { c: 0, s: 0 };
}
function canField(team, heroes) {
  return (
    Array.isArray(team) &&
    team.length === TEAM_SIZE &&
    new Set(team).size === TEAM_SIZE &&
    team.every((hero) => Number.isInteger(hero) && hero >= 0 && hero < NH && heroes[hero].own)
  );
}
/* A copy of a stored save with everything the game reads put right, or null when it is not a save of ours. */
function normaliseSave(stored) {
  if (!isCurrentFormat(stored)) return null;
  const tidy = JSON.parse(JSON.stringify(stored));
  tidy.heroes = HEROES.map((_, hero) => tidyHero(tidy.heroes[hero], hero));
  tidy.stages = STAGES.map((_, stage) => tidyStage(tidy.stages[stage]));
  if (!canField(tidy.team, tidy.heroes)) tidy.team = STARTING_TEAM.slice();
  tidy.tower = { ...FRESH_TOWER, ...(isRecord(tidy.tower) ? tidy.tower : {}) };
  tidy.gold = Math.max(0, +tidy.gold || 0);
  tidy.shards = Math.max(0, +tidy.shards || 0);
  tidy.t = +tidy.t || 0;
  tidy.seen = tidy.seen ? 1 : 0;
  tidy.ch = clamp(tidy.ch | 0, 0, CHAPTERS.length - 1);
  tidy.chest = { ...FRESH_CHEST, ...(isRecord(tidy.chest) ? tidy.chest : {}) };
  return tidy;
}

let save = freshSave();
function loadLocal() {
  try {
    const stored = normaliseSave(JSON.parse(localStorage.getItem(KEY)));
    if (stored) save = stored;
  } catch {
    // Storage blocked or holding something unreadable: the player starts a fresh game.
  }
}
function persist() {
  save.t = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked (private browsing): the game goes on, unsaved.
  }
}
function setSave(newSave) {
  save = newSave;
}
export { freshSave, loadLocal, normaliseSave, persist, save, setSave };
