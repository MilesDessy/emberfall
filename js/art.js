import { CHAPTERS, FOES, HEROES, NAME, TIER_NUMERALS } from './data.js';
import { $ } from './ui/dom.js';

/* Every picture is a file under art/, found by the name of what it shows. tools/art/ paints them. */
const GEM_FILES = NAME.map((element) => element.toLowerCase());
const gemURL = (element) => `art/gems/${GEM_FILES[element]}.webp`;
/* The same stone, in the same place, with a thorny vine wound around it. */
const rootedGemURL = (element) => `art/gems/${GEM_FILES[element]}-rooted.webp`;
/* The same stone again, with the numeral of its tier set into it in metal. */
const powerGemURL = (element, tier) => `art/gems/${GEM_FILES[element]}-power-${tier}.webp`;
const gemImg = (element) => `<img src="${gemURL(element)}" alt="" draggable="false">`;
const foeURL = (foeKey) => `art/foes/${foeKey}.webp`;
/* The share of its square that each foe's figure takes along its larger side, as tools/art/art.json records it
   (figureScale). A battle draws every foe in the same box, which is what makes a goblin stand smaller than an
   ogre. A stage's bubble on the map shows one foe alone, so it draws the square larger by the inverse (--w, in
   percent of the bubble) and every figure fills its bubble. */
const FOE_FIGURE_SCALE = {
  goblin: 0.6,
  imp: 0.6,
  wisp: 0.55,
  golem: 0.9,
  wolf: 0.75,
  wyrm: 1,
  troll: 0.9,
  shard: 0.7,
  wraith: 0.8,
  lich: 0.9,
  ogre: 0.95,
  witch: 0.8,
  yeti: 0.95,
  knight: 0.9,
  thorn: 0.55,
  weaver: 0.75,
  beetle: 0.65,
  bloom: 0.9,
  viper: 0.85,
  treant: 1,
};
/* How far down its square a foe's figure begins, in percent: the figure stands on the square's bottom margin
   and takes its scale of what is left. A wide, low creature begins a little lower than this says. */
const PICTURE_MARGIN_RATIO = 0.04;
const foeFigureTopPct = (foeKey) =>
  Math.round(100 * (1 - PICTURE_MARGIN_RATIO - FOE_FIGURE_SCALE[foeKey] / (1 + 2 * PICTURE_MARGIN_RATIO)));
const BUBBLE_WIDTH_PCT_AT_FULL_SCALE = 86;
const foeBubbleImg = (foeKey) =>
  `<img src="${foeURL(foeKey)}" alt="" draggable="false" style="--w:${Math.round(BUBBLE_WIDTH_PCT_AT_FULL_SCALE / FOE_FIGURE_SCALE[foeKey])}">`;
const heroURL = (heroIndex) => `art/heroes/${HEROES[heroIndex].n.toLowerCase()}.webp`;
function heroPortrait(heroIndex, isEvolved) {
  const badge = isEvolved ? `<span class="evo">${star(true)}</span>` : '';
  return `<span class="ring${isEvolved ? ' ev' : ''}"><img src="${heroURL(heroIndex)}" alt="" draggable="false">${badge}</span>`;
}

/* A battle names the look of its stage by number: a chapter's `bg`, or 2 in the tower. The name is the
   picture's file and the class the stage takes, which colours its drifting sparks. */
const STAGE_LOOKS = ['ashen-vale', 'frostfang-peaks', 'endless-tower', 'thornwild'];
const stageURL = (bgKey) => `art/backgrounds/${STAGE_LOOKS[bgKey]}.webp`;
const mapURL = (bgKey) => `art/maps/${STAGE_LOOKS[bgKey]}.webp`;
/* A picture as the value of a CSS custom property, which is how a template hands the stylesheet the picture
   to lay its shades and frames over. The address is made whole: browsers disagree on what a relative one in
   a custom property is relative to, the page or the stylesheet. */
const cssPicture = (url) => `url('${new URL(url, document.baseURI).href}')`;
function stageLook(bgKey) {
  const stage = $('stage');
  for (const look of STAGE_LOOKS) stage.classList.toggle(look, look === STAGE_LOOKS[bgKey]);
  $('bgart').src = stageURL(bgKey);
}
/* Read only by screens deployed before battlePictures, which a browser can hold beside this file for a few
   minutes: CLAUDE.md lists it under "Held for a later deploy". */
function preloadBattle(bgKey) {
  for (const url of [...GEM_FILES.keys()].map(gemURL).concat(stageURL(bgKey))) new Image().src = url;
}

/* What can become of a gem in a battle: it freezes, under the ice the stylesheet lays over it (.gem.ice), it is
   rooted, or it is left as a power gem. */
const TIERS = TIER_NUMERALS.map((_, tier) => tier).slice(1);
const CHANGED_GEM_PICTURES = [
  'art/ui/ice.webp',
  ...GEM_FILES.flatMap((_, element) => [rootedGemURL(element), ...TIERS.map((tier) => powerGemURL(element, tier))]),
];

/* What a battle draws from its first wave to its last, beside its effects (js/ui/fx.js). */
const battlePictures = ({ foes, heroes, bgKey }) => [
  stageURL(bgKey),
  ...foes.map(foeURL),
  ...heroes.map(heroURL),
  ...GEM_FILES.map((_, element) => gemURL(element)),
  ...CHANGED_GEM_PICTURES,
];
/* Fetches a picture and holds on to it for the length of the visit: a browser may forget one that nothing on
   the page shows, and a foe of the next wave would then be fetched again in front of the player. */
const heldPictures = new Map();
function holdPicture(url) {
  if (!heldPictures.has(url)) {
    const picture = new Image();
    // Not held, so that the next battle that needs it asks again.
    picture.onerror = () => heldPictures.delete(url);
    picture.src = url;
    heldPictures.set(url, picture);
  }
  return heldPictures.get(url);
}

/* ---------- the painted pieces of the interface, under art/ui/ ---------- */
/* The pieces a script draws. The oak, the iron, the brass, the bracket and the ring are drawn by the stylesheet,
   on every screen. */
const PIECE_URL = Object.fromEntries(
  ['coin', 'shard', 'star', 'chest', 'logo', 'victory', 'defeated'].map((name) => [name, `art/ui/${name}.webp`]),
);
const piece = (name, className) => `<img class="${className}" src="${PIECE_URL[name]}" alt="" draggable="false">`;
const COIN = piece('coin', 'ico'),
  SHARD = piece('shard', 'ico shard'),
  CHEST = piece('chest', 'loot');
/* The size is on the picture too, for a stylesheet from before the star was painted, which can stand beside this
   script for a few minutes and says nothing of it. */
const star = (isEarned) =>
  piece('star', `star${isEarned ? '' : ' off'}`).replace('<img', '<img width="16" height="16"');
const LOGO = `<img src="${PIECE_URL.logo}" alt="Emberfall" draggable="false">`;
/* How a battle ended, as painted lettering. The size is on the picture for the same reason as the star's. */
const resultTitle = (name, word) =>
  `<h2 class="result"><img width="270" height="90" src="${PIECE_URL[name]}" alt="${word}" draggable="false"></h2>`;
const VICTORY_TITLE = resultTitle('victory', 'Victory'),
  DEFEATED_TITLE = resultTitle('defeated', 'Defeated');
/* The four brackets that cap a panel's corners: put them first inside a .panel. */
const CORNERS = ['tl', 'tr', 'bl', 'br'].map((corner) => `<i class="cnr ${corner}"></i>`).join('');

/* ---------- every picture above ---------- */
/* Taken from the tables that draw them, so that a hero, a foe or a chapter added to the game is in it without
   a line here. The game fetches these ahead (js/ui/app-shell.js): a battle in a chapter the player has not
   reached must not be blank boxes, on a slow connection or with none. */
const everyPicture = () => [
  ...HEROES.map((_, heroIndex) => heroURL(heroIndex)),
  ...Object.keys(FOES).map(foeURL),
  ...GEM_FILES.map((_, element) => gemURL(element)),
  ...STAGE_LOOKS.map((_, bgKey) => stageURL(bgKey)),
  ...CHAPTERS.map((chapter) => mapURL(chapter.bg)),
  ...Object.values(PIECE_URL),
  ...CHANGED_GEM_PICTURES,
];

/* ---------- a glyph drawn in the page. The metal gradient it fills with is in index.html; it names a plain
   colour after its gradient, for a page from before the gradients moved there, which a phone can hold for a
   few minutes beside these scripts: without it the padlock is drawn hollow. ---------- */
const LOCK =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="18" width="18" height="14" rx="3" fill="url(#metal) #a6b0c0"/><path d="M14.5 18v-4a5.5 5.5 0 0 1 11 0v4" stroke="#a6b0c0" stroke-width="2.6" fill="none"/><circle cx="20" cy="24.5" r="1.8" fill="#2e3542"/></svg>';
export {
  CHEST,
  COIN,
  CORNERS,
  DEFEATED_TITLE,
  LOCK,
  LOGO,
  SHARD,
  VICTORY_TITLE,
  battlePictures,
  cssPicture,
  everyPicture,
  foeBubbleImg,
  foeFigureTopPct,
  foeURL,
  gemImg,
  gemURL,
  heroPortrait,
  holdPicture,
  mapURL,
  powerGemURL,
  preloadBattle,
  rootedGemURL,
  stageLook,
  stageURL,
  star,
};
