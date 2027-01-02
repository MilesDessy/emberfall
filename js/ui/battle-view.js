import { COL, COLS, ELEMENTS, FOES, HEROES, MOVES, NAME, ROWS, TIER, TIER_NUMERALS, TUNING, asPct } from '../data.js';
import { adv, beatBy, foeMoveKey, spDesc } from '../rules.js';
import { persist, save } from '../save.js';
import {
  foeFigureTopPct,
  foeURL,
  cssPicture,
  gemImg,
  gemURL,
  heroPortrait,
  powerGemURL,
  rootedGemURL,
  stageLook,
} from '../art.js';
import { S, aimAt, pauseTurnTimer, resumeTurnTimer, special, trySwap } from '../battle.js';
import { $ } from './dom.js';
import { playEffect, playMotion, showNumber } from './fx.js';
import { RECIPES } from './fx-recipes.js';
import { setSpeed, wait } from './pace.js';

const boardEl = $('board'),
  wrapEl = $('wrap'),
  foesEl = $('foes'),
  teamEl = $('team'),
  infoEl = $('info'),
  timerEl = $('timer');
/* How long the player is given to read what a blow did, once it has landed. */
const HIT_READ_MS = 70,
  MOVE_READ_MS = 260;
/* The clock turns red for the last part of its time. */
const LOW_TIME_FRACTION = 0.3;
const DEFAULT_INFO = `Match 3, then keep matching for ${TUNING.comboSeconds} seconds`,
  RUN_INFO = 'Keep matching! A swap that matches nothing ends your turn.',
  STICKY = { sticky: true },
  TITLE_COLOUR = '#ffcf6b',
  HEAL_COLOUR = '#7dffaa';

function replay(el, className) {
  el.classList.remove(className);
  /* Reading the size makes the browser forget the animation, so that adding the class starts it again. */
  el.offsetWidth;
  el.classList.add(className);
}

/* ---------- the info line ---------- */
let isInfoSticky = false;
/* One message at a time. A plain one gives way when the player's next turn starts; a sticky one stays
   through that turn, until the move the player then makes has played out. */
function say(content, { sticky = false, hot = false } = {}) {
  infoEl.textContent = '';
  infoEl.append(content);
  infoEl.classList.toggle('hot', hot);
  isInfoSticky = sticky;
}
function emphasised(strongText, rest) {
  const line = document.createElement('span'),
    strong = document.createElement('b');
  strong.textContent = strongText;
  line.append(strong, rest);
  return line;
}
function sayReady(slot) {
  const hero = HEROES[S.team[slot]];
  say(emphasised(`${hero.sp} is ready!`, ` Tap ${hero.n} to use it.`), { hot: true });
}
function pointAtHero(slot) {
  const hero = HEROES[S.team[slot]],
    coach = document.createElement('div');
  $('coach')?.remove();
  coach.id = 'coach';
  coach.textContent = `Tap ${hero.n} to unleash ${hero.sp}`;
  teamEl.appendChild(coach);
  const heroBox = teamEl.children[slot].getBoundingClientRect(),
    coachBox = coach.getBoundingClientRect();
  coach.style.setProperty('--ax', heroBox.left + heroBox.width / 2 - coachBox.left + 'px');
}
function skillReady(slot) {
  sayReady(slot);
  try {
    navigator.vibrate && navigator.vibrate([25, 40, 25]);
  } catch {
    // Some browsers throw when the page has not been touched yet; the buzz is a nicety.
  }
  if (!save.tipSkill) pointAtHero(slot);
}

/* ---------- the board ---------- */
/* From the board's outer edge to its first gem: its border and its padding. */
const BOARD_EDGE_PX = 5;
let gemEl = [],
  cell = 50,
  sel = -1,
  hasShownPowerGemTip = false;
const rowOf = (i) => (i / COLS) | 0,
  colOf = (i) => i % COLS;
function placeRC(gem, row, col) {
  gem.style.transform = `translate(${col * cell}px,${row * cell}px)`;
}
function place(gem, i) {
  if (gem) placeRC(gem, rowOf(i), colOf(i));
}
/* The stylesheet reads the element off the gem: the light inside a power gem is its own. */
function cutStone(gem, colour) {
  gem.dataset.element = colour;
  gem.innerHTML = gemImg(colour);
  showStone(gem);
}
/* A rooted gem and a power gem are other pictures of the same gem, so that they light up, tremble and shatter like
   any other. Roots hide the numeral in the stone; a lettered one then stands in front of them (.tier). */
function stoneURL(gem) {
  const { element, tier, tierToCome } = gem.dataset;
  if (tierToCome) return powerGemURL(element, tierToCome);
  if (gem.classList.contains('vine')) return rootedGemURL(element);
  return tier ? powerGemURL(element, tier) : gemURL(element);
}
/* The picture of a gem is also the shape its inner light is cut to (.held). */
function showStone(gem) {
  const url = stoneURL(gem);
  gem.firstElementChild.src = url;
  gem.style.setProperty('--stone', cssPicture(url));
}
function setRooted(gem, isRooted) {
  gem.classList.toggle('vine', isRooted);
  showStone(gem);
}
function mkGem(colour, row, col) {
  const gem = document.createElement('div');
  gem.className = 'gem';
  cutStone(gem, colour);
  placeRC(gem, row, col);
  boardEl.appendChild(gem);
  return gem;
}
function setBoardSize() {
  boardEl.style.width = cell * COLS + 'px';
  boardEl.style.height = cell * ROWS + 'px';
}
/* The board gives up cell size, down to `smallestCell`, until the stage above it is `wantedHeight` tall. */
function shrinkBoardFor(stage, wantedHeight, smallestCell) {
  if (stage.clientHeight >= wantedHeight || cell <= smallestCell) return;
  cell = Math.max(smallestCell, cell - Math.ceil((wantedHeight - stage.clientHeight) / ROWS));
  setBoardSize();
}
function size() {
  if ($('app').hidden) return;
  const stage = $('stage');
  cell = Math.max(30, Math.floor(Math.min(wrapEl.clientWidth - 10, 464) / COLS));
  setBoardSize();
  shrinkBoardFor(stage, 200, 48);
  shrinkBoardFor(stage, 140, 30);
  fitFoes();
  document.documentElement.style.setProperty('--cell', cell + 'px');
  boardEl.classList.add('nt');
  gemEl.forEach(place);
  boardEl.offsetHeight;
  boardEl.classList.remove('nt');
}
function buildGems() {
  boardEl.innerHTML = '';
  boardEl.classList.add('nt');
  gemEl = S.board.map((colour, i) => {
    const gem = mkGem(colour, rowOf(i), colOf(i));
    gem.classList.toggle('ice', S.ice[i] > 0);
    setRooted(gem, S.vine[i] > 0);
    setPw(gem, S.pw[i]);
    return gem;
  });
  boardEl.offsetHeight;
  boardEl.classList.remove('nt');
}
const layersOver = (gem) => gem.querySelectorAll('.held, .tier');
function setPw(gem, tier) {
  for (const layer of layersOver(gem)) layer.remove();
  gem.classList.remove('pw1', 'pw2', 'pw3', 'pw4', 'holds');
  gem.dataset.tier = tier || '';
  gem.dataset.tierToCome = '';
  showStone(gem);
  if (!tier) return;
  gem.classList.add('pw' + tier, 'holds');
  gem.insertAdjacentHTML('beforeend', `<i class="held"></i><b class="tier">${TIER_NUMERALS[tier]}</b>`);
}
/* The effects that came with the tiers. A phone can hold, for a few minutes after a deploy, a table of recipes
   from before them: such an effect is then not played, and the battle goes on. */
const playIfKnown = (name, places) => (RECIPES[name] ? playEffect(name, places) : undefined);
/* While a run is on, a group large enough shows the power gem it will leave, where it will leave it. */
function showTiersToCome(powerGems) {
  const tierAt = new Map(powerGems.map(({ cell: i, tier }) => [gemEl[i], tier]));
  for (const gem of gemEl) {
    const tier = String(tierAt.get(gem) || '');
    if (tier === (gem.dataset.tierToCome || '')) continue;
    gem.dataset.tierToCome = tier;
    showStone(gem);
  }
}
/* While the clock of a run counts, neither the chart of elements nor leaving the battle is offered: a card over
   the board would stop the clock with the gems still in view. */
function offerTopBar(isOffered) {
  for (const id of ['retreat', 'elh']) $(id).disabled = !isOffered;
}
function emptyTimer() {
  timerEl.firstElementChild.style.transform = 'scaleX(0)';
  timerEl.classList.remove('low');
}
/* Where cells are in the window: an effect is placed on them, and they have no element of their own. */
function cellBoxes(cells) {
  const board = boardEl.getBoundingClientRect();
  return cells.map((i) => ({
    left: board.left + BOARD_EDGE_PX + colOf(i) * cell,
    top: board.top + BOARD_EDGE_PX + rowOf(i) * cell,
    width: cell,
    height: cell,
  }));
}
function swell(cells) {
  for (const i of cells) playMotion(gemEl[i].firstElementChild, 'swell');
}
function clearSel() {
  if (sel >= 0 && gemEl[sel]) gemEl[sel].classList.remove('sel');
  sel = -1;
}
function setSel(i) {
  clearSel();
  sel = i;
  gemEl[i].classList.add('sel');
}

/* ---------- foes, team and bars ---------- */
const FOE_GAP_PX = 4,
  FOES_SIDE_PADDING_PX = 8,
  FULL_LINE_UP = 3;
/* An ordinary foe's box is always its share of a full row of three, however many foes are there: a goblin
   met alone, or beside a boss, is then never drawn larger than a troll met in a trio, and the sizes painted
   into the pictures hold from one battle to the next. A boss takes the width the others leave. */
function foeBoxWidthsPx(rowPx, isBossAt) {
  const ordinaryPx = (rowPx - FOE_GAP_PX * (FULL_LINE_UP - 1)) / FULL_LINE_UP,
    ordinaryCount = isBossAt.filter((isBoss) => !isBoss).length,
    bossCount = isBossAt.length - ordinaryCount,
    bossPx = (rowPx - ordinaryCount * ordinaryPx - FOE_GAP_PX * (isBossAt.length - 1)) / bossCount;
  return isBossAt.map((isBoss) => (isBoss ? bossPx : ordinaryPx));
}
/* Every foe is drawn in a square box as large as the stage allows: as tall as what the name plate under a
   picture leaves, and no wider than its share of the row. How big a foe looks inside its box is painted
   into its picture. */
function fitFoes() {
  const stage = $('stage'),
    foes = [...foesEl.children];
  if (!foes.length) return;
  const picture = foes[0].querySelector('.spr'),
    tallestFoePx = Math.max(...foes.map((foe) => foe.offsetHeight)),
    aroundPicturePx = foesEl.offsetHeight - tallestFoePx + foes[0].offsetHeight - picture.offsetHeight,
    tallestPx = stage.clientHeight - aroundPicturePx,
    widthsPx = foeBoxWidthsPx(
      stage.clientWidth - FOES_SIDE_PADDING_PX,
      foes.map((foe) => foe.classList.contains('boss')),
    );
  foes.forEach((foe, i) => foe.style.setProperty('--fs', Math.floor(Math.min(tallestPx, widthsPx[i])) + 'px'));
}
function buildFoes() {
  foesEl.innerHTML = S.foes
    .map((f, i) => {
      const F = FOES[f.key];
      return `<button aria-label="${F.n}, ${NAME[F.e]}, weak to ${NAME[beatBy(F.e)]}" class="foe${F.isBoss ? ' boss' : ''}${f.hp <= 0 ? ' dead' : ''}" data-i="${i}"><span class="spr"><img src="${foeURL(f.key)}" alt=""><span class="wk"><img src="${gemURL(beatBy(F.e))}" alt=""></span><span class="cd tag iron" style="--top:${foeFigureTopPct(f.key)}%"></span><span class="rage"></span></span><span class="bar"><b></b><span class="nm"><i style="background:${COL[F.e]}"></i><span class="nt">${F.n}</span></span></span></button>`;
    })
    .join('');
  $('wave').textContent = S.mode === 'tower' ? `Floor ${S.floor}` : `Wave ${S.wave + 1} of ${S.waves.length}`;
  $('sname').textContent = S.name;
  updFoes();
  fitFoes();
}
function cooldownLabel(f) {
  const moveName = MOVES[foeMoveKey(f)].name || 'Attacks';
  return f.turnsUntilMove <= 1 ? `${moveName} next turn` : `${moveName} in ${f.turnsUntilMove}`;
}
function moodLabel(f) {
  if (f.hp <= 0) return '';
  if (f.guardTurnsLeft > 0) return 'GUARD';
  return FOES[f.key].isBoss && f.hp < f.max * TUNING.enragedBelowHealthFraction ? 'ENRAGED' : '';
}
function updFoes() {
  [...foesEl.children].forEach((el, i) => {
    const f = S.foes[i],
      bar = el.querySelector('.bar b'),
      cd = el.querySelector('.cd'),
      scale = `scaleX(${(f.hp / f.max).toFixed(4)})`;
    if (bar.style.transform !== scale) bar.style.transform = scale;
    cd.textContent = cooldownLabel(f);
    cd.classList.toggle('now', f.turnsUntilMove <= 1);
    el.querySelector('.rage').textContent = moodLabel(f);
    el.classList.toggle('tgt', i === S.tgt && f.hp > 0);
    el.classList.toggle('dead', f.hp <= 0);
  });
}
/* A foe that fell keeps its place while the blows of the turn still land around it, so that nothing aimed at
   a neighbour misses. When the player's turn comes round, those left standing close up over it. */
function closeRanks() {
  for (const foe of foesEl.children) foe.classList.toggle('gone', foe.classList.contains('dead'));
}
let wasReady = [];
function buildTeam() {
  teamEl.innerHTML = S.team
    .map((h, s) => {
      const H = HEROES[h];
      return `<button class="hero" data-i="${s}" aria-label="${H.n}, ${H.sp}"><span class="rdy tag" aria-hidden="true">READY</span>${heroPortrait(h, S.ev[s])}<span class="ch"><b style="background:linear-gradient(90deg,${COL[H.e]},#fff);color:${COL[H.e]}"></b></span></button>`;
    })
    .join('');
}
function renderTeam() {
  if (!teamEl.children.length) buildTeam();
  let newlyReady = -1;
  [...teamEl.querySelectorAll('.hero')].forEach((el, s) => {
    const H = HEROES[S.team[s]],
      isReady = S.charges[s] >= 100;
    el.querySelector('.ch b').style.width = S.charges[s] + '%';
    el.classList.toggle('ready', isReady);
    el.setAttribute('aria-label', `${H.n}, ${H.sp}${isReady ? ', ready, tap to use' : ''}`);
    if (isReady && !wasReady[s]) newlyReady = s;
    wasReady[s] = isReady;
  });
  if (newlyReady >= 0) skillReady(newlyReady);
}
function updHp() {
  $('hpbar').firstElementChild.style.transform = `scaleX(${(S.hp / S.maxHp).toFixed(4)})`;
  $('hptxt').textContent = `${S.hp} / ${S.maxHp}`;
}
let lastBuffs = '';
function feverBadge() {
  return S.fever.movesLeft > 0
    ? `<span class="fv on"><em>FEVER ${S.fever.movesLeft}</em></span>`
    : `<span class="fv"><b style="transform:scaleX(${S.fever.meterPct / 100})"></b><em>FEVER</em></span>`;
}
function updBuffs() {
  const badges = [feverBadge()];
  wrapEl.classList.toggle('fever', S.fever.movesLeft > 0);
  if (S.buffs.aegisTurnsLeft > 0) badges.push(`<span class="ag">AEGIS ${S.buffs.aegisTurnsLeft}</span>`);
  if (S.poison.turnsLeft > 0) badges.push(`<span class="ps">POISON ${S.poison.turnsLeft}</span>`);
  if (S.buffs.rallyMovesLeft > 0) badges.push(`<span class="rl">WARCRY ${S.buffs.rallyMovesLeft}</span>`);
  const html = badges.join('');
  if (html === lastBuffs) return;
  lastBuffs = html;
  $('buffs').innerHTML = html;
}
const figureOf = (foeIndex) => foesEl.children[foeIndex].querySelector('.spr img');
const portraitOf = (slot) => teamEl.children[slot].querySelector('.ring');
function banner(text, colour) {
  const el = $('banner');
  el.textContent = text;
  el.style.color = colour;
  replay(el, 'go');
}
function hitCaption(hit) {
  if (hit.isStrong) return 'STRONG';
  return hit.isWeak ? 'WEAK' : '';
}
/* What a blow does to the foe it lands on: the number pops, the foe flinches, and a foe it killed dissolves. */
function foeStruck({ foeIndex, damage, isStrong, isKilled }, colour, caption) {
  const figure = figureOf(foeIndex);
  showNumber(figure, { text: damage, colour, caption, isBig: isStrong });
  if (isKilled) playEffect('kill', { target: figure });
  playMotion(figure, isKilled ? 'dissolve' : isStrong ? 'bigRecoil' : 'recoil');
}
function showFoeHits(hits) {
  for (const hit of hits) foeStruck(hit, COL[hit.element], hitCaption(hit));
  updFoes();
}
function showFoeHeals(heals, caption) {
  const healed = heals.filter((heal) => heal.amount > 0);
  if (!healed.length) return;
  playEffect('foeHeal', { target: healed.map((heal) => figureOf(heal.foeIndex)) });
  for (const { foeIndex, amount } of healed)
    showNumber(figureOf(foeIndex), { text: '+' + amount, colour: HEAL_COLOUR, caption });
}
function showTeamHealed({ amount }) {
  playEffect('teamHeal', { target: teamEl });
  showNumber(teamEl, { text: '+' + amount, colour: HEAL_COLOUR });
  updHp();
}
function showTeamHurt({ damage, isShielded }) {
  const hurtEl = $('hurt');
  updHp();
  showNumber(teamEl, { text: '-' + damage, colour: '#ff6a7a', caption: isShielded ? 'AEGIS' : '' });
  if (isShielded) playEffect('aegisBlock', { target: teamEl });
  playMotion(teamEl, 'shake');
  hurtEl.classList.add('on');
  setTimeout(() => hurtEl.classList.remove('on'), 60);
}
function ambience() {
  const stage = $('stage');
  replay(stage, 'amb');
  clearTimeout(ambience.t);
  ambience.t = setTimeout(() => stage.classList.remove('amb'), 15000);
}
function buildAll() {
  $('clr').hidden = true;
  ambience();
  $('retreat').textContent = S.mode === 'tower' ? 'Pause' : 'Retreat';
  teamEl.innerHTML = '';
  wasReady = [];
  stageLook(S.bg);
  size();
  buildGems();
  buildFoes();
  renderTeam();
  updHp();
  updBuffs();
  /* The foes and the team change how tall the stage is, and the board is sized to what is left. */
  size();
}

/* ---------- what a foe's move and a hero's special show, one entry per thing that can happen ---------- */
const MOVE_SHOWS = {
  hurt: (hurt) => hurt && showTeamHurt(hurt),
  frozenCells(cells, foeName) {
    for (const i of cells) if (gemEl[i]) gemEl[i].classList.add('ice');
    say(`${foeName} froze ${cells.length} gems for ${TUNING.freezeTurns} turns!`, STICKY);
    return playEffect('afflict.frozenCells', { target: cellBoxes(cells) });
  },
  rootedCells(cells, foeName) {
    for (const i of cells) if (gemEl[i]) setRooted(gemEl[i], true);
    say(`${foeName} rooted ${cells.length} gems! Match next to them to break free.`, STICKY);
    return playEffect('afflict.rootedCells', { target: cellBoxes(cells) });
  },
  poison({ turns }, foeName) {
    playEffect('afflict.poison', { target: teamEl });
    updBuffs();
    say(`${foeName} poisoned your team for ${turns} turns. Thorn's Regrowth cures it.`, STICKY);
  },
  drained: (amount, foeName, foeIndex) => amount > 0 && showFoeHeals([{ foeIndex, amount }], 'DRAIN'),
  guardTurns: (turns, foeName) =>
    say(`${foeName} raised an Ice Guard: it takes half damage for ${turns} turns.`, STICKY),
  mended: (heals) => showFoeHeals(heals, 'MEND'),
};
const SPECIAL_SHOWS = {
  hits: showFoeHits,
  healed: showTeamHealed,
  hasCuredPoison(hasCured) {
    if (!hasCured) return;
    updBuffs();
    say('Regrowth cured the poison!', STICKY);
  },
  delayed: () => updFoes(),
  rally({ damageMultiplier, moves }) {
    updBuffs();
    say(`Team damage ×${damageMultiplier} for your next ${moves} moves`, STICKY);
  },
  aegis({ blockedFraction, turns }) {
    updBuffs();
    say(`Aegis blocks ${asPct(blockedFraction)}% of enemy damage for ${turns} turns`, STICKY);
  },
  recoloured({ cells, colour }) {
    for (const i of cells) {
      cutStone(gemEl[i], colour);
      setRooted(gemEl[i], S.vine[i] > 0);
      setPw(gemEl[i], S.pw[i]);
    }
    swell(cells);
    return wait(400);
  },
  shattered({ cells }) {
    swell(cells);
    return wait(250);
  },
};
/* The places a special's recipe can name, for what the special did. */
function specialPlaces(outcome) {
  const { cells = [] } = outcome.recoloured || outcome.shattered || {},
    alive = S.foes.flatMap((foe, foeIndex) => (foe.hp > 0 ? [figureOf(foeIndex)] : []));
  return {
    element: outcome.element,
    target: (outcome.hits || []).map((hit) => figureOf(hit.foeIndex)),
    foes: alive,
    stage: $('stage'),
    heroes: [...teamEl.querySelectorAll('.hero .ring')],
    board: boardEl,
    cells: cellBoxes(cells),
  };
}
/* Chains are named as they grow: the word steps up at each combo size that pays a reward. */
const COMBO_WORDS = [
  [TIER.shock, 'Unstoppable'],
  [TIER.bonus, 'Superb'],
  [TIER.surge, 'Great'],
  [0, 'Nice'],
];
const COMBO_LABEL_MS = 1100;
function callOutCombo(combo, rewardsText) {
  const label = $('combo'),
    word = document.createElement('b'),
    count = document.createElement('span');
  word.textContent = COMBO_WORDS.find(([fromCombo]) => combo >= fromCombo)[1];
  count.textContent = rewardsText || `×${combo} combo`;
  label.textContent = '';
  label.append(word, count);
  label.classList.add('on');
  playMotion(label, 'callout');
}
/* The gems of one colour that a match cleared: they flare and shatter, and their light goes to the heroes of
   that colour, shared out between them. */
function showMatched(cells, colour) {
  const boxes = cellBoxes(cells),
    slots = S.team.flatMap((heroIndex, slot) => (HEROES[heroIndex].e === colour ? [slot] : []));
  for (const i of cells) {
    gemEl[i].classList.add('lit');
    for (const layer of layersOver(gemEl[i])) layer.remove();
    playMotion(gemEl[i].firstElementChild, 'shatter');
  }
  playEffect('match', { target: boxes, element: colour });
  slots.forEach((slot, share) => {
    const source = boxes.filter((_, k) => k % slots.length === share);
    playEffect('charge', { source, target: portraitOf(slot), element: colour });
  });
}
const REWARD_NAMES = { surge: 'Surge', shockwave: 'Shockwave', bonusMove: 'Bonus move' };
/* How a run ended, said while it plays out. A run the bot or a test ends says nothing. `powerPair` waits under
   "Held for a later deploy" in CLAUDE.md. */
const RUN_ENDINGS = {
  timeIsOut: "Time's up!",
  swapMatchedNothing: 'No match: your turn is over.',
  noMovesLeft: 'No more moves!',
  powerPair: 'Two power gems collide!',
  asked: '',
};
/* The gems that were not matched go dark and the board shakes its head. */
function showNothingLeft() {
  boardEl.classList.add('dim');
  return playMotion(boardEl, 'shake');
}
const REFUSALS = {
  matched: 'Matched gems stay where they are until your turn ends.',
  rooted: "Rooted gems can't move. Make a match next to them to break the roots.",
  frozen: "Frozen gems can't move, but still shatter in a match.",
};

/* ---------- the view the battle is given: what each thing that happens in a battle looks like, and how
   long it takes. See VIEW_EVENTS in battle.js. ---------- */
const battleView = {
  battleStarts({ mode, name, floor }) {
    buildAll();
    offerTopBar(true);
    hasShownPowerGemTip = false;
    say(DEFAULT_INFO);
    banner(mode === 'tower' ? `Floor ${floor}` : name, TITLE_COLOUR);
    return wait(900);
  },
  playerTurnStarts({ readySlot }) {
    updFoes();
    closeRanks();
    renderTeam();
    updHp();
    updBuffs();
    emptyTimer();
    if (isInfoSticky) return;
    say(DEFAULT_INFO);
    if (readySlot >= 0) sayReady(readySlot);
  },
  turnTimeLeft({ leftMs, turnMs }) {
    const isLow = leftMs < turnMs * LOW_TIME_FRACTION;
    timerEl.firstElementChild.style.transform = `scaleX(${Math.max(0, leftMs / turnMs).toFixed(4)})`;
    if (timerEl.classList.contains('low') !== isLow) timerEl.classList.toggle('low', isLow);
  },
  swapRefused({ cell: i, reason }) {
    clearSel();
    if (gemEl[i]) replay(gemEl[i], 'nope');
    say(REFUSALS[reason]);
  },
  gemsSwapped({ a, b }) {
    clearSel();
    for (const gem of [gemEl[a], gemEl[b]]) {
      gem.classList.add('mv');
      clearTimeout(gem._mv);
      gem._mv = setTimeout(() => gem.classList.remove('mv'), 260);
    }
    [gemEl[a], gemEl[b]] = [gemEl[b], gemEl[a]];
    place(gemEl[a], a);
    place(gemEl[b], b);
    return wait(200);
  },
  groupsGrew({ cells, combo, powerGems, pair }) {
    offerTopBar(false);
    for (const i of cells) gemEl[i].classList.add('matched');
    swell(cells);
    showTiersToCome(powerGems);
    if (pair) playEffect('powerMade', { target: cellBoxes(pair) });
    say(emphasised(`${pair ? 'Power gems collide! ' : ''}Combo ×${combo}.`, ` ${RUN_INFO}`), STICKY);
  },
  runEnds({ reason }) {
    offerTopBar(true);
    clearSel();
    emptyTimer();
    say(RUN_ENDINGS[reason], STICKY);
    return reason === 'noMovesLeft' ? showNothingLeft() : undefined;
  },
  async powerGemsSpent({ spent, pair }) {
    playMotion($('app'), 'quake');
    if (pair) await playIfKnown('powerPair', { source: cellBoxes(pair), target: boardEl });
    else await playIfKnown('powerSpent', { source: cellBoxes(spent.map((gem) => gem.cell)) });
  },
  comboGrew: ({ combo }) => callOutCombo(combo),
  powerGemsMade({ made }) {
    playEffect('powerMade', { target: cellBoxes(made.map((gem) => gem.cell)) });
    for (const { cell: i, tier } of made) {
      gemEl[i].classList.remove('ice');
      setPw(gemEl[i], tier);
    }
    if (hasShownPowerGemTip) return;
    hasShownPowerGemTip = true;
    say('Power gem made! Match it, and the heroes of its color hit every enemy.', STICKY);
  },
  gemsCleared({ cells }) {
    boardEl.classList.add('dim');
    for (const colour of ELEMENTS) {
      const ofColour = cells.filter((gem) => gem.colour === colour).map((gem) => gem.cell);
      if (ofColour.length) showMatched(ofColour, colour);
    }
    return wait(230);
  },
  rootsBroken({ cells }) {
    playEffect('rootsBroken', { target: cellBoxes(cells) });
    for (const i of cells) setRooted(gemEl[i], false);
  },
  gemsFell({ cleared, moves, spawned }) {
    boardEl.classList.remove('dim');
    for (const gem of boardEl.querySelectorAll('.matched')) gem.classList.remove('matched');
    for (const i of cleared) {
      gemEl[i].remove();
      gemEl[i] = null;
    }
    for (const { from, to } of moves) {
      gemEl[to] = gemEl[from];
      gemEl[from] = null;
      place(gemEl[to], to);
    }
    for (const { cell: i, colour, rowsAbove } of spawned) gemEl[i] = mkGem(colour, -rowsAbove, colOf(i));
    /* The new gems must be drawn above the board once before they are sent down, or they would not slide. */
    boardEl.offsetHeight;
    for (const { cell: i } of spawned) place(gemEl[i], i);
    return wait(270);
  },
  cascadeOver() {
    setTimeout(() => $('combo').classList.remove('on'), 500);
  },

  teamHealed: showTeamHealed,
  async heroAttacks(hit) {
    const target = figureOf(hit.foeIndex);
    playMotion(teamEl.children[hit.slot], 'hop');
    await playEffect('heroShot', { source: portraitOf(hit.slot), target, element: hit.element });
    playEffect(hit.isStrong ? 'strongHit' : 'hit', { target, element: hit.element });
    showFoeHits([hit]);
    await wait(HIT_READ_MS);
  },
  async heroSweeps({ slot, element, hits }) {
    const targets = hits.map((hit) => figureOf(hit.foeIndex));
    playMotion(teamEl.children[slot], 'surge');
    playIfKnown('sweep', { target: $('stage'), element });
    await playEffect('heroShot', { source: portraitOf(slot), target: targets, element });
    playEffect('strongHit', { target: targets, element });
    showFoeHits(hits);
    await wait(2 * HIT_READ_MS);
  },
  chargesChanged: () => renderTeam(),
  async shockwave({ hits }) {
    banner('Shockwave!', '#ffe9b0');
    await playEffect('shockwave', { target: foesEl });
    for (const hit of hits) foeStruck(hit, '#fff', 'SHOCKWAVE');
    updFoes();
    await wait(290);
  },
  comboRewarded({ combo, rewards }) {
    callOutCombo(combo, `×${combo} · ${rewards.map((reward) => REWARD_NAMES[reward]).join(' · ')}`);
    setTimeout(() => $('combo').classList.remove('on'), COMBO_LABEL_MS);
  },
  feverChanged({ hasStarted }) {
    if (hasStarted) banner('FEVER!', '#ffb347');
    updBuffs();
  },
  moveOver({ thawedCells }) {
    for (const i of thawedCells) if (gemEl[i]) gemEl[i].classList.remove('ice');
    updBuffs();
    if (isInfoSticky) say(DEFAULT_INFO);
    updFoes();
    renderTeam();
  },
  bonusMove() {
    banner('Bonus move!', '#ffe29a');
    say('Bonus move: enemies skip this turn', STICKY);
    return wait(700);
  },

  enemyTurnStarts: () => wait(250),
  foeWindsUp({ foeIndex, move }) {
    updFoes();
    /* The figure lunges; its name plate, now at the very foot of the stage, stays where it can be read. */
    return playMotion(figureOf(foeIndex), MOVES[move].banner ? 'bigLunge' : 'lunge');
  },
  async foeActs(outcome) {
    const move = MOVES[outcome.move],
      foeSpec = FOES[S.foes[outcome.foeIndex].key];
    if (move.banner) banner(move.name, move.banner === 'element' ? COL[foeSpec.e] : move.banner);
    await playEffect('move.' + outcome.move, { source: figureOf(outcome.foeIndex), target: teamEl });
    if (move.banner && outcome.hurt) playMotion($('app'), 'quake');
    /* What a move lays on the board is waited for: nothing plays over the gems once the turn is the player's. */
    const shown = Object.entries(MOVE_SHOWS)
      .filter(([what]) => what in outcome)
      .map(([what, show]) => show(outcome[what], foeSpec.n, outcome.foeIndex));
    updFoes();
    await Promise.all([...shown, wait(MOVE_READ_MS)]);
  },
  foesRegenerate: ({ heals }) => showFoeHeals(heals, 'REGEN'),
  async poisonHurts(hurt) {
    await wait(200);
    playEffect('afflict.poison', { target: teamEl });
    showTeamHurt(hurt);
  },
  enemyTurnOver() {
    updFoes();
    updBuffs();
  },

  async boardShuffled() {
    say('No moves left, shuffling');
    for (const gem of gemEl) if (gem) gem.classList.add('pop');
    await wait(250);
    buildGems();
    await wait(200);
  },
  waveCleared: () => wait(450),
  waveStarts({ waveNumber, bossKey }) {
    buildFoes();
    ambience();
    banner(bossKey ? `Boss: ${FOES[bossKey].n}` : `Wave ${waveNumber}`, TITLE_COLOUR);
    return wait(1200);
  },

  heroCasts({ slot, heroIndex }) {
    const hero = HEROES[heroIndex];
    clearSel();
    renderTeam();
    $('coach')?.remove();
    if (!save.tipSkill) {
      save.tipSkill = 1;
      persist();
    }
    say(`${hero.n} used ${hero.sp}!`, STICKY);
    banner(hero.sp, COL[hero.e]);
    playEffect('cast', { target: portraitOf(slot), element: hero.e });
    return playMotion(teamEl.children[slot], 'surge');
  },
  async heroSpecial(outcome) {
    await playEffect('skill.' + outcome.skill, specialPlaces(outcome));
    for (const [what, show] of Object.entries(SPECIAL_SHOWS)) if (what in outcome) await show(outcome[what], outcome);
  },
  specialOver: () => wait(400),
  battleOver() {},
};

/* ---------- the player's input ---------- */
let dragStart = null;
function cellAt(e) {
  const box = boardEl.getBoundingClientRect(),
    col = Math.floor((e.clientX - box.left - BOARD_EDGE_PX) / cell),
    row = Math.floor((e.clientY - box.top - BOARD_EDGE_PX) / cell);
  return col < 0 || col >= COLS || row < 0 || row >= ROWS ? -1 : row * COLS + col;
}
const areNeighbours = (a, b) => a !== b && Math.abs(rowOf(a) - rowOf(b)) <= 1 && Math.abs(colOf(a) - colOf(b)) <= 1;
/* A drag that is mostly sideways or mostly up-and-down is a straight swipe; anything else is a diagonal. */
function swipedCell(from, dx, dy) {
  const isSideways = Math.abs(dx) > Math.abs(dy) * 2,
    isUpright = Math.abs(dy) > Math.abs(dx) * 2,
    row = rowOf(from) + (isSideways ? 0 : Math.sign(dy)),
    col = colOf(from) + (isUpright ? 0 : Math.sign(dx));
  return row >= 0 && row < ROWS && col >= 0 && col < COLS ? row * COLS + col : -1;
}
/* Gems are swapped before the first match of a turn and all through the run that follows it. */
const canSwap = () => S && (S.phase === 'player' || S.phase === 'run');
function onBoardPress(e) {
  if (!canSwap()) return;
  const i = cellAt(e);
  if (i < 0) return;
  dragStart = { i, x: e.clientX, y: e.clientY };
  try {
    boardEl.setPointerCapture(e.pointerId);
  } catch {
    // The pointer can already be gone (a synthetic or cancelled touch); the swipe still works without capture.
  }
}
function onBoardDrag(e) {
  if (!dragStart) return;
  const dx = e.clientX - dragStart.x,
    dy = e.clientY - dragStart.y;
  if (Math.hypot(dx, dy) < cell * 0.4) return;
  const from = dragStart.i,
    to = swipedCell(from, dx, dy);
  dragStart = null;
  if (to >= 0) trySwap(from, to);
}
function onBoardRelease() {
  if (!dragStart) return;
  const i = dragStart.i,
    selected = sel;
  dragStart = null;
  if (selected >= 0 && areNeighbours(selected, i)) {
    clearSel();
    trySwap(selected, i);
  } else if (selected === i) clearSel();
  else setSel(i);
}
function onFoeTap(e) {
  const button = e.target.closest('.foe');
  if (!button || !S || !aimAt(+button.dataset.i)) return;
  updFoes();
  const F = FOES[S.foes[S.tgt].key],
    resisted = ELEMENTS.filter((element) => adv(element, F.e) < 1);
  say(
    emphasised(
      `${F.n} (${NAME[F.e]}):`,
      ` ${NAME[beatBy(F.e)]} gems hit ×${TUNING.strongHitMultiplier}${resisted.length ? `, ${NAME[resisted[0]]} only ×${TUNING.weakHitMultiplier}` : ''}.`,
    ),
    STICKY,
  );
}
function onHeroTap(e) {
  const button = e.target.closest('.hero');
  if (!button || !S) return;
  const s = +button.dataset.i,
    H = HEROES[S.team[s]];
  const isCharged = S.charges[s] >= 100;
  if (isCharged && S.phase === 'player') {
    special(s);
    return;
  }
  if (isCharged && S.phase === 'run') {
    say(emphasised(`${H.sp} must wait.`, ' Specials are used before the first swap of a turn.'), STICKY);
    return;
  }
  say(emphasised(`${H.n}, ${H.t}`, ` · ${NAME[H.e]} · ${H.sp}: ${spDesc(S.team[s], S.ev[s])} (${S.charges[s]}%)`));
}
function onTabShownOrHidden() {
  if (!S || $('app').hidden || !$('ov').hidden) return;
  if (document.hidden) pauseTurnTimer();
  else resumeTurnTimer();
}
function initBattleView() {
  $('embers').innerHTML = Array.from(
    { length: 12 },
    (_, k) =>
      `<span class="ember" style="left:${(k * 8.3 + 3) % 100}%;animation-delay:${(k * 0.53) % 6}s;animation-duration:${5 + (k % 4)}s"></span>`,
  ).join('');
  boardEl.addEventListener('pointerdown', onBoardPress);
  boardEl.addEventListener('pointermove', onBoardDrag);
  boardEl.addEventListener('pointerup', onBoardRelease);
  boardEl.addEventListener('pointercancel', () => (dragStart = null));
  foesEl.addEventListener('click', onFoeTap);
  teamEl.addEventListener('click', onHeroTap);
  document.addEventListener('visibilitychange', onTabShownOrHidden);
  addEventListener('resize', size);
}
export { battleView, initBattleView, setSpeed };
