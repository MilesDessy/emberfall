/* What every effect of a battle looks like, as data: js/ui/fx.js plays these and nothing here touches the page.
   To add or tune an effect, change its entry.

   A recipe is a list of parts, and a part is one painted texture from art/effects/ in motion:
     texture   its file name, or five names when the texture follows the element (fire, water, nature, light, dark)
     over      the place it is played on, once for each thing in that place (default 'target')
     size      its side as a fraction of the shorter side of that thing's box, or [width, height] as fractions
               of the box's own width and height
     from, to  how it starts and ends: { on, at, scale, turns }. `on` names another place to start or end
               on; `at` is a point of the box ([0, 0] its top left corner, [1, 1] its bottom right, default its
               centre); `turns` counts whole turns
     ms        how long it lasts, at the speed a player sees
     delayMs   how long after the recipe starts, plus eachMs for each next thing of the place
     count     that many copies, each staggerMs after the last, set apart from `spread[0]` to `spread[1]` box widths
     most      at most that many things of the place get one
     fade      [in, out]: the fractions of its time spent appearing and vanishing
     bend      how far its path bows out, as a fraction of the path's length
     aim       a texture painted pointing somewhere points along its path, and does not turn
     soft      'sides' or 'ends': its left and right edges, or its top and bottom, fade out. For a texture
               painted up to the edge of its picture
     ease      a CSS easing (default ease-out)
   Whoever plays a recipe waits `landsMs`, the moment the effect reaches what it hits, and the rest plays on by
   itself. Without `landsMs` they wait for the whole effect. */

/* The way a texture points as painted, in degrees clockwise from pointing right. */
const POINTS_DEG = { fireball: 90, 'ice-shard': 90, 'fire-slash': -135, comet: 90, 'water-bolt': -90 };

const ORB = ['fireball', 'water-bolt', 'leaf-swirl', 'star-burst', 'shadow-burst'],
  BURST = ['fire-burst', 'water-burst', 'leaf-swirl', 'star-burst', 'shadow-burst'];
const SWELLS = { from: { scale: 0.3 }, to: { scale: 1.15 }, fade: [0, 0.6] },
  FLIES = { from: { on: 'source', scale: 0.55 }, to: {}, aim: true, fade: [0.1, 0], ease: 'ease-in' };
const TEAM_BLOW = { texture: 'impact', size: 1.3, ms: 280, ...SWELLS },
  PLAIN_BLOW = { landsMs: 90, parts: [TEAM_BLOW] };

const RECIPES = {
  /* ---------- a match: `target` the cleared cells, `source` the cells that feed the hero at `target` ---------- */
  match: { parts: [{ texture: BURST, size: 1.6, ms: 320, most: 14, ...SWELLS }] },
  charge: {
    parts: [
      {
        texture: 'comet',
        over: 'source',
        size: 1.7,
        ms: 400,
        eachMs: 30,
        most: 5,
        count: 2,
        staggerMs: 45,
        from: { scale: 0.8 },
        to: { on: 'target', scale: 0.5 },
        bend: 0.3,
        aim: true,
        fade: [0.15, 0.15],
        ease: 'ease-in',
      },
    ],
  },
  rootsBroken: {
    parts: [{ texture: 'leaf-swirl', size: 1.6, ms: 360, from: { scale: 0.4 }, to: { turns: 0.3 }, fade: [0, 0.6] }],
  },

  /* ---------- a hero's gem attack: `source` the portrait, `target` the foe ---------- */
  heroShot: { parts: [{ texture: ORB, size: 0.42, ms: 170, bend: 0.12, ...FLIES, to: { turns: 0.5 } }] },
  hit: { parts: [{ texture: 'impact', size: 0.8, ms: 260, ...SWELLS }] },
  strongHit: {
    parts: [
      { texture: 'impact', size: 1.35, ms: 340, ...SWELLS },
      { texture: BURST, size: 1.15, ms: 380, ...SWELLS },
    ],
  },
  kill: {
    parts: [
      {
        texture: 'star-burst',
        size: 1.3,
        ms: 460,
        from: { scale: 0.4 },
        to: { scale: 1.4, turns: 0.1 },
        fade: [0, 0.8],
      },
    ],
  },

  /* ---------- power gems: `source` the gems' cells, `target` the board or the stage ---------- */
  powerMade: { parts: [{ texture: 'star-burst', size: 2, ms: 340, ...SWELLS }] },
  powerSpent: {
    landsMs: 180,
    parts: [
      {
        texture: 'star-burst',
        over: 'source',
        size: 5,
        ms: 480,
        from: { scale: 0.15 },
        to: { turns: 0.12 },
        fade: [0, 0.55],
      },
      { texture: 'lightning', over: 'source', size: [7, 1.6], ms: 400, from: {}, to: { scale: 1.05 }, fade: [0, 0.55] },
      {
        texture: 'lightning',
        over: 'source',
        size: [6, 1.6],
        ms: 400,
        delayMs: 60,
        from: { turns: 0.25 },
        to: { turns: 0.25, scale: 1.05 },
        fade: [0, 0.55],
      },
    ],
  },
  powerPair: {
    landsMs: 300,
    parts: [
      { texture: 'impact', over: 'source', size: 3.2, ms: 380, ...SWELLS },
      {
        texture: 'star-burst',
        size: 1.5,
        ms: 700,
        delayMs: 80,
        from: { scale: 0.1 },
        to: { turns: 0.2 },
        fade: [0, 0.5],
      },
      { texture: 'lightning', size: [1.1, 0.5], ms: 520, delayMs: 80, from: {}, to: { scale: 1.05 }, fade: [0, 0.5] },
      {
        texture: 'lightning',
        size: [1.1, 0.5],
        ms: 520,
        delayMs: 160,
        from: { turns: 0.25 },
        to: { turns: 0.25, scale: 1.05 },
        fade: [0, 0.5],
      },
      {
        texture: 'star-burst',
        size: 1,
        ms: 520,
        delayMs: 260,
        from: { scale: 0.3, turns: 0.1 },
        to: { scale: 1.3, turns: 0.3 },
        fade: [0, 0.6],
      },
    ],
  },
  sweep: {
    parts: [{ texture: BURST, size: 1.15, ms: 560, from: { scale: 0.4 }, to: { scale: 1.15 }, fade: [0.1, 0.5] }],
  },
  /* Played only by a battle view from before power gems had tiers, which a phone may still hold: they wait
     under "Held for a later deploy" in CLAUDE.md. */
  lineBlast: {
    landsMs: 120,
    parts: [
      { texture: 'lightning', size: [1.04, 1.5], ms: 360, from: {}, to: { scale: 1.04 }, fade: [0, 0.55] },
      { texture: 'star-burst', over: 'source', size: 2, ms: 300, ...SWELLS },
    ],
  },
  prismBlast: {
    landsMs: 140,
    parts: [
      {
        texture: 'star-burst',
        over: 'source',
        size: 5,
        ms: 440,
        from: { scale: 0.15 },
        to: { turns: 0.12 },
        fade: [0, 0.55],
      },
      { texture: 'impact', size: 1.4, ms: 300, delayMs: 80, eachMs: 15, most: 10, ...SWELLS },
    ],
  },

  /* ---------- specials: `source` the caster, `target` the foes it hits, and the places named below ---------- */
  cast: {
    parts: [{ texture: BURST, size: 1.7, ms: 450, from: { scale: 0.5 }, to: { scale: 1.35 }, fade: [0.1, 0.5] }],
  },
  'skill.strike': {
    landsMs: 280,
    parts: [
      {
        texture: 'fire-slash',
        size: 1.4,
        ms: 300,
        from: { at: [-0.2, -0.6], scale: 0.7 },
        to: { at: [0.45, 0.45] },
        aim: true,
        fade: [0.1, 0.3],
        ease: 'ease-in',
      },
      { texture: 'fire-burst', size: 1.6, ms: 420, delayMs: 240, ...SWELLS },
    ],
  },
  'skill.wave': {
    landsMs: 380,
    parts: [
      {
        texture: 'wave',
        over: 'stage',
        size: [1, 1.1],
        ms: 750,
        from: { at: [-0.6, 0.6] },
        to: { at: [1.6, 0.6] },
        fade: [0.1, 0.15],
        ease: 'linear',
        soft: 'sides',
      },
      { texture: 'water-burst', size: 1.2, ms: 400, delayMs: 260, eachMs: 120, ...SWELLS },
    ],
  },
  'skill.reap': {
    landsMs: 220,
    parts: [
      {
        texture: 'shadow-slash',
        size: 1.5,
        ms: 450,
        from: { scale: 0.5, turns: -0.25 },
        to: { scale: 1.25, turns: 0.3 },
        fade: [0.05, 0.4],
      },
    ],
  },
  'skill.heal': {
    landsMs: 350,
    parts: [
      {
        texture: 'leaf-swirl',
        over: 'heroes',
        size: 1.5,
        ms: 650,
        eachMs: 50,
        from: { at: [0.5, 0.9], scale: 0.5 },
        to: { at: [0.5, 0.15], scale: 1.15, turns: 0.5 },
        fade: [0.15, 0.4],
      },
    ],
  },
  'skill.seal': {
    landsMs: 380,
    parts: [
      {
        texture: 'light-beam',
        over: 'foes',
        size: [1.1, 1.5],
        ms: 600,
        from: { at: [0.5, 0.25], scale: 0.9 },
        to: { at: [0.5, 0.25] },
        fade: [0.12, 0.45],
        soft: 'ends',
      },
      {
        texture: 'sun-seal',
        over: 'foes',
        size: [1, 0.34],
        ms: 700,
        delayMs: 80,
        from: { at: [0.5, 0.93], scale: 0.3 },
        to: { at: [0.5, 0.93] },
        fade: [0.1, 0.4],
      },
    ],
  },
  'skill.rally': {
    landsMs: 450,
    parts: [
      {
        texture: 'fireball',
        over: 'stage',
        size: 0.34,
        ms: 420,
        count: 10,
        staggerMs: 45,
        spread: [-0.42, 0.42],
        from: { at: [0.42, -0.25] },
        to: { at: [0.58, 0.8] },
        aim: true,
        fade: [0.1, 0.2],
        ease: 'ease-in',
      },
      { texture: 'fire-burst', over: 'heroes', size: 1.5, ms: 420, delayMs: 380, eachMs: 40, ...SWELLS },
    ],
  },
  'skill.aegis': {
    landsMs: 350,
    parts: [
      {
        texture: 'shield',
        over: 'heroes',
        size: 1.5,
        ms: 700,
        eachMs: 40,
        from: { scale: 0.5 },
        to: { scale: 1.1 },
        fade: [0.15, 0.35],
      },
    ],
  },
  'skill.night': {
    landsMs: 320,
    parts: [
      {
        texture: 'shadow-burst',
        over: 'board',
        size: 1.25,
        ms: 650,
        from: { scale: 0.4 },
        to: { scale: 1.3, turns: 0.6 },
        fade: [0.15, 0.45],
      },
      { texture: 'shadow-burst', over: 'cells', size: 1.6, ms: 340, delayMs: 180, eachMs: 30, most: 12, ...SWELLS },
    ],
  },
  'skill.shatter': {
    landsMs: 380,
    parts: [
      {
        texture: 'ice-shard',
        over: 'cells',
        size: 1.7,
        ms: 280,
        eachMs: 35,
        most: 9,
        from: { at: [0.5, -3.2] },
        to: { at: [0.5, 0.2] },
        fade: [0.1, 0.1],
        ease: 'ease-in',
      },
      { texture: 'frost-burst', over: 'cells', size: 1.9, ms: 320, delayMs: 260, eachMs: 35, most: 9, ...SWELLS },
    ],
  },

  /* ---------- a foe's move: `source` the foe, `target` the team ---------- */
  'move.attack': PLAIN_BLOW,
  'move.bite': PLAIN_BLOW,
  'move.slam': PLAIN_BLOW,
  'move.freeze': PLAIN_BLOW,
  'move.roots': PLAIN_BLOW,
  'move.bolt': {
    landsMs: 200,
    parts: [
      { texture: 'ice-shard', size: 0.9, ms: 200, ...FLIES },
      { texture: 'frost-burst', size: 1.4, ms: 320, delayMs: 180, ...SWELLS },
    ],
  },
  'move.hex': {
    landsMs: 220,
    parts: [
      { texture: 'shadow-burst', size: 0.9, ms: 220, ...FLIES, to: { turns: 0.5 } },
      { ...TEAM_BLOW, delayMs: 200 },
    ],
  },
  'move.venom': {
    landsMs: 220,
    parts: [
      { texture: 'poison-cloud', size: 1.1, ms: 220, ...FLIES, to: { turns: 0.5 } },
      { ...TEAM_BLOW, size: 1.7, delayMs: 200 },
    ],
  },
  'move.smash': {
    landsMs: 110,
    parts: [
      { ...TEAM_BLOW, size: 2.2, ms: 340 },
      { texture: 'star-burst', size: 1.6, ms: 300, ...SWELLS },
    ],
  },
  'move.nova': { landsMs: 160, parts: [{ texture: 'frost-burst', size: 3.4, ms: 520, ...SWELLS }] },
  'move.cleave': {
    landsMs: 140,
    parts: [
      { texture: 'frost-burst', size: 2.6, ms: 460, ...SWELLS },
      { ...TEAM_BLOW, size: 2, ms: 340 },
    ],
  },
  'move.erupt': {
    landsMs: 200,
    parts: [
      {
        texture: 'fireball',
        size: 0.9,
        ms: 260,
        count: 5,
        staggerMs: 45,
        spread: [-0.4, 0.4],
        from: { at: [0.5, -2.6] },
        to: { at: [0.5, 0.4] },
        aim: true,
        fade: [0.1, 0.15],
        ease: 'ease-in',
      },
      { texture: 'fire-burst', size: 3, ms: 480, delayMs: 180, ...SWELLS },
    ],
  },
  'move.quake': {
    landsMs: 120,
    parts: [{ ...TEAM_BLOW, size: 1.8, ms: 320, count: 3, staggerMs: 70, spread: [-0.35, 0.35] }],
  },
  'move.spores': {
    landsMs: 200,
    parts: [
      {
        texture: 'poison-cloud',
        size: 2.4,
        ms: 600,
        from: { scale: 0.4 },
        to: { scale: 1.1, turns: 0.4 },
        fade: [0.15, 0.45],
      },
    ],
  },
  'move.drain': {
    landsMs: 120,
    parts: [
      TEAM_BLOW,
      {
        texture: 'shadow-burst',
        over: 'source',
        size: 0.5,
        ms: 380,
        delayMs: 100,
        from: { on: 'target', scale: 0.5 },
        to: { turns: 0.6 },
        bend: 0.2,
        fade: [0.1, 0.2],
      },
    ],
  },
  'move.guard': {
    landsMs: 200,
    parts: [
      {
        texture: 'shield',
        over: 'source',
        size: 1,
        ms: 650,
        from: { scale: 0.5 },
        to: { scale: 1.05 },
        fade: [0.15, 0.4],
      },
    ],
  },

  /* ---------- what a move leaves behind, and what mends: `target` what it touches ---------- */
  'afflict.frozenCells': { parts: [{ texture: 'frost-burst', size: 1.7, ms: 320, eachMs: 40, ...SWELLS }] },
  'afflict.rootedCells': {
    parts: [
      {
        texture: 'leaf-swirl',
        size: 1.6,
        ms: 360,
        eachMs: 40,
        from: { scale: 0.4, turns: -0.3 },
        to: {},
        fade: [0, 0.5],
      },
    ],
  },
  'afflict.poison': {
    parts: [
      {
        texture: 'poison-cloud',
        size: 2,
        ms: 500,
        from: { scale: 0.4 },
        to: { scale: 1.1, turns: 0.3 },
        fade: [0.1, 0.5],
      },
    ],
  },
  aegisBlock: {
    parts: [{ texture: 'shield', size: 1.5, ms: 380, from: { scale: 0.8 }, to: { scale: 1.05 }, fade: [0, 0.6] }],
  },
  teamHeal: { parts: [{ texture: 'star-burst', size: 1.4, ms: 360, ...SWELLS }] },
  foeHeal: {
    parts: [
      {
        texture: 'leaf-swirl',
        size: 0.9,
        ms: 500,
        from: { at: [0.5, 0.8], scale: 0.5 },
        to: { at: [0.5, 0.3], turns: 0.4 },
        fade: [0.15, 0.4],
      },
    ],
  },
  shockwave: {
    landsMs: 160,
    parts: [
      {
        texture: 'shock-ring',
        size: [1.1, 0.7],
        ms: 480,
        from: { scale: 0.2 },
        to: { scale: 1.15 },
        fade: [0, 0.5],
      },
    ],
  },
};

/* How a thing already on the page moves: keyframes for the Web Animations API. `holds` keeps the last frame. */
const still = { transform: 'none' };
const MOTIONS = {
  shatter: {
    ms: 230,
    holds: true,
    frames: [
      { transform: 'scale(1)', opacity: 1 },
      { transform: 'scale(1.3)', opacity: 1, offset: 0.35 },
      { transform: 'scale(.2) rotate(50deg)', opacity: 0 },
    ],
  },
  swell: { ms: 400, frames: [still, { transform: 'scale(1.28)' }, still] },
  hop: { ms: 240, frames: [still, { transform: 'translateY(-10px)' }, still] },
  surge: { ms: 450, frames: [still, { transform: 'translateY(-12px) scale(1.16)' }, still] },
  recoil: { ms: 220, frames: [still, { transform: 'translateY(-4%) scale(.96) rotate(-2deg)' }, still] },
  bigRecoil: { ms: 300, frames: [still, { transform: 'translateY(-8%) scale(.9) rotate(-5deg)' }, still] },
  dissolve: {
    ms: 420,
    holds: true,
    frames: [
      { ...still, opacity: 1 },
      { transform: 'translateY(-12%) scale(1.15)', opacity: 0 },
    ],
  },
  lunge: { ms: 220, frames: [still, { transform: 'translateY(14px) scale(1.08)' }, still] },
  bigLunge: {
    ms: 320,
    frames: [
      still,
      { transform: 'translateY(-8px) scale(.95)', offset: 0.3 },
      { transform: 'translateY(24px) scale(1.18)', offset: 0.7 },
      still,
    ],
  },
  shake: {
    ms: 350,
    frames: [still, ...[-6, 6, -4, 3].map((px) => ({ transform: `translateX(${px}px)` })), still],
  },
  quake: {
    ms: 260,
    frames: [still, ...[-9, 9, -6, 4].map((px) => ({ transform: `translate(${px}px,${-px / 3}px)` })), still],
  },
  number: {
    ms: 900,
    holds: true,
    frames: [
      { transform: 'translate(-50%,-40%) scale(.8)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: 0.12 },
      { transform: 'translate(-50%,-70%) scale(1)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%,-85%) scale(1)', opacity: 0 },
    ],
  },
  callout: {
    ms: 300,
    frames: [
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.15)', opacity: 1 },
      { transform: 'scale(1)', opacity: 1 },
    ],
  },
};
/* The textures a battle can play: those of the recipes every battle shares, of its heroes' specials and of its
   foes' moves. A recipe named after a special or a move belongs to that one alone. */
const texturesOf = (recipeNames) => [
  ...new Set(recipeNames.flatMap((name) => RECIPES[name].parts.flatMap((part) => part.texture))),
];
function texturesFor(skills, moves) {
  const own = new Set([...skills.map((skill) => `skill.${skill}`), ...moves.map((move) => `move.${move}`)]),
    isPlayed = (name) => own.has(name) || !/^(skill|move)\./.test(name);
  return texturesOf(Object.keys(RECIPES).filter(isPlayed));
}
/* The textures of every battle there can be, for the game that is installed (see everyPicture in js/art.js). */
const everyTexture = () => texturesOf(Object.keys(RECIPES));
export { MOTIONS, POINTS_DEG, RECIPES, everyTexture, texturesFor };
