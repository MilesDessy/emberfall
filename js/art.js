import { HEROES, NAME } from './data.js';
import { $ } from './ui/dom.js';

/* Every picture is a file under art/, found by the name of what it shows. tools/art/ paints them. */
const GEM_FILES = NAME.map((element) => element.toLowerCase());
const gemURL = (element) => `art/gems/${GEM_FILES[element]}.webp`;
const gemImg = (element) => `<img src="${gemURL(element)}" alt="" draggable="false">`;
const foeURL = (foeKey) => `art/foes/${foeKey}.webp`;
function heroPortrait(heroIndex, isEvolved) {
  const url = `art/heroes/${HEROES[heroIndex].n.toLowerCase()}.webp`,
    badge = isEvolved ? `<span class="evo">${star(true)}</span>` : '';
  return `<span class="ring${isEvolved ? ' ev' : ''}"><img src="${url}" alt="" draggable="false">${badge}</span>`;
}

/* A battle names the look of its stage by number: a chapter's `bg`, or 2 in the tower. The name is the
   picture's file and the class the stage takes, which colours its drifting sparks. */
const STAGE_LOOKS = ['ashen-vale', 'frostfang-peaks', 'endless-tower', 'thornwild'];
const stageURL = (bgKey) => `art/backgrounds/${STAGE_LOOKS[bgKey]}.webp`;
function stageLook(bgKey) {
  const stage = $('stage');
  for (const look of STAGE_LOOKS) stage.classList.toggle(look, look === STAGE_LOOKS[bgKey]);
  $('bgart').src = stageURL(bgKey);
}
/* Fetched while the player picks a team: otherwise a battle in a stage look not seen before opens on a blank
   stage until its background arrives (0.3 s on a slow phone connection), and on an empty board when the
   browser has to ask again for the gems. */
function preloadBattle(bgKey) {
  for (const url of [...GEM_FILES.keys()].map(gemURL).concat(stageURL(bgKey))) new Image().src = url;
}

/* ---------- the painted pieces of the interface, under art/ui/ ---------- */
const piece = (name, className) => `<img class="${className}" src="art/ui/${name}.webp" alt="" draggable="false">`;
const COIN = piece('coin', 'ico'),
  SHARD = piece('shard', 'ico shard'),
  CHEST = piece('chest', 'loot');
/* A phone can hold the previous release's screens.js for a few minutes, and that one imports this name. */
const CHEST_SVG = CHEST;
const LOGO = '<img src="art/ui/logo.webp" alt="Emberfall" draggable="false">';
/* The four brackets that cap a panel's corners: put them first inside a .panel. */
const CORNERS = ['tl', 'tr', 'bl', 'br'].map((corner) => `<i class="cnr ${corner}"></i>`).join('');

/* ---------- glyphs drawn in the page; the gold and metal gradients they fill with are in index.html ---------- */
const star = (on) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 14.5 4.6 17.5l1.2-6L1.3 7.3l6.1-.7z" fill="${on ? 'url(#gold)' : '#1d1511'}" stroke="${on ? '#6a3e0a' : '#6b5a48'}" stroke-width=".8"/></svg>`;
const LOCK =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="18" width="18" height="14" rx="3" fill="url(#metal)"/><path d="M14.5 18v-4a5.5 5.5 0 0 1 11 0v4" stroke="#a6b0c0" stroke-width="2.6" fill="none"/><circle cx="20" cy="24.5" r="1.8" fill="#2e3542"/></svg>';
export {
  CHEST,
  CHEST_SVG,
  COIN,
  CORNERS,
  LOCK,
  LOGO,
  SHARD,
  foeURL,
  gemImg,
  gemURL,
  heroPortrait,
  preloadBattle,
  stageLook,
  stageURL,
  star,
};
