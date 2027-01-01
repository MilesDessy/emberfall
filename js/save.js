import { CHAPTERS, HEROES, NH, STAGES, TUNING } from './data.js';
const KEY = 'emberfall-save-v1';
const validTeam = (t, s) =>
  Array.isArray(t) &&
  t.length === 5 &&
  new Set(t).size === 5 &&
  t.every((i) => Number.isInteger(i) && i >= 0 && i < NH && s.heroes[i] && s.heroes[i].own);
function freshSave() {
  return {
    v: 2,
    sl: 2,
    gold: 0,
    shards: 0,
    heroes: HEROES.map((_, i) => ({ lv: 1, ev: 0, own: i < 5 ? 1 : 0 })),
    stages: STAGES.map(() => ({ c: 0, s: 0 })),
    team: [0, 1, 2, 3, 4],
    tower: { best: 0, ms: 0, runs: 0, auto: 1 },
    chest: { dry: 0 },
    ch: 0,
    t: 0,
    seen: 0,
  };
}
/* v:2 with stage layout 2 is the only format this site has ever written: anything else is not one of our saves. */
function normaliseSave(s) {
  try {
    if (!s || typeof s !== 'object' || s.v !== 2 || s.sl !== 2 || !Array.isArray(s.heroes) || !Array.isArray(s.stages))
      return null;
    const o = JSON.parse(JSON.stringify(s));
    o.heroes = HEROES.map((_, i) => {
      const h = o.heroes[i];
      return h && typeof h.lv === 'number'
        ? {
            lv: Math.max(1, Math.min(TUNING.ultimateLevelCap, h.lv | 0)),
            ev: h.ev ? 1 : 0,
            own: i < 5 || h.own ? 1 : 0,
          }
        : { lv: 1, ev: 0, own: i < 5 ? 1 : 0 };
    });
    const norm = (x) =>
      x && typeof x.c === 'number' ? { c: Math.max(0, x.c | 0), s: Math.max(0, Math.min(3, x.s | 0)) } : { c: 0, s: 0 };
    o.stages = STAGES.map((_, i) => norm(o.stages[i]));
    if (!validTeam(o.team, o)) o.team = [0, 1, 2, 3, 4];
    o.tower = Object.assign(
      { best: 0, ms: 0, runs: 0, auto: 1 },
      o.tower && typeof o.tower === 'object' ? o.tower : {},
    );
    o.gold = Math.max(0, +o.gold || 0);
    o.shards = Math.max(0, +o.shards || 0);
    o.t = +o.t || 0;
    o.seen = o.seen ? 1 : 0;
    o.ch = Math.max(0, Math.min(CHAPTERS.length - 1, o.ch | 0));
    o.chest = Object.assign({ dry: 0 }, o.chest && typeof o.chest === 'object' ? o.chest : {});
    return o;
  } catch (_) {
    return null;
  }
}
let save = freshSave();
function loadLocal() {
  try {
    const s = normaliseSave(JSON.parse(localStorage.getItem(KEY)));
    if (s) save = s;
  } catch (_) {}
}
function persist() {
  save.t = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (_) {}
}
function setSave(s) {
  save = s;
}
export { freshSave, loadLocal, normaliseSave, persist, save, setSave };
