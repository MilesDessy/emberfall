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

/* ---------- glyphs drawn in the page; the gold and metal gradients they fill with are in index.html ---------- */
const COIN =
  '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="url(#gold)" stroke="#6a3e0a" stroke-width="1.1"/><circle cx="10" cy="10" r="6" fill="none" stroke="#fff2b8" stroke-opacity=".6" stroke-width=".8"/><path d="M10 6.2 L12.6 10 L10 13.8 L7.4 10Z" fill="#fff2b8" opacity=".85"/></svg>';
const SHARD =
  '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1L17 7L10 19L3 7Z" fill="#5fe0c8" stroke="#0e5a4c" stroke-width="1"/><path d="M3 7h14L10 19Z" fill="#000" opacity=".18"/><path d="M10 1L7 7l3 12M10 1l3 6-3 12" stroke="#e6fffa" stroke-opacity=".6" stroke-width=".7" fill="none"/></svg>';
const star = (on) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 14.5 4.6 17.5l1.2-6L1.3 7.3l6.1-.7z" fill="${on ? 'url(#gold)' : '#3b1d2a'}" stroke="${on ? '#6a3e0a' : '#4a2636'}" stroke-width=".8"/></svg>`;
const LOCK =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="18" width="18" height="14" rx="3" fill="url(#metal)"/><path d="M14.5 18v-4a5.5 5.5 0 0 1 11 0v4" stroke="#a6b0c0" stroke-width="2.6" fill="none"/><circle cx="20" cy="24.5" r="1.8" fill="#2e3542"/></svg>';
const TOWERART = `<svg viewBox="0 0 300 120" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><circle cx="232" cy="30" r="14" fill="#f0e0ff" opacity=".85"/><circle cx="232" cy="30" r="24" fill="#c890ff" opacity=".15"/>${[
  [40, 8],
  [80, 22],
  [120, 12],
  [200, 16],
  [262, 60],
  [24, 52],
]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#fff" opacity=".7"/>`)
  .join(
    '',
  )}<path d="M0 120 L0 96 Q60 80 110 94 L190 94 Q240 82 300 98 L300 120Z" fill="#1a0c22"/><path d="M128 120 L132 40 L126 40 L150 8 L174 40 L168 40 L172 120Z" fill="#0c0612"/><path d="M137 46 L163 46 M136 64 L164 64 M135 82 L165 82 M134 100 L166 100" stroke="#3a2050" stroke-width="1.4"/>${[
  [150, 30],
  [145, 56],
  [155, 74],
  [147, 92],
  [153, 110],
]
  .map(([x, y]) => `<rect x="${x - 2}" y="${y - 3}" width="4" height="6" rx="1" fill="#ffd9a0"/>`)
  .join('')}<path d="M150 8 L150 0" stroke="#c890ff" stroke-width="1.4"/></svg>`;
const CHEST_SVG =
  '<svg viewBox="0 0 46 40" aria-hidden="true"><path d="M4 18 H42 V36 Q42 38 40 38 H6 Q4 38 4 36Z" fill="#8a4a1c" stroke="#3a1a06" stroke-width="1.4"/><path d="M4 18 Q4 4 23 4 Q42 4 42 18Z" fill="#b0642a" stroke="#3a1a06" stroke-width="1.4"/><path d="M4 18 H42 M13 5 V38 M33 5 V38" stroke="#ffcf6b" stroke-width="2.4"/><rect x="19" y="15" width="8" height="9" rx="1.5" fill="#ffcf6b" stroke="#6a3e0a"/><path d="M9 10 Q14 7 18 8" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" fill="none"/></svg>';
export { CHEST_SVG, COIN, LOCK, SHARD, TOWERART, foeURL, gemImg, gemURL, heroPortrait, preloadBattle, stageLook, star };
