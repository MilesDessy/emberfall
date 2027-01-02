import {
  CHAPTERS,
  COL,
  DARK,
  ELEMENTS,
  FOES,
  HEROES,
  HERO_IDS,
  LIGHT,
  NAME,
  NH,
  RCOL,
  STAGES,
  STAGE_IDS,
  TEAM_SIZE,
  TIER,
  TIER_NUMERALS,
  TUNING,
  asPct,
} from '../data.js';
import {
  avgAdv,
  canEvolve,
  cfgFoes,
  chUnlocked,
  chapterOf,
  elementAdv,
  evolve,
  foeMoves,
  heroAtk,
  heroHp,
  levelUp,
  levelUpAll,
  maxLv,
  maxOut,
  msGold,
  msShards,
  own,
  ownedHeroes,
  planAll,
  planOne,
  recruit,
  recruitAdvice,
  reward,
  role,
  spDesc,
  stageCfg,
  stageGold,
  stageShards,
  starsFor,
  suggest,
  towerCfg,
  towerCheckpoint,
  towerOpen,
  towerReward,
  unlocked,
  upCost,
  weightedByBoss,
} from '../rules.js';
import { persist, save } from '../save.js';
import {
  CHEST,
  COIN,
  CORNERS,
  LOCK,
  LOGO,
  SHARD,
  battlePictures,
  cssPicture,
  foeBubbleImg,
  foeURL,
  gemURL,
  heroPortrait,
  holdPicture,
  mapURL,
  stageURL,
  star,
} from '../art.js';
import { S, abandonBattle, pauseTurnTimer, resumeTurnTimer, startBattle } from '../battle.js';
import { $ } from './dom.js';
import { effectPictures } from './fx.js';
import { wait } from './pace.js';

const mainEl = $('main');
let screen = '',
  battleAhead = null;

/* ---------- pieces the screens and the cards share ---------- */
const names = (list) =>
  list.length < 3 ? list.join(' and ') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
const classes = (base, flags) => [base, ...Object.keys(flags).filter((name) => flags[name])].join(' ');
const starsHTML = (stars) => [0, 1, 2].map((slot) => star(slot < stars)).join('');
const elementTag = (e) => `<span class="el"><i style="background:${COL[e]}"></i>${NAME[e]}</span>`;
const roleTag = (i) => `<span class="role" style="color:${RCOL[role(i)]}">${role(i)}</span>`;
const foeTxt = (k) => `${FOES[k].n} (${NAME[FOES[k].e]}${FOES[k].trait ? ', ' + FOES[k].trait : ''})`;
/* The foes of a battle, lined up in front of the place it is fought in. */
const foePreviewHTML = (foes, bgKey) =>
  `<div class="preview scene" style="--scene-art:${cssPicture(stageURL(bgKey))}">${foes.map((k) => `<img src="${foeURL(k)}" alt="${FOES[k].n}">`).join('')}</div>`;
const portraitPreviewHTML = (i, ev) =>
  `<div class="preview"><div style="width:130px;height:130px">${heroPortrait(i, ev)}</div></div>`;
const rewardRowHTML = (gold, shards) =>
  `<div class="rw"><span class="well">${COIN}+${gold}</span>${shards ? `<span class="well">${SHARD}+${shards}</span>` : ''}</div>`;
const chestHTML = (chest) =>
  `<div class="chest well">${CHEST}<div>${chest.sh ? `${SHARD}+${chest.sh} shard${chest.sh > 1 ? 's' : ''}` : `${COIN}+${chest.gold}`}<small>Treasure chest${chest.lucky ? ' · lucky streak' : ''}</small></div></div>`;
const rosterLineHTML = (i, text) => `<div>${heroPortrait(i, save.heroes[i].ev)}<span>${text}</span></div>`;

const lastOf = (list) => list[list.length - 1];
function card(html) {
  $('card').innerHTML = CORNERS + html;
  $('ov').hidden = false;
  $('ov').scrollTop = 0;
  $('card').querySelector('button')?.focus({ preventScroll: true });
}
function hideOv() {
  $('ov').hidden = true;
}
function closeAndResume() {
  hideOv();
  resumeTurnTimer();
}
function notice(html, okLabel) {
  card(`${html}<button class="btn" id="ok">${okLabel}</button>`);
  $('ok').onclick = hideOv;
}
function leaveTo(screenName) {
  hideOv();
  show(screenName);
}
function updCur() {
  $('goldv').innerHTML = COIN + save.gold;
  $('shardv').innerHTML = SHARD + save.shards;
  $('goldv').setAttribute('aria-label', save.gold + ' gold, tap for where to earn more');
  $('shardv').setAttribute('aria-label', save.shards + ' shards, tap for where to earn more');
}
const SCREENS = { map: renderMap, heroes: renderHeroes, tower: renderTower };
/* A screen names itself on <main>, and hands it the pictures its backdrop is painted with, if it has any. */
function fillMain(screenClass, html, pictures = '') {
  mainEl.className = screenClass;
  mainEl.style.cssText = pictures;
  mainEl.innerHTML = html;
}
function show(name) {
  const previous = screen;
  battleAhead = null;
  screen = name;
  $('home').hidden = name === 'battle';
  $('app').hidden = name !== 'battle';
  if (name === 'battle') return scrollTo(0, 0);
  for (const button of document.querySelectorAll('#nav button'))
    button.setAttribute('aria-pressed', String(button.dataset.s === name));
  updCur();
  SCREENS[name](previous === name);
  if (name !== 'map' && previous !== name) mainEl.scrollTop = 0;
}

/* ---------- the map ---------- */
const MAP_MARGIN_PX = 72,
  STAGE_GAP_PX = 120,
  BOSS_GAP_PX = 178;
const isBossStage = (i) => !!(STAGES[i].isBoss || STAGES[i].isMiniBoss);
/* A boss stage shows its boss, any other stage the first foe met. */
function stageIcon(i) {
  const waves = STAGES[i].waves;
  return isBossStage(i) ? lastOf(lastOf(waves)) : waves[0][0];
}
/* The stages run up the map from the bottom, with more room above a boss. */
function stageHeights(stageIds) {
  const gaps = stageIds.map((i, k) => (k === 0 ? 0 : isBossStage(i) ? BOSS_GAP_PX : STAGE_GAP_PX)),
    heightPx = MAP_MARGIN_PX * 2 + gaps.reduce((sum, gap) => sum + gap, 0);
  let yPx = heightPx - MAP_MARGIN_PX;
  return { heightPx, ys: gaps.map((gap) => (yPx -= gap)) };
}
function mapModel() {
  /* A save can name a chapter that is not open yet; the map then shows the first one. */
  const chapterIndex = chUnlocked(save, save.ch) ? save.ch : 0,
    chapter = CHAPTERS[chapterIndex],
    stageIds = STAGE_IDS.slice(chapter.firstStage, chapter.endStage),
    { heightPx, ys } = stageHeights(stageIds),
    next = stageIds.find((i) => unlocked(save, i) && save.stages[i].c === 0) ?? -1;
  return {
    chapterIndex,
    chapter,
    heightPx,
    isCleared: save.stages[chapter.endStage - 1].c > 0,
    walkedCount: stageIds.reduce((count, i, k) => (save.stages[i].c ? k + 1 : count), 0),
    nodes: stageIds.map((i, k) => ({
      i,
      number: k + 1,
      name: STAGES[i].n,
      xPct: STAGES[i].mapXPct,
      yPx: ys[k],
      isBoss: isBossStage(i),
      isLocked: !unlocked(save, i),
      isDone: save.stages[i].c > 0,
      isNext: i === next,
      stars: save.stages[i].s,
      iconFoe: stageIcon(i),
    })),
  };
}
function chapterTabHTML(chapter, k, shownIndex) {
  const isOpen = chUnlocked(save, k),
    hint = isOpen ? '' : `<small>Beat ${k ? CHAPTERS[k - 1].n : ''} first</small>`;
  return `<button data-ch="${k}" aria-pressed="${k === shownIndex}"${isOpen ? '' : ' disabled'}><small>Chapter ${k + 1}</small><b>${chapter.n}</b>${hint}</button>`;
}
/* The road is a dark worn track with a stud every few steps, gold as far as the player has walked it. */
function mapPathHTML(map) {
  const points = map.nodes.map((node) => `${node.xPct},${node.yPx}`),
    line = (className, linePoints) =>
      `<polyline class="${className}" points="${linePoints.join(' ')}" vector-effect="non-scaling-stroke"/>`,
    walked = map.walkedCount ? line('walked', points.slice(0, map.walkedCount + 1)) : '';
  return `<svg viewBox="0 0 100 ${map.heightPx}" preserveAspectRatio="none" aria-hidden="true">${line('bed', points)}${line('road', points)}${walked}</svg>`;
}
function stageIconHTML(node) {
  return node.isLocked ? LOCK : foeBubbleImg(node.iconFoe);
}
function mapNodeHTML(node) {
  const className = classes('node', { boss: node.isBoss, lock: node.isLocked, done: node.isDone, next: node.isNext }),
    label = `Stage ${node.number}, ${node.name}${node.isLocked ? ', locked' : `, ${node.stars} stars`}`;
  return `<button class="${className}" data-i="${node.i}" style="left:${node.xPct}%;top:${node.yPx}px" aria-label="${label}"${node.isLocked ? ' aria-disabled="true"' : ''}>${node.isNext ? '<span class="halo"></span>' : ''}<span class="disc">${stageIconHTML(node)}</span><span class="lbl tag${node.isNext ? '' : ' iron'}">${node.number}. ${node.name}</span><span class="stars">${starsHTML(node.stars)}</span></button>`;
}
function mapHTML(map) {
  const goal = map.isCleared
    ? 'Chapter cleared. Replay stages for gold and shards.'
    : `Chapter ${map.chapterIndex + 1} · ${map.chapter.goal}`;
  return `<div class="chtabs">${CHAPTERS.map((chapter, k) => chapterTabHTML(chapter, k, map.chapterIndex)).join('')}</div>
<div class="chap panel"><div><h2>${map.chapter.n}</h2><p>${goal}</p></div><button class="btn alt" id="help">How to play</button></div>
<div id="mapwrap" style="height:${map.heightPx}px">${mapPathHTML(map)}
${map.nodes.map(mapNodeHTML).join('')}</div>`;
}
function scrollMapToNextStage() {
  const node = mainEl.querySelector('.node.next') || mainEl.querySelector('.node');
  requestAnimationFrame(() => {
    mainEl.scrollTop = Math.max(0, node.offsetTop + $('mapwrap').offsetTop - mainEl.clientHeight / 2);
  });
}
function renderMap(keepsScroll) {
  const scrollTop = mainEl.scrollTop,
    map = mapModel();
  fillMain(
    'map',
    mapHTML(map),
    `--map-art:${cssPicture(mapURL(map.chapter.bg))};--bubble-art:${cssPicture(stageURL(map.chapter.bg))}`,
  );
  if (keepsScroll) mainEl.scrollTop = scrollTop;
  else scrollMapToNextStage();
}

/* ---------- the element chart ---------- */
const FIRE = 0,
  WATER = 1,
  NATURE = 2;
function elemChart() {
  const gem = (e) => `<span class="egem"><span class="ring"><img src="${gemURL(e)}" alt=""></span>${NAME[e]}</span>`,
    beats = `<span class="ebeat">×${TUNING.strongHitMultiplier}<i></i></span>`,
    beatEachOther = `<span class="ebeat both">×${TUNING.strongHitMultiplier}<i></i></span>`;
  return `<div class="ech well" role="img" aria-label="Fire beats Nature, Nature beats Water, Water beats Fire. Light and Dark beat each other.">
<div>${gem(FIRE)}${beats}${gem(NATURE)}${beats}${gem(WATER)}${beats}${gem(FIRE)}</div>
<div>${gem(LIGHT)}${beatEachOther}${gem(DARK)}</div>
</div><p>An arrow means that color hits the next one <b>×${TUNING.strongHitMultiplier}</b>. Against the arrow it only hits <b>×${TUNING.weakHitMultiplier}</b>.</p><p class="note">Heroes attack with gems of their own color, so a Nature hero is strong against Water enemies. The small gem badge on each enemy shows the color that beats it.</p>`;
}

/* ---------- the card before a battle, with the team picker ---------- */
const STRONG_ENOUGH = 1.15,
  TOO_WEAK = 0.9;
let pickT = [],
  pickCfg = null;
function advantageTip(team, els) {
  const strong = team.filter((i) => avgAdv(i, els) >= STRONG_ENOUGH);
  if (strong.length) return ['good', `Strong here: ${names(strong.map((i) => HEROES[i].n))}`];
  const better = ELEMENTS.filter((e) => elementAdv(e, els) >= STRONG_ENOUGH);
  if (!better.length) return null;
  return ['warn', `Nobody has the advantage here. ${names(better.map((e) => NAME[e]))} heroes would hit harder.`];
}
function weaknessTip(team, els) {
  const weak = team.filter((i) => avgAdv(i, els) <= TOO_WEAK);
  return weak.length ? ['warn', `Weak here: ${names(weak.map((i) => HEROES[i].n))}`] : null;
}
function idleGemsTip(heroesPerElement) {
  const idle = ELEMENTS.filter((e) => !heroesPerElement[e]);
  return idle.length ? ['warn', `${names(idle.map((e) => NAME[e]))} gems won't attack: no hero of that color.`] : null;
}
/* What a team of five is told about the foes ahead, most useful first. */
function teamTips(team, foeKeys, heroesPerRole, heroesPerElement) {
  if (team.length !== TEAM_SIZE) return [];
  const els = weightedByBoss(foeKeys).map((k) => FOES[k].e),
    healerTip = heroesPerRole.Healer ? null : ['warn', 'No healer. Only Light gems will restore health.'];
  return [advantageTip(team, els), weaknessTip(team, els), healerTip, idleGemsTip(heroesPerElement)].filter(Boolean);
}
function teamSummary(team, foeKeys) {
  const heroesPerRole = {},
    heroesPerElement = ELEMENTS.map(() => 0);
  for (const i of team) {
    heroesPerRole[role(i)] = (heroesPerRole[role(i)] || 0) + 1;
    heroesPerElement[HEROES[i].e]++;
  }
  const elementsHTML = ELEMENTS.map(
      (e) =>
        `<span class="${heroesPerElement[e] ? '' : 'off'}" aria-label="${heroesPerElement[e]} ${NAME[e]}"><i style="background:${COL[e]}"></i>${heroesPerElement[e]}</span>`,
    ).join(''),
    rolesText = Object.keys(RCOL)
      .filter((roleName) => heroesPerRole[roleName])
      .map((roleName) => `${heroesPerRole[roleName]} ${roleName}`)
      .join(' · '),
    tipsHTML = teamTips(team, foeKeys, heroesPerRole, heroesPerElement)
      .slice(0, 3)
      .map(([kind, text]) => `<p class="${kind}">${text}</p>`)
      .join('');
  return `<div class="tcov">${elementsHTML}<span class="troles">${rolesText || `Pick ${TEAM_SIZE} heroes`}</span></div>${tipsHTML}`;
}
function pickHTML() {
  const owned = ownedHeroes(save),
    button = (i) =>
      `<button class="ph" data-h="${i}" type="button" aria-pressed="false" aria-label="${HEROES[i].n}, ${NAME[HEROES[i].e]}, ${role(i)}">${heroPortrait(i, save.heroes[i].ev)}<i style="background:${COL[HEROES[i].e]}"></i><span class="no"></span>${HEROES[i].n}</button>`,
    recruitHint =
      owned.length < NH
        ? '<p class="note" style="margin-top:6px">Recruit more heroes with shards on the Heroes screen.</p>'
        : '';
  return `<div class="pick well"><div class="pickh"><b>Choose ${TEAM_SIZE} heroes</b><span class="cnt" id="pcnt"></span><button class="mini" id="psug" type="button">Suggest</button></div><div class="pgrid">${owned.map(button).join('')}</div><div class="tsum" id="tsum"></div>${recruitHint}</div>`;
}
function updPick() {
  for (const button of document.querySelectorAll('.ph')) {
    const place = pickT.indexOf(+button.dataset.h),
      isPicked = place >= 0;
    button.classList.toggle('on', isPicked);
    button.setAttribute('aria-pressed', String(isPicked));
    button.querySelector('.no').textContent = isPicked ? place + 1 : '';
  }
  $('pcnt').textContent = `${pickT.length}/${TEAM_SIZE}`;
  $('fight').disabled = pickT.length !== TEAM_SIZE;
  $('tsum').innerHTML = teamSummary(pickT, cfgFoes(pickCfg));
}
function togglePick(i) {
  const place = pickT.indexOf(i);
  if (place >= 0) pickT.splice(place, 1);
  else if (pickT.length < TEAM_SIZE) pickT.push(i);
  updPick();
}
/* The last team, without anyone no longer owned, topped up with the first heroes owned. */
function lastTeam() {
  const kept = save.team.filter((i) => own(save, i));
  return [...kept, ...ownedHeroes(save).filter((i) => !kept.includes(i))].slice(0, TEAM_SIZE);
}
function stageHeadHTML(i, foes) {
  const stage = STAGES[i],
    chapter = CHAPTERS[chapterOf(i)],
    isFirstClear = save.stages[i].c === 0,
    gold = stageGold(i) * (isFirstClear ? TUNING.firstClearGoldMultiplier : 1);
  return `<h2>${stage.n}</h2><p>${chapter.n} · Stage ${i - chapter.firstStage + 1} · ${stage.waves.length} waves</p>
${foePreviewHTML(foes, chapter.bg)}
<p>${foes.map(foeTxt).join(', ')}</p>
<div class="rw"><span class="well">${COIN}${gold}</span>${isFirstClear ? `<span class="well">${SHARD}${stageShards(i)}</span>` : ''}</div>
<p class="note">${isFirstClear ? 'First clear pays double gold and shards.' : 'Replays pay gold and sometimes a shard.'} Finish with ${asPct(TUNING.threeStarHealthFraction)}% health for 3 stars.</p>
<div class="stars" style="gap:4px">${starsHTML(save.stages[i].s)}</div>`;
}
function towerHeadHTML(floor, foes) {
  return `<h2>Endless Tower</h2><p>Starting at floor ${floor}. Your team stays the same for the whole climb.</p>
${foePreviewHTML(foes, towerCfg(floor).bg)}
<p>Floor ${floor}: ${foes.map(foeTxt).join(', ')}</p>`;
}
function startTower(floor) {
  save.tower.runs = (save.tower.runs | 0) + 1;
  persist();
  return enterBattle(towerCfg(floor));
}
function fightWithPick() {
  if (pickT.length !== TEAM_SIZE) return;
  save.team = pickT.slice();
  persist();
  hideOv();
  if (pickCfg.mode === 'tower') startTower(pickCfg.floor);
  else enterBattle(stageCfg(pickCfg.stage));
}
/* Every picture a battle fought by `heroes` will show, in every wave, fetched and held. */
function holdPicturesOf(battleCfg, heroes) {
  const foes = battleCfg.waves.flat(),
    skills = heroes.map((i) => HEROES[i].skill);
  return [
    ...battlePictures({ foes, heroes, bgKey: battleCfg.bg }),
    ...effectPictures(skills, foes.flatMap(foeMoves)),
  ].map(holdPicture);
}
/* A battle opens once its pictures are there, so that no foe or hero appears in the middle of a fight. They are
   asked for while the player picks a team, so there is most often nothing to wait for. A connection that gives
   nothing must not keep the player out: past the longest wait the battle starts with what has come.
   `battleAhead` is the battle being prepared. Going to any screen, or into another battle, replaces it, and a
   wait that ends for a battle no longer ahead starts nothing. */
const LONGEST_PICTURE_WAIT_MS = 8000;
async function enterBattle(battleCfg) {
  const pictures = holdPicturesOf(battleCfg, save.team);
  battleAhead = battleCfg;
  if (!pictures.every((picture) => picture.complete)) {
    card(`<h2>${battleCfg.name}</h2><p>Preparing the battle…</p><button class="btn alt" id="back">Back</button>`);
    $('back').onclick = () => leaveTo(battleCfg.mode === 'tower' ? 'tower' : 'map');
    const allHere = Promise.allSettled(pictures.map((picture) => picture.decode()));
    await Promise.race([allHere, wait(LONGEST_PICTURE_WAIT_MS)]);
    if (battleAhead !== battleCfg) return;
    hideOv();
  }
  startBattle(battleCfg);
}
function preCard(cfg) {
  const isTower = cfg.mode === 'tower',
    foes = [...new Set(cfgFoes(cfg))],
    head = isTower ? towerHeadHTML(cfg.floor, foes) : stageHeadHTML(cfg.stage, foes);
  pickCfg = cfg;
  pickT = lastTeam();
  holdPicturesOf(isTower ? towerCfg(cfg.floor) : stageCfg(cfg.stage), ownedHeroes(save));
  card(
    `${head}${pickHTML()}<button class="btn" id="fight">${isTower ? 'Enter the tower' : 'Fight'}</button><button class="btn alt" id="close">Back</button>`,
  );
  updPick();
  $('fight').onclick = fightWithPick;
  $('close').onclick = hideOv;
}
function onCardClick(e) {
  const hero = e.target.closest('.ph');
  if (hero) return togglePick(+hero.dataset.h);
  if (!e.target.closest('#psug')) return;
  pickT = suggest(save, cfgFoes(pickCfg));
  updPick();
}

/* ---------- the heroes screen ---------- */
function adviceHTML(advice) {
  const hero = HEROES[advice.i],
    reasons = [];
  if (advice.beats.length)
    reasons.push(`strong against the ${names(advice.beats.map((e) => NAME[e]))} enemies in ${advice.goalName}`);
  if (advice.isFirstOfRole) reasons.push(`your first ${role(advice.i)} hero`);
  if (!reasons.length) reasons.push(`the best overall fit for ${advice.goalName}`);
  const why = `<b>${hero.n}</b>: ${reasons.join(', and ')}. ${hero.sp}: ${spDesc(advice.i, 0)}.`,
    need =
      save.shards >= hero.cost
        ? `You have enough shards: recruit ${hero.n} below for ${hero.cost}.`
        : `${hero.cost - save.shards} more shards to go. Shards come from first clears, 3-star clears and tower milestones.`;
  return `<div class="advp panel">${heroPortrait(advice.i, 0)}<div><h3>RECRUIT ADVICE</h3><p>${why}</p><div class="need">${need}</div></div></div>`;
}
function levelUpAllHTML() {
  const plan = planAll(save);
  if (plan.n)
    return `<div class="allbox panel"><button class="btn" id="upall">Level up all · +${plan.n} level${plan.n > 1 ? 's' : ''} · ${COIN}${plan.spent}</button><div class="need">Spreads your gold over your team first, then your other heroes, lowest level first. Evolutions stay manual.</div></div>`;
  const canStillLevel = save.heroes.some((hero, i) => own(save, i) && hero.lv < maxLv(save, i));
  return `<div class="allbox panel"><button class="btn" disabled>Level up all</button><div class="need">${canStillLevel ? 'Not enough gold for another level yet.' : 'Every hero is at max level. Evolve them to go further.'}</div></div>`;
}
function unrecruitedHeroHTML(i, isRecommended) {
  const hero = HEROES[i],
    missing = hero.cost - save.shards,
    tag = isRecommended ? '<span class="tag">RECOMMENDED</span>' : '<span class="tag iron">NOT RECRUITED</span>';
  return `<div class="hc panel lockd${isRecommended ? ' rec' : ''}">${CORNERS}${heroPortrait(i, 0)}<div><h3>${hero.n}${tag}</h3><div class="sub">${hero.t} · ${elementTag(hero.e)} · ${roleTag(i)}</div><div class="stats"><span class="well">Attack ${hero.atk}</span><span class="well">Health ${hero.hp}</span></div><div class="spd"><b>${hero.sp}:</b> ${spDesc(i, 0)}</div><button class="btn" data-rec="${i}"${missing > 0 ? ' disabled' : ''}>Recruit · ${SHARD}${hero.cost}</button>${missing > 0 ? `<div class="need">Need ${missing} more shards</div>` : ''}</div></div>`;
}
function levelUpHTML(i) {
  const cost = upCost(save.heroes[i].lv),
    missing = cost - save.gold,
    toMax = planOne(save, i),
    maxButton =
      toMax.n >= 2
        ? `<button class="btn alt mx" data-max="${i}">Max · +${toMax.n} levels · ${COIN}${toMax.c}</button>`
        : '';
  return `<button class="btn" data-up="${i}"${missing > 0 ? ' disabled' : ''}>Level up · ${COIN}${cost}</button>${maxButton}${missing > 0 ? `<div class="need">Need ${missing} more gold</div>` : ''}`;
}
function evolveHTML(i) {
  const missingShards = TUNING.evolveShards - save.shards,
    missingGold = TUNING.evolveGold - save.gold,
    missing = [
      missingShards > 0 ? `${missingShards} more shards` : '',
      missingGold > 0 ? `${missingGold} more gold` : '',
    ]
      .filter(Boolean)
      .join(' and ');
  return `<button class="btn" data-evo="${i}"${canEvolve(save, i) ? '' : ' disabled'}>Evolve · ${SHARD}${TUNING.evolveShards} + ${COIN}${TUNING.evolveGold}</button>${missing ? `<div class="need">Need ${missing}</div>` : ''}`;
}
function heroActionsHTML(i) {
  if (save.heroes[i].lv < maxLv(save, i)) return levelUpHTML(i);
  return save.heroes[i].ev ? '<button class="btn" disabled>Max level</button>' : evolveHTML(i);
}
function ownedHeroHTML(i) {
  const hero = HEROES[i],
    { lv, ev } = save.heroes[i],
    ultimate = ev ? '' : ` (Ultimate: ${spDesc(i, 1).replace(/^./, (first) => first.toLowerCase())})`;
  return `<div class="hc panel${ev ? ' ev' : ''}">${CORNERS}${heroPortrait(i, ev)}<div><h3>${hero.n}${ev ? '<span class="tag">ULTIMATE</span>' : ''}</h3><div class="sub">${hero.t} · ${elementTag(hero.e)} · ${roleTag(i)} · Level ${lv} of ${maxLv(save, i)}${save.team.includes(i) ? ' · In team' : ''}</div><div class="stats"><span class="well">Attack ${heroAtk(save, i)}</span><span class="well">Health ${heroHp(save, i)}</span></div><div class="spd"><b>${hero.sp}:</b> ${spDesc(i, ev)}${ultimate}</div>${heroActionsHTML(i)}</div></div>`;
}
function renderHeroes() {
  const advice = recruitAdvice(save),
    intro = `<div class="hhead"><h2>Heroes · ${ownedHeroes(save).length} of ${NH}</h2>Level up with gold. At level ${TUNING.levelCap}, evolve a hero with ${TUNING.evolveShards} shards and ${TUNING.evolveGold} gold into their Ultimate form: stronger stats, a stronger special and ${TUNING.ultimateLevelCap - TUNING.levelCap} more levels. Recruit new heroes with shards won in battle.</div>`,
    heroHTML = (i) => (own(save, i) ? ownedHeroHTML(i) : unrecruitedHeroHTML(i, advice.i === i));
  fillMain('heroes', intro + (advice ? adviceHTML(advice) : '') + levelUpAllHTML() + HERO_IDS.map(heroHTML).join(''));
}

/* ---------- the tower screen ---------- */
const MILESTONES_SHOWN = 6;
function milestoneHTML(floor) {
  const isPaid = floor <= save.tower.ms;
  return `<div class="well${isPaid ? ' got' : ''}"><b>Floor ${floor}</b><span>${COIN}${msGold(floor)}${isPaid ? ' · shards claimed' : ` ${SHARD}${msShards(floor)}`}</span></div>`;
}
/* The milestone just behind the last one paid, and those ahead. */
function milestonesShown() {
  const every = TUNING.towerMilestoneFloors,
    first = Math.max(every, Math.floor(save.tower.ms / every) * every - every);
  return Array.from({ length: MILESTONES_SHOWN }, (_, k) => first + k * every);
}
/* The tower screen is headed by the picture its battles are fought in front of. */
function towerBannerHTML() {
  return `<div class="tart"><img src="${stageURL(towerCfg(1).bg)}" alt=""></div>`;
}
function lockedTowerHTML() {
  return `<div class="hhead"><h2>Endless Tower</h2>Floors that never end, each one stronger than the last.</div><div class="tw panel">${CORNERS}${towerBannerHTML()}<h3>Locked</h3><p>Defeat the Ashen Wyrm at the end of Chapter 1 to open the tower.</p></div>`;
}
function autoClimbToggleHTML(isOn) {
  const explanation = isOn
    ? `The next floor starts ${TUNING.towerAutoClimbSeconds} seconds after each win`
    : 'Stop after each floor and choose to climb or leave';
  return `<button class="tgl" data-auto type="button" aria-pressed="${isOn ? 'true' : 'false'}"><span><b>Auto-climb</b><br><small>${explanation}</small></span><i class="tag${isOn ? '' : ' iron'}">${isOn ? 'On' : 'Off'}</i></button>`;
}
function openTowerHTML() {
  const tower = save.tower,
    climbs = tower.runs | 0,
    checkpoint = towerCheckpoint(tower.best),
    checkpointButton =
      checkpoint > 1
        ? `<button class="btn alt" data-f="${checkpoint}">Start at checkpoint · floor ${checkpoint}</button>`
        : '';
  return `<div class="hhead"><h2>Endless Tower</h2>Each floor is one fight, and every floor is stronger than the last. Health and special charges carry over, with a short rest between floors. Every ${TUNING.towerMilestoneFloors}th floor has a boss and pays a reward.</div>
<div class="tw panel">${CORNERS}${towerBannerHTML()}<p>Best floor</p><div class="tbig">${tower.best}</div><p>${climbs} climb${climbs === 1 ? '' : 's'} so far</p>
<button class="btn" data-f="1">Start at floor 1</button>${checkpointButton}
${autoClimbToggleHTML(tower.auto)}</div>
<div class="tw panel">${CORNERS}<h3>Milestones</h3><p>Every ${TUNING.towerMilestoneFloors} floors: gold each time you reach it, plus shards the first time.</p><div class="mls">${milestonesShown().map(milestoneHTML).join('')}</div></div>`;
}
function renderTower() {
  fillMain('tower', towerOpen(save) ? openTowerHTML() : lockedTowerHTML());
}

/* ---------- where gold and shards come from ---------- */
function explainGold() {
  const cleared = STAGE_IDS.filter((i) => save.stages[i].c > 0),
    best = lastOf(cleared),
    example = cleared.length ? `: ${STAGES[best].n} pays ${stageGold(best)} gold` : '';
  notice(
    `<h2>Gold</h2><p>You have ${COIN}${save.gold}</p><ul><li><b>Win stages.</b> A first clear pays double.</li><li><b>Replay cleared stages.</b> Later stages pay more${example}.</li><li><b>Endless Tower.</b> Every ${TUNING.towerMilestoneFloors}th floor pays ${TUNING.towerMilestoneGoldPerFloor} gold × the floor number, every time you reach it.</li></ul><p class="note">Spend gold on the Heroes screen: Level up, Max, Level up all, and evolving (${TUNING.evolveGold} gold).</p>`,
    'Got it',
  );
}
/* The shards the player could go and collect right now. */
function shardsWaitingHTML() {
  const firstClears = STAGE_IDS.filter((i) => unlocked(save, i) && !save.stages[i].c),
    missingStars = STAGE_IDS.filter((i) => save.stages[i].c > 0 && save.stages[i].s < 3),
    nextMilestone = (Math.floor(save.tower.ms / TUNING.towerMilestoneFloors) + 1) * TUNING.towerMilestoneFloors,
    stageNames = (ids) => names(ids.slice(0, 3).map((i) => STAGES[i].n)),
    lines = [];
  if (firstClears.length)
    lines.push(
      `<li><b>${firstClears.reduce((sum, i) => sum + stageShards(i), 0)}</b> for the first clear of ${stageNames(firstClears)}${firstClears.length > 3 ? ' and more' : ''}</li>`,
    );
  if (missingStars.length)
    lines.push(
      `<li><b>${missingStars.length}</b> for 3 stars on ${stageNames(missingStars)}${missingStars.length > 3 ? ` and ${missingStars.length - 3} more` : ''}</li>`,
    );
  if (towerOpen(save))
    lines.push(`<li><b>${msShards(nextMilestone)}</b> for reaching tower floor ${nextMilestone}</li>`);
  return lines.length ? `<p><b>Waiting for you:</b></p><ul>${lines.join('')}</ul>` : '';
}
function explainShards() {
  notice(
    `<h2>Shards</h2><p>You have ${SHARD}${save.shards}</p><ul><li><b>First clears</b> of stages: 1 in Chapter 1, 2 in Chapter 2, more for bosses.</li><li><b>3 stars</b> (finish with ${asPct(TUNING.threeStarHealthFraction)}% health or more): +1 the first time.</li><li><b>Treasure chests:</b> every win opens one. It often holds a shard, and you're guaranteed one after ${TUNING.chestDryRunCount} wins without.</li><li><b>Endless Tower:</b> every ${TUNING.towerMilestoneFloors}th floor, the first time you reach it, plus a chest every time.</li></ul>${shardsWaitingHTML()}<p class="note">Spend shards on the Heroes screen: recruiting heroes and evolving (${TUNING.evolveShards} shards).</p>`,
    'Got it',
  );
}

/* ---------- what a tap on the map, heroes and tower screens does ---------- */
function afterPurchase() {
  persist();
  show('heroes');
}
function onLevelUpAll() {
  const plan = levelUpAll(save);
  if (!plan) return;
  afterPurchase();
  const lines = HERO_IDS.filter((i) => plan.gains[i]).map((i) =>
    rosterLineHTML(
      i,
      `<b>${HEROES[i].n}</b> +${plan.gains[i]} level${plan.gains[i] > 1 ? 's' : ''} · now level ${save.heroes[i].lv}`,
    ),
  );
  notice(
    `<h2>Team upgraded</h2><div class="roster">${lines.join('')}</div><p>Spent ${plan.spent} gold. ${save.gold} gold left.</p>`,
    'Nice',
  );
}
function onRecruit(i) {
  if (!recruit(save, i)) return;
  afterPurchase();
  const hero = HEROES[i];
  notice(
    `<h2>${hero.n} joins you</h2>${portraitPreviewHTML(i, 0)}<p>${hero.t} · ${elementTag(hero.e)}</p><p>${hero.sp}: ${spDesc(i, 0)}.</p><p class="note">Pick ${hero.n} in your team before your next battle.</p>`,
    'Great',
  );
}
function onEvolve(i) {
  if (!evolve(save, i)) return;
  afterPurchase();
  notice(
    `<h2>${HEROES[i].n}</h2>${portraitPreviewHTML(i, 1)}<p>Ultimate form unlocked. ${HEROES[i].sp} now: ${spDesc(i, 1)}.</p>`,
    'Great',
  );
}
/* The first entry whose selector matches what was tapped (or something around it) handles the tap. */
const MAIN_ACTIONS = [
  ['.node', (el) => unlocked(save, +el.dataset.i) && preCard({ mode: 'stage', stage: +el.dataset.i })],
  [
    '[data-ch]',
    (el) => {
      save.ch = +el.dataset.ch;
      renderMap(false);
    },
  ],
  [
    '[data-auto]',
    () => {
      save.tower.auto = save.tower.auto ? 0 : 1;
      persist();
      renderTower();
    },
  ],
  ['[data-f]', (el) => preCard({ mode: 'tower', floor: +el.dataset.f })],
  ['#help', () => intro()],
  ['#upall', onLevelUpAll],
  ['[data-rec]', (el) => onRecruit(+el.dataset.rec)],
  ['[data-max]', (el) => maxOut(save, +el.dataset.max) && afterPurchase()],
  ['[data-up]', (el) => levelUp(save, +el.dataset.up) && afterPurchase()],
  ['[data-evo]', (el) => onEvolve(+el.dataset.evo)],
];
function onMainClick(e) {
  for (const [selector, act] of MAIN_ACTIONS) {
    const el = e.target.closest(selector);
    if (!el) continue;
    if (!el.disabled) act(el);
    return;
  }
}

/* ---------- how a battle ends ---------- */
function unlockedNoteHTML(i, isFirstClear) {
  const chapterIndex = chapterOf(i),
    nextChapter = CHAPTERS[chapterIndex + 1];
  if (!isFirstClear) return '';
  if (!STAGES[i].isBoss)
    return i + 1 < CHAPTERS[chapterIndex].endStage ? `<p>Next stage unlocked: ${STAGES[i + 1].n}</p>` : '';
  if (!nextChapter) return '<p>Chapter cleared! Replay any stage for more gold and shards.</p>';
  return `<p><b style="color:#bfe8ff">Chapter ${chapterIndex + 2} unlocked: ${nextChapter.n}.</b>${chapterIndex === 0 ? ' The Endless Tower is open too.' : ''}</p>`;
}
function victory(result) {
  const i = result.stage,
    healthFraction = result.hp / result.maxHp,
    stars = starsFor(healthFraction),
    paid = reward(save, i, stars, Math.random),
    opensChapter = paid.first && STAGES[i].isBoss && chapterOf(i) + 1 < CHAPTERS.length;
  persist();
  card(`<h2>Victory</h2><div class="bigstars">${starsHTML(stars)}</div>
${rewardRowHTML(paid.gold, paid.shards)}
${paid.first ? '<p>First clear bonus</p>' : ''}${chestHTML(paid.chest)}${unlockedNoteHTML(i, paid.first)}<p class="note">Moves ${result.turns} · Best combo ×${result.bestCombo} · Health left ${Math.round(healthFraction * 100)}%</p>
<button class="btn" id="cont">Continue</button><button class="btn alt" id="again">Fight again</button>`);
  $('cont').onclick = () => {
    if (opensChapter) save.ch = chapterOf(i) + 1;
    leaveTo('map');
  };
  $('again').onclick = () => {
    hideOv();
    enterBattle(stageCfg(i));
  };
}
function stageDefeat(result) {
  card(`<h2>Defeated</h2><p>Your team fell on wave ${result.wavesCleared + 1} of ${result.waveCount}.</p><p>Level up your heroes with gold from earlier stages, or try a different team.</p>
<button class="btn" id="again">Try again</button><button class="btn alt" id="heroes">Go to heroes</button>`);
  $('again').onclick = () => {
    show('map');
    preCard({ mode: 'stage', stage: result.stage });
  };
  $('heroes').onclick = () => leaveTo('heroes');
}
function towerDefeat(result) {
  const checkpoint = towerCheckpoint(save.tower.best);
  card(`<h2>Climb over</h2><p>Your team fell on floor ${result.floor}.</p><p>Best floor: <b>${save.tower.best}</b></p><p class="note">Level up and evolve your heroes, then climb again.${checkpoint > 1 ? ` You can restart from the floor ${checkpoint} checkpoint.` : ''}</p>
<button class="btn" id="again">Back to the tower</button><button class="btn alt" id="heroes">Go to heroes</button>`);
  $('again').onclick = () => leaveTo('tower');
  $('heroes').onclick = () => leaveTo('heroes');
}

/* ---------- climbing the tower, floor after floor ---------- */
let climbTimer = 0,
  climbOn = null;
function milestoneRewardHTML(paid) {
  return paid.isMilestone ? `${rewardRowHTML(paid.gold, paid.shards)}${chestHTML(paid.chest)}` : '';
}
/* Auto-climb: a panel over the board counts down to the next floor. */
function showClimbCountdown(climb, paid) {
  const panel = $('clr');
  panel.innerHTML = `<h3>Floor ${climb.floor} cleared</h3>${paid.isRecord ? '<p style="color:var(--gold);font-weight:800">New best floor!</p>' : ''}${milestoneRewardHTML(paid)}<p>Health ${climb.healthPct}% → ${climb.restedPct}%</p><div class="cbar"><b style="animation-duration:${TUNING.towerAutoClimbSeconds}s"></b></div><button class="btn" id="cnow" type="button">Climb now ›</button><p class="note">Floor ${climb.floor + 1} starts in ${TUNING.towerAutoClimbSeconds} seconds. Tap Pause to stop.</p>`;
  $('combo').classList.remove('on');
  panel.hidden = false;
  climbOn = climb.on;
  $('cnow').onclick = climb.on;
  climbTimer = setTimeout(climb.on, TUNING.towerAutoClimbSeconds * 1000);
}
function nextMilestoneNoteHTML(floorAhead) {
  const every = TUNING.towerMilestoneFloors,
    milestone = Math.ceil(floorAhead / every) * every,
    shards = milestone > save.tower.ms ? ` and ${msShards(milestone)} shards` : '';
  return `<p class="note">Next reward at floor ${milestone}: ${msGold(milestone)} gold${shards}</p>`;
}
function showClimbCard(climb, paid) {
  const record = paid.isRecord
      ? '<p><b style="color:var(--gold)">New best floor!</b></p>'
      : `<p>Best floor: ${save.tower.best}</p>`,
    rewards = paid.isMilestone
      ? `${milestoneRewardHTML(paid)}<p class="note">Milestone reward for floor ${climb.floor}.${paid.shards ? '' : ' Shards are paid the first time you reach a milestone.'}</p>`
      : nextMilestoneNoteHTML(climb.floor + 1);
  card(`<h2>Floor ${climb.floor} cleared</h2>${record}
${rewards}
<p>Health ${climb.healthPct}%, back to ${climb.restedPct}% after a short rest. Special charges carry over.</p>
<button class="btn" id="tnext">Climb to floor ${climb.floor + 1}</button><button class="btn alt" id="tleave">Leave the tower</button>`);
  $('tnext').onclick = climb.on;
  $('tleave').onclick = () => leaveTo('tower');
}
function towerWin(result) {
  const paid = towerReward(save, result.floor, Math.random),
    healthFraction = result.hp / result.maxHp,
    restedFraction = Math.min(1, healthFraction + TUNING.towerRestHealthFraction),
    carry = { board: result.board, pw: result.powerGems, fever: result.fever },
    climb = {
      floor: result.floor,
      healthPct: Math.round(healthFraction * 100),
      restedPct: Math.round(restedFraction * 100),
      on() {
        clearTimeout(climbTimer);
        climbTimer = 0;
        climbOn = null;
        $('clr').hidden = true;
        hideOv();
        enterBattle(towerCfg(result.floor + 1, restedFraction, result.charges, carry));
      },
    };
  persist();
  holdPicturesOf(towerCfg(result.floor + 1), save.team);
  if (save.tower.auto) showClimbCountdown(climb, paid);
  else showClimbCard(climb, paid);
}
function battleOver(result) {
  if (!result.isWon) return result.mode === 'tower' ? towerDefeat(result) : stageDefeat(result);
  return result.mode === 'tower' ? towerWin(result) : victory(result);
}

/* ---------- pausing and leaving a battle ---------- */
const KEPT_NOTE = '<p class="note">Your best floor and milestone rewards are kept.</p>';
function pauseBetweenFloors() {
  const climbOnNow = climbOn;
  clearTimeout(climbTimer);
  climbTimer = 0;
  card(
    `<h2>Paused</h2><p>Floor ${S.floor} cleared.</p><button class="btn" id="stay">Climb to floor ${S.floor + 1}</button><button class="btn alt" id="leave">Leave the tower</button>${KEPT_NOTE}`,
  );
  $('stay').onclick = climbOnNow;
  $('leave').onclick = () => {
    climbOn = null;
    $('clr').hidden = true;
    leaveTo('tower');
  };
}
function pauseFloor() {
  card(
    `<h2>Paused</h2><p>Floor ${S.floor} · Health ${Math.round((S.hp / S.maxHp) * 100)}%</p><button class="btn" id="stay">Resume</button><button class="btn alt" id="leave">Leave the tower</button>${KEPT_NOTE}`,
  );
  $('stay').onclick = closeAndResume;
  $('leave').onclick = () => {
    abandonBattle();
    leaveTo('tower');
  };
}
function askRetreat() {
  card(
    `<h2>Retreat?</h2><p>You'll leave this battle and earn no rewards.</p><button class="btn" id="stay">Keep fighting</button><button class="btn alt" id="leave">Retreat</button>`,
  );
  $('stay').onclick = closeAndResume;
  $('leave').onclick = () => {
    abandonBattle();
    leaveTo('map');
  };
}
function onRetreatClick() {
  if (!S) return;
  const isTower = S.mode === 'tower';
  if (isTower && climbOn) return pauseBetweenFloors();
  if (S.phase !== 'player') return;
  pauseTurnTimer();
  if (isTower) pauseFloor();
  else askRetreat();
}
function onElementsClick() {
  if (!S) return;
  pauseTurnTimer();
  card(`<h2>Elements</h2>${elemChart()}<button class="btn" id="ok">Back to battle</button>`);
  $('ok').onclick = closeAndResume;
}

/* ---------- the intro ---------- */
/* Everything a first battle asks of the player, in the order it comes up. */
const INTRO_RULES = [
  [
    'The board',
    [
      'Swipe a gem onto any neighbor, diagonals included, to make a line of 3 or more. Take your time over the first swap.',
      `That swap starts a ${TUNING.comboSeconds}-second clock, and each further match adds ${TUNING.comboSecondsPerSwap} s to it. Keep swapping to match more: matched gems stay lit in place, and touching lines of one color grow into one group. A swap that matches nothing ends your turn, and so does the clock.`,
      `A group of ${TUNING.powerGemFromSize} leaves a power gem, lettered I; each gem more raises it, up to ${TIER_NUMERALS[TIER_NUMERALS.length - 1]}. Match a power gem and the heroes of its color hit every enemy.`,
      'Swap two power gems that touch and every gem of both colors lights up, with every other power gem among them. Keep matching the other colors: it all goes off together when your turn ends.',
      `Each new group adds one to your combo, and a power gem that goes off adds its numeral. Making a group bigger, or joining two, never lowers it. Combos also fill the Fever meter: ×${TUNING.feverDamageMultiplier} damage for ${TUNING.feverMoves} moves.`,
      "Some enemies freeze gems: frozen gems can't move, but still shatter in a match. Rooted gems break free when you match next to them.",
    ],
  ],
  [
    'The fight',
    [
      'Each color powers the heroes of that color. Chains and combos hit harder.',
      'Light gems also heal your team.',
      'Tap an enemy to target it. Tap a glowing hero to use their special.',
      `Big combos pay off: ×${TIER.surge} Surge charges every special, ×${TIER.bonus} gives a bonus move, ×${TIER.shock} sends a Shockwave.`,
    ],
  ],
  [
    'Your company',
    [
      `Pick ${TEAM_SIZE} heroes before each battle. Recruit more with shards.`,
      'Win gold and shards, then level up and evolve your heroes.',
    ],
  ],
];
const introRulesHTML = ([title, rules]) =>
  `<section class="rules well"><h3>${title}</h3><ul>${rules.map((rule) => `<li>${rule}</li>`).join('')}</ul></section>`;
function intro() {
  const heroLine = (i) =>
    rosterLineHTML(i, `<b>${HEROES[i].n}</b>, ${NAME[HEROES[i].e]}. ${HEROES[i].sp}: ${spDesc(i, save.heroes[i].ev)}`);
  card(`<h2 class="wordmark">${LOGO}</h2><p>The Ashen Wyrm has woken. Climb the Ashen Vale with your heroes.</p>
${INTRO_RULES.map(introRulesHTML).join('')}
<h3>Your heroes</h3><div class="roster">${ownedHeroes(save).map(heroLine).join('')}</div>
<h3>Elements</h3>${elemChart()}
<button class="btn" id="go">${save.seen ? 'Got it' : 'Start adventure'}</button>`);
  $('go').onclick = () => {
    hideOv();
    if (save.seen) return;
    save.seen = 1;
    persist();
  };
}

function initScreens() {
  $('card').addEventListener('click', onCardClick);
  mainEl.addEventListener('click', onMainClick);
  $('nav').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button) show(button.dataset.s);
  });
  $('goldv').addEventListener('click', explainGold);
  $('shardv').addEventListener('click', explainShards);
  $('elh').addEventListener('click', onElementsClick);
  $('retreat').addEventListener('click', onRetreatClick);
}
export { battleOver, initScreens, intro, preCard, show, startTower };
