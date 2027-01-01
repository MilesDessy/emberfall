import { CHAPTERS, COL, FOES, HEROES, NAME, NH, RCOL, STAGES, TEAM_SIZE, TIER, TUNING, asPct } from '../data.js';
import {
  adv,
  avgAdv,
  avgHurt,
  cfgFoes,
  chUnlocked,
  goalFoes,
  heroAtk,
  heroHp,
  maxLv,
  msGold,
  msShards,
  own,
  planAll,
  planOne,
  reward,
  role,
  rollChest,
  spDesc,
  stageCfg,
  stageGold,
  stageShards,
  starsFor,
  suggest,
  towerCfg,
  towerCheckpoint,
  towerOpen,
  unlocked,
  upCost,
} from '../rules.js';
import { persist, save } from '../save.js';
import { CHEST_SVG, COIN, LOCK, SHARD, TOWERART, foeURL, gemURL, heroPortrait, star } from '../art.js';
import { S, abandonBattle, pauseTurnTimer, resumeTurnTimer, startBattle } from '../battle.js';
import { $ } from './dom.js';
const mainEl = $('main');
let screen = '';
const foeTxt = (k) => `${FOES[k].n} (${NAME[FOES[k].e]}${FOES[k].tr ? ', ' + FOES[k].tr : ''})`;
function updCur() {
  $('goldv').innerHTML = COIN + save.gold;
  $('shardv').innerHTML = SHARD + save.shards;
  $('goldv').setAttribute('aria-label', save.gold + ' gold, tap for where to earn more');
  $('shardv').setAttribute('aria-label', save.shards + ' shards, tap for where to earn more');
}
function show(s) {
  const prev = screen;
  screen = s;
  $('home').hidden = s === 'battle';
  $('app').hidden = s !== 'battle';
  if (s === 'battle') {
    scrollTo(0, 0);
    return;
  }
  document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === s)));
  updCur();
  if (s === 'map') renderMap(prev === 'map');
  else if (s === 'heroes') {
    renderHeroes();
    if (prev !== 'heroes') mainEl.scrollTop = 0;
  } else {
    renderTower();
    if (prev !== 'tower') mainEl.scrollTop = 0;
  }
}
function renderMap(keep) {
  const prevTop = mainEl.scrollTop;
  if (!chUnlocked(save, save.ch)) save.ch = 0;
  const C = CHAPTERS[save.ch],
    fr = C.frost,
    jg = C.jungle,
    idx = [];
  for (let i = C.a; i < C.b; i++) idx.push(i);
  const top = 72,
    steps = idx.map((i, k) => (k ? (STAGES[i].boss || STAGES[i].mini ? 178 : 120) : 0)),
    span = steps.reduce((a, b) => a + b, 0),
    H = top * 2 + span;
  const ys = [];
  idx.forEach((i, k) => ys.push(k ? ys[k - 1] - steps[k] : H - top));
  const y = (k) => ys[k];
  const next = idx.find((i) => unlocked(save, i) && save.stages[i].c === 0) ?? -1;
  const done = save.stages[C.b - 1].c > 0;
  const lastDone = idx.reduce((m, i, k) => (save.stages[i].c ? k : m), -1);
  const pts = idx.map((i, k) => `${STAGES[i].x},${y(k)}`);
  mainEl.innerHTML = `<div class="chtabs">${CHAPTERS.map((c, k) => {
    const ok = chUnlocked(save, k);
    return `<button data-ch="${k}" aria-pressed="${k === save.ch}"${ok ? '' : ' disabled'}><small>Chapter ${k + 1}</small><b>${c.n}</b>${ok ? '' : `<small>Beat ${k ? CHAPTERS[k - 1].n : ''} first</small>`}</button>`;
  }).join('')}</div>
<div class="chap"><div><h2${fr ? ' style="color:#bfe8ff"' : jg ? ' style="color:#c8f58a"' : ''}>${C.n}</h2><p>${done ? 'Chapter cleared. Replay stages for gold and shards.' : `Chapter ${save.ch + 1} · ${C.goal}`}</p></div><button class="btn alt" id="help">How to play</button></div>
<div id="mapwrap" class="panel${fr ? ' frost' : jg ? ' jungle' : ''}" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${fr ? '#2a3a5a' : jg ? '#2a4a2a' : '#4a2636'}" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>${lastDone >= 0 ? `<polyline points="${pts.slice(0, lastDone + 2).join(' ')}" fill="none" stroke="${fr ? '#9fdcff' : jg ? '#8ad13a' : '#e6ae42'}" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''}</svg>
${idx
  .map((i, k) => {
    const s = STAGES[i],
      sv = save.stages[i],
      lk = !unlocked(save, i),
      last = s.w[s.w.length - 1],
      ico = s.boss || s.mini ? last[last.length - 1] : s.w[0][0];
    const icon = lk
      ? LOCK
      : `<img src="${foeURL(ico)}" alt=""${FOES[ico].is ? ` style="width:${FOES[ico].is * 100}%;height:${FOES[ico].is * 100}%"` : ''}>`;
    return `<button class="node${s.boss || s.mini ? ' boss' : ''}${lk ? ' lock' : ''}${sv.c ? ' done' : ''}${i === next ? ' next' : ''}" data-i="${i}" style="left:${s.x}%;top:${y(k)}px" aria-label="Stage ${k + 1}, ${s.n}${lk ? ', locked' : `, ${sv.s} stars`}"${lk ? ' aria-disabled="true"' : ''}>${i === next ? '<span class="halo"></span>' : ''}<span class="disc">${icon}</span><span class="lbl">${k + 1}. ${s.n}</span><span class="stars">${[0, 1, 2].map((q) => star(q < sv.s)).join('')}</span></button>`;
  })
  .join('')}</div>`;
  if (keep) {
    mainEl.scrollTop = prevTop;
    return;
  }
  const tgt = mainEl.querySelector('.node.next') || mainEl.querySelector('.node');
  if (tgt)
    requestAnimationFrame(() => {
      mainEl.scrollTop = Math.max(
        0,
        tgt.offsetTop + mainEl.querySelector('#mapwrap').offsetTop - mainEl.clientHeight / 2,
      );
    });
}
/* ---------- roles, team summary, recruit advice ---------- */
function elemChart() {
  const g = (e, x, y) =>
    `<image href="${gemURL(e)}" x="${x - 27}" y="${y - 27}" width="54" height="54"/><text class="nmx" x="${x}" y="${y + 38}" text-anchor="middle">${NAME[e]}</text>`;
  const ar = (x1, y1, x2, y2, lx, ly) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffcf6b" stroke-width="2.5" marker-end="url(#ah)"/><text x="${lx}" y="${ly}" text-anchor="middle">×${TUNING.strongHitMultiplier}</text>`;
  return `<svg class="ech" viewBox="0 0 300 308" role="img" aria-label="Fire beats Nature, Nature beats Water, Water beats Fire. Light and Dark beat each other.">
<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="#ffcf6b"/></marker></defs>
${g(0, 150, 34)}${g(2, 250, 176)}${g(1, 50, 176)}
${ar(178, 58, 232, 138, 222, 88)}${ar(214, 184, 88, 184, 150, 174)}${ar(66, 138, 120, 58, 76, 88)}
${g(3, 70, 262)}${g(4, 230, 262)}
<line x1="104" y1="262" x2="196" y2="262" stroke="#ffcf6b" stroke-width="2.5" marker-start="url(#ah)" marker-end="url(#ah)"/><text x="150" y="252" text-anchor="middle">×${TUNING.strongHitMultiplier} both ways</text>
</svg><p>An arrow means that color hits the next one <b>×${TUNING.strongHitMultiplier}</b>. Against the arrow it only hits <b>×${TUNING.weakHitMultiplier}</b>.</p><p class="note">Heroes attack with gems of their own color, so a Nature hero is strong against Water enemies. The small gem badge on each enemy shows the color that beats it.</p>`;
}
const roleTag = (i) => `<span class="role" style="color:${RCOL[role(i)]}">${role(i)}</span>`;
const names = (a) => (a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
function teamSummary(team, keys) {
  const roles = {},
    cov = [0, 0, 0, 0, 0],
    tips = [];
  team.forEach((i) => {
    roles[role(i)] = (roles[role(i)] || 0) + 1;
    cov[HEROES[i].e]++;
  });
  const full = team.length === TEAM_SIZE,
    els = keys.flatMap((k) => (FOES[k].boss ? [k, k, k] : [k])).map((k) => FOES[k].e);
  if (full) {
    const strong = team.filter((i) => avgAdv(i, els) >= 1.15),
      weak = team.filter((i) => avgAdv(i, els) <= 0.9);
    if (strong.length) tips.push(['good', `Strong here: ${names(strong.map((i) => HEROES[i].n))}`]);
    else {
      const best = [0, 1, 2, 3, 4].filter((a) => els.reduce((s, e) => s + adv(a, e), 0) / els.length >= 1.15);
      if (best.length)
        tips.push([
          'warn',
          `Nobody has the advantage here. ${names(best.map((e) => NAME[e]))} heroes would hit harder.`,
        ]);
    }
    if (weak.length) tips.push(['warn', `Weak here: ${names(weak.map((i) => HEROES[i].n))}`]);
    if (!roles.Healer) tips.push(['warn', 'No healer. Only Light gems will restore health.']);
    const idle = [0, 1, 2, 3, 4].filter((e) => !cov[e]);
    if (idle.length)
      tips.push(['warn', `${names(idle.map((e) => NAME[e]))} gems won't attack: no hero of that color.`]);
  }
  return `<div class="tcov">${[0, 1, 2, 3, 4].map((e) => `<span class="${cov[e] ? '' : 'off'}" aria-label="${cov[e]} ${NAME[e]}"><i style="background:${COL[e]}"></i>${cov[e]}</span>`).join('')}<span class="troles">${
    ['Damage', 'Healer', 'Control', 'Support']
      .filter((r) => roles[r])
      .map((r) => `${roles[r]} ${r}`)
      .join(' · ') || `Pick ${TEAM_SIZE} heroes`
  }</span></div>${tips
    .slice(0, 3)
    .map(([c, t]) => `<p class="${c}">${t}</p>`)
    .join('')}`;
}
function advise() {
  const cand = HEROES.map((_, i) => i).filter((i) => !own(save, i));
  if (!cand.length) return null;
  const g = goalFoes(save),
    els = g.keys.map((k) => FOES[k].e),
    have = new Set(
      HEROES.map((_, i) => i)
        .filter((i) => own(save, i))
        .map(role),
    );
  const sc = (i) =>
    (((HEROES[i].atk + HEROES[i].hp * 0.12) * avgAdv(i, els)) / avgHurt(i, els)) * (have.has(role(i)) ? 1 : 1.35);
  const i = cand.sort((a, b) => sc(b) - sc(a))[0],
    H = HEROES[i],
    r = [];
  if (avgAdv(i, els) >= 1.1) {
    const beat = [...new Set(els)].filter((e) => adv(H.e, e) > 1).map((e) => NAME[e]);
    r.push(`strong against the ${names(beat)} enemies in ${g.name}`);
  }
  if (!have.has(role(i))) r.push(`your first ${role(i)} hero`);
  if (!r.length) r.push(`the best overall fit for ${g.name}`);
  return { i, why: `<b>${H.n}</b>: ${r.join(', and ')}. ${H.sp}: ${spDesc(i, 0)}.` };
}
/* ---------- pre-battle card with team picker ---------- */
let pickT = [],
  pickCfg = null;
function pickHTML() {
  const ids = HEROES.map((_, i) => i).filter((i) => own(save, i));
  return `<div class="pick"><div class="pickh"><b>Choose ${TEAM_SIZE} heroes</b><span class="cnt" id="pcnt"></span><button class="mini" id="psug" type="button">Suggest</button></div><div class="pgrid">${ids.map((i) => `<button class="ph" data-h="${i}" type="button" aria-pressed="false" aria-label="${HEROES[i].n}, ${NAME[HEROES[i].e]}, ${role(i)}">${heroPortrait(i, save.heroes[i].ev)}<i style="background:${COL[HEROES[i].e]}"></i><span class="no"></span>${HEROES[i].n}</button>`).join('')}</div><div class="tsum" id="tsum"></div>${ids.length < NH ? '<p class="note" style="margin-top:6px">Recruit more heroes with shards on the Heroes screen.</p>' : ''}</div>`;
}
function updPick() {
  document.querySelectorAll('.ph').forEach((b) => {
    const i = +b.dataset.h,
      k = pickT.indexOf(i);
    b.classList.toggle('on', k >= 0);
    b.setAttribute('aria-pressed', String(k >= 0));
    b.querySelector('.no').textContent = k >= 0 ? k + 1 : '';
  });
  const c = $('pcnt');
  if (c) c.textContent = `${pickT.length}/${TEAM_SIZE}`;
  const f = $('fight');
  if (f) f.disabled = pickT.length !== TEAM_SIZE;
  const t = $('tsum');
  if (t && pickCfg) t.innerHTML = teamSummary(pickT, cfgFoes(pickCfg));
}
function preCard(cfg) {
  pickCfg = cfg;
  pickT = save.team.filter((i) => own(save, i)).slice(0, 5);
  for (let i = 0; pickT.length < TEAM_SIZE && i < NH; i++) if (own(save, i) && !pickT.includes(i)) pickT.push(i);
  const foes = [...new Set(cfgFoes(cfg))];
  let head;
  if (cfg.mode === 'stage') {
    const i = cfg.stage,
      s = STAGES[i],
      C = CHAPTERS[s.ch | 0],
      sv = save.stages[i],
      first = sv.c === 0;
    head = `<h2>${s.n}</h2><p>${C.n} · Stage ${i - C.a + 1} · ${s.w.length} waves</p>
<div class="preview">${foes.map((k) => `<img src="${foeURL(k)}" alt="${FOES[k].n}">`).join('')}</div>
<p>${foes.map(foeTxt).join(', ')}</p>
<div class="rw"><span>${COIN}${stageGold(i) * (first ? 2 : 1)}</span>${first ? `<span>${SHARD}${stageShards(i)}</span>` : ''}</div>
<p class="note">${first ? 'First clear pays double gold and shards.' : 'Replays pay gold and sometimes a shard.'} Finish with ${asPct(TUNING.threeStarHealthFraction)}% health for 3 stars.</p>
<div class="stars" style="gap:4px">${[0, 1, 2].map((k) => star(k < sv.s)).join('')}</div>`;
  } else {
    head = `<h2>Endless Tower</h2><p>Starting at floor ${cfg.floor}. Your team stays the same for the whole climb.</p>
<div class="preview">${foes.map((k) => `<img src="${foeURL(k)}" alt="${FOES[k].n}">`).join('')}</div>
<p>Floor ${cfg.floor}: ${foes.map(foeTxt).join(', ')}</p>`;
  }
  card(
    head +
      pickHTML() +
      `<button class="btn" id="fight">${cfg.mode === 'tower' ? 'Enter the tower' : 'Fight'}</button><button class="btn alt" id="close">Back</button>`,
  );
  updPick();
  $('fight').onclick = () => {
    if (pickT.length !== TEAM_SIZE) return;
    save.team = pickT.slice();
    persist();
    hideOv();
    if (cfg.mode === 'tower') startTower(cfg.floor);
    else startBattle(stageCfg(cfg.stage));
  };
  $('close').onclick = hideOv;
}
/* ---------- heroes screen ---------- */
function allBtn() {
  const p = planAll(save);
  if (p.n)
    return `<div class="allbox panel"><button class="btn" id="upall">Level up all · +${p.n} level${p.n > 1 ? 's' : ''} · ${COIN}${p.spent}</button><div class="need">Spreads your gold over your team first, then your other heroes, lowest level first. Evolutions stay manual.</div></div>`;
  const left = save.heroes.some((h, i) => own(save, i) && h.lv < maxLv(save, i));
  return `<div class="allbox panel"><button class="btn" disabled>Level up all</button><div class="need">${left ? 'Not enough gold for another level yet.' : 'Every hero is at max level. Evolve them to go further.'}</div></div>`;
}
function renderHeroes() {
  const n = HEROES.filter((_, i) => own(save, i)).length,
    ad = advise();
  let adv1 = '';
  if (ad) {
    const H = HEROES[ad.i],
      ok = save.shards >= H.cost;
    adv1 = `<div class="advp panel">${heroPortrait(ad.i, 0)}<div><h3>RECRUIT ADVICE</h3><p>${ad.why}</p><div class="need">${ok ? `You have enough shards: recruit ${H.n} below for ${H.cost}.` : `${H.cost - save.shards} more shards to go. Shards come from first clears, 3-star clears and tower milestones.`}</div></div></div>`;
  }
  mainEl.innerHTML =
    `<div class="hhead"><h2>Heroes · ${n} of ${NH}</h2>Level up with gold. At level ${TUNING.levelCap}, evolve a hero with ${TUNING.evolveShards} shards and ${TUNING.evolveGold} gold into their Ultimate form: stronger stats, a stronger special and ${TUNING.ultimateLevelCap - TUNING.levelCap} more levels. Recruit new heroes with shards won in battle.</div>${adv1}${allBtn()}` +
    HEROES.map((h, i) => {
      const sv = save.heroes[i],
        mx = maxLv(save, i);
      if (!sv.own) {
        const ok = save.shards >= h.cost;
        const rec = ad && ad.i === i;
        return `<div class="hc panel lockd${rec ? ' rec' : ''}">${heroPortrait(i, 0)}<div><h3>${h.n}${rec ? '<span class="recb">RECOMMENDED</span>' : '<span class="lk">NOT RECRUITED</span>'}</h3><div class="sub">${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span> · ${roleTag(i)}</div><div class="stats"><span>Attack ${h.atk}</span><span>Health ${h.hp}</span></div><div class="spd"><b>${h.sp}:</b> ${spDesc(i, 0)}</div><button class="btn" data-rec="${i}"${ok ? '' : ' disabled'}>Recruit · ${SHARD}${h.cost}</button>${ok ? '' : `<div class="need">Need ${h.cost - save.shards} more shards</div>`}</div></div>`;
      }
      let act = '';
      if (sv.lv < mx) {
        const c = upCost(sv.lv),
          pm = planOne(save, i);
        act = `<button class="btn" data-up="${i}"${save.gold < c ? ' disabled' : ''}>Level up · ${COIN}${c}</button>${pm.n >= 2 ? `<button class="btn alt mx" data-max="${i}">Max · +${pm.n} levels · ${COIN}${pm.c}</button>` : ''}${save.gold < c ? `<div class="need">Need ${c - save.gold} more gold</div>` : ''}`;
      } else if (!sv.ev) {
        const ok = save.gold >= TUNING.evolveGold && save.shards >= TUNING.evolveShards;
        act = `<button class="btn" data-evo="${i}"${ok ? '' : ' disabled'}>Evolve · ${SHARD}${TUNING.evolveShards} + ${COIN}${TUNING.evolveGold}</button>${ok ? '' : `<div class="need">Need ${[save.shards < TUNING.evolveShards ? `${TUNING.evolveShards - save.shards} more shards` : '', save.gold < TUNING.evolveGold ? `${TUNING.evolveGold - save.gold} more gold` : ''].filter(Boolean).join(' and ')}</div>`}`;
      } else act = '<button class="btn" disabled>Max level</button>';
      return `<div class="hc panel${sv.ev ? ' ev' : ''}">${heroPortrait(i, sv.ev)}<div><h3>${h.n}${sv.ev ? '<span class="badge">ULTIMATE</span>' : ''}</h3><div class="sub">${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span> · ${roleTag(i)} · Level ${sv.lv} of ${mx}${save.team.includes(i) ? ' · In team' : ''}</div><div class="stats"><span>Attack ${heroAtk(save, i)}</span><span>Health ${heroHp(save, i)}</span></div><div class="spd"><b>${h.sp}:</b> ${spDesc(i, sv.ev)}${!sv.ev ? ` (Ultimate: ${spDesc(i, 1).replace(/^./, (c) => c.toLowerCase())})` : ''}</div>${act}</div></div>`;
    }).join('');
}
/* ---------- tower ---------- */
function startTower(n) {
  save.tower.runs = (save.tower.runs | 0) + 1;
  persist();
  startBattle(towerCfg(n));
}
function renderTower() {
  const t = save.tower;
  if (!towerOpen(save)) {
    mainEl.innerHTML = `<div class="hhead"><h2>Endless Tower</h2>Floors that never end, each one stronger than the last.</div><div class="tw panel"><div class="tart">${TOWERART}</div><h3>Locked</h3><p>Defeat the Ashen Wyrm at the end of Chapter 1 to open the tower.</p></div>`;
    return;
  }
  const cp = towerCheckpoint(t.best);
  const rows = [];
  const every = TUNING.towerMilestoneFloors;
  for (let f = Math.max(every, Math.floor(t.ms / every) * every - every); rows.length < 6; f += every) rows.push(f);
  mainEl.innerHTML = `<div class="hhead"><h2>Endless Tower</h2>Each floor is one fight, and every floor is stronger than the last. Health and special charges carry over, with a short rest between floors. Every ${TUNING.towerMilestoneFloors}th floor has a boss and pays a reward.</div>
<div class="tw panel"><div class="tart">${TOWERART}</div><p>Best floor</p><div class="tbig">${t.best}</div><p>${t.runs | 0} climb${(t.runs | 0) === 1 ? '' : 's'} so far</p>
<button class="btn" data-f="1">Start at floor 1</button>${cp > 1 ? `<button class="btn alt" data-f="${cp}">Start at checkpoint · floor ${cp}</button>` : ''}
<button class="tgl" data-auto type="button" aria-pressed="${t.auto ? 'true' : 'false'}"><span><b>Auto-climb</b><br><small>${t.auto ? `The next floor starts ${TUNING.towerAutoClimbSeconds} seconds after each win` : 'Stop after each floor and choose to climb or leave'}</small></span><i>${t.auto ? 'On' : 'Off'}</i></button></div>
<div class="tw panel"><h3>Milestones</h3><p>Every ${TUNING.towerMilestoneFloors} floors: gold each time you reach it, plus shards the first time.</p><div class="mls">${rows.map((f) => `<div class="${f <= t.ms ? 'got' : ''}"><b>Floor ${f}</b><span>${COIN}${msGold(f)}${f > t.ms ? ` ${SHARD}${msShards(f)}` : ' · shards claimed'}</span></div>`).join('')}</div></div>`;
}
function curHint(kind) {
  const cleared = STAGES.map((_, i) => i).filter((i) => save.stages[i].c > 0),
    best = cleared.length ? Math.max(...cleared) : -1;
  if (kind === 'gold') {
    card(
      `<h2>Gold</h2><p>You have ${COIN}${save.gold}</p><ul><li><b>Win stages.</b> A first clear pays double.</li><li><b>Replay cleared stages.</b> Later stages pay more${best >= 0 ? `: ${STAGES[best].n} pays ${stageGold(best)} gold` : ''}.</li><li><b>Endless Tower.</b> Every ${TUNING.towerMilestoneFloors}th floor pays ${TUNING.towerMilestoneGoldPerFloor} gold × the floor number, every time you reach it.</li></ul><p class="note">Spend gold on the Heroes screen: Level up, Max, Level up all, and evolving (${TUNING.evolveGold} gold).</p><button class="btn" id="ok">Got it</button>`,
    );
  } else {
    const firsts = STAGES.map((_, i) => i).filter((i) => unlocked(save, i) && !save.stages[i].c),
      stars = cleared.filter((i) => save.stages[i].s < 3),
      t = save.tower,
      nf = (Math.floor(t.ms / TUNING.towerMilestoneFloors) + 1) * TUNING.towerMilestoneFloors,
      wait = [];
    if (firsts.length)
      wait.push(
        `<li><b>${firsts.reduce((a, i) => a + stageShards(i), 0)}</b> for the first clear of ${names(firsts.slice(0, 3).map((i) => STAGES[i].n))}${firsts.length > 3 ? ' and more' : ''}</li>`,
      );
    if (stars.length)
      wait.push(
        `<li><b>${stars.length}</b> for 3 stars on ${names(stars.slice(0, 3).map((i) => STAGES[i].n))}${stars.length > 3 ? ` and ${stars.length - 3} more` : ''}</li>`,
      );
    if (towerOpen(save)) wait.push(`<li><b>${msShards(nf)}</b> for reaching tower floor ${nf}</li>`);
    card(
      `<h2>Shards</h2><p>You have ${SHARD}${save.shards}</p><ul><li><b>First clears</b> of stages: 1 in Chapter 1, 2 in Chapter 2, more for bosses.</li><li><b>3 stars</b> (finish with ${asPct(TUNING.threeStarHealthFraction)}% health or more): +1 the first time.</li><li><b>Treasure chests:</b> every win opens one. It often holds a shard, and you're guaranteed one after ${TUNING.chestDryRunCount} wins without.</li><li><b>Endless Tower:</b> every ${TUNING.towerMilestoneFloors}th floor, the first time you reach it, plus a chest every time.</li></ul>${wait.length ? `<p><b>Waiting for you:</b></p><ul>${wait.join('')}</ul>` : ''}<p class="note">Spend shards on the Heroes screen: recruiting heroes and evolving (${TUNING.evolveShards} shards).</p><button class="btn" id="ok">Got it</button>`,
    );
  }
  $('ok').onclick = hideOv;
}
let climbT = 0,
  climbGo = null;
function card(html) {
  $('card').innerHTML = html;
  $('ov').hidden = false;
  $('ov').scrollTop = 0;
  const b = $('card').querySelector('button');
  if (b) b.focus({ preventScroll: true });
}
function hideOv() {
  $('ov').hidden = true;
}
function closeAndResume() {
  hideOv();
  resumeTurnTimer();
}
const chestHTML = (ch) =>
  `<div class="chest">${CHEST_SVG}<div>${ch.sh ? `${SHARD}+${ch.sh} shard${ch.sh > 1 ? 's' : ''}` : `${COIN}+${ch.gold}`}<small>Treasure chest${ch.lucky ? ' · lucky streak' : ''}</small></div></div>`;
function battleOver(result) {
  if (!result.isWon) defeat(result);
  else if (result.mode === 'tower') towerWin(result);
  else victory(result);
}
function victory(result) {
  const pct = result.hp / result.maxHp,
    stars = starsFor(pct),
    i = result.stage,
    r = reward(save, i, stars, Math.random),
    s = STAGES[i],
    c = s.ch | 0;
  persist();
  let extra = '';
  if (r.first && s.boss)
    extra =
      c + 1 < CHAPTERS.length
        ? `<p><b style="color:#bfe8ff">Chapter ${c + 2} unlocked: ${CHAPTERS[c + 1].n}.</b>${c === 0 ? ' The Endless Tower is open too.' : ''}</p>`
        : '<p>Chapter cleared! Replay any stage for more gold and shards.</p>';
  else if (r.first && i + 1 < CHAPTERS[c].b) extra = `<p>Next stage unlocked: ${STAGES[i + 1].n}</p>`;
  card(`<h2>Victory</h2><div class="bigstars">${[0, 1, 2].map((k) => star(k < stars)).join('')}</div>
<div class="rw"><span>${COIN}+${r.gold}</span>${r.shards ? `<span>${SHARD}+${r.shards}</span>` : ''}</div>
${r.first ? '<p>First clear bonus</p>' : ''}${chestHTML(r.chest)}${extra}<p class="note">Moves ${result.turns} · Best combo ×${result.bestCombo} · Health left ${Math.round(pct * 100)}%</p>
<button class="btn" id="cont">Continue</button><button class="btn alt" id="again">Fight again</button>`);
  $('cont').onclick = () => {
    hideOv();
    if (r.first && s.boss && c + 1 < CHAPTERS.length) save.ch = c + 1;
    show('map');
  };
  $('again').onclick = () => {
    hideOv();
    startBattle(stageCfg(i));
  };
}
function towerWin(result) {
  const n = result.floor,
    t = save.tower,
    ms = n % TUNING.towerMilestoneFloors === 0;
  let gold = 0,
    shards = 0,
    rec = false;
  if (n > t.best) {
    t.best = n;
    rec = true;
  }
  let chest = null;
  if (ms) {
    gold = msGold(n);
    if (n > t.ms) {
      shards = msShards(n);
      t.ms = n;
    }
    chest = rollChest(save.chest, 3, msGold(n) * TUNING.towerChestGoldFraction, Math.random);
  }
  save.gold += gold + (chest ? chest.gold : 0);
  save.shards += shards + (chest ? chest.sh : 0);
  persist();
  const hpFrac = Math.min(1, result.hp / result.maxHp + TUNING.towerRestHealthFraction),
    ch = result.charges,
    nx = n + 1,
    nm = Math.ceil(nx / TUNING.towerMilestoneFloors) * TUNING.towerMilestoneFloors,
    carry = { board: result.board, pw: result.powerGems, fever: result.fever };
  const go = () => {
    clearTimeout(climbT);
    climbT = 0;
    climbGo = null;
    $('clr').hidden = true;
    hideOv();
    startBattle(towerCfg(nx, hpFrac, ch, carry));
  };
  if (t.auto) {
    const el = $('clr');
    el.innerHTML = `<h3>Floor ${n} cleared</h3>${rec ? '<p style="color:var(--gold);font-weight:800">New best floor!</p>' : ''}${ms ? `<div class="rw"><span>${COIN}+${gold}</span>${shards ? `<span>${SHARD}+${shards}</span>` : ''}</div>${chestHTML(chest)}` : ''}<p>Health ${Math.round((result.hp / result.maxHp) * 100)}% → ${Math.round(hpFrac * 100)}%</p><div class="cbar"><b style="animation-duration:${TUNING.towerAutoClimbSeconds}s"></b></div><button class="btn" id="cnow" type="button">Climb now ›</button><p class="note">Floor ${nx} starts in ${TUNING.towerAutoClimbSeconds} seconds. Tap Pause to stop.</p>`;
    $('combo').classList.remove('on');
    el.hidden = false;
    climbGo = go;
    $('cnow').onclick = go;
    climbT = setTimeout(go, TUNING.towerAutoClimbSeconds * 1000);
    return;
  }
  card(`<h2>Floor ${n} cleared</h2>${rec ? '<p><b style="color:var(--gold)">New best floor!</b></p>' : `<p>Best floor: ${t.best}</p>`}
${ms ? `<div class="rw"><span>${COIN}+${gold}</span>${shards ? `<span>${SHARD}+${shards}</span>` : ''}</div>${chestHTML(chest)}<p class="note">Milestone reward for floor ${n}.${shards ? '' : ' Shards are paid the first time you reach a milestone.'}</p>` : `<p class="note">Next reward at floor ${nm}: ${msGold(nm)} gold${nm > t.ms ? ` and ${msShards(nm)} shards` : ''}</p>`}
<p>Health ${Math.round((result.hp / result.maxHp) * 100)}%, back to ${Math.round(hpFrac * 100)}% after a short rest. Special charges carry over.</p>
<button class="btn" id="tnext">Climb to floor ${nx}</button><button class="btn alt" id="tleave">Leave the tower</button>`);
  $('tnext').onclick = go;
  $('tleave').onclick = () => {
    hideOv();
    show('tower');
  };
}
function defeat(result) {
  if (result.mode === 'tower') {
    const n = result.floor,
      t = save.tower,
      cp = towerCheckpoint(t.best);
    card(`<h2>Climb over</h2><p>Your team fell on floor ${n}.</p><p>Best floor: <b>${t.best}</b></p><p class="note">Level up and evolve your heroes, then climb again.${cp > 1 ? ` You can restart from the floor ${cp} checkpoint.` : ''}</p>
<button class="btn" id="again">Back to the tower</button><button class="btn alt" id="heroes">Go to heroes</button>`);
    $('again').onclick = () => {
      hideOv();
      show('tower');
    };
    $('heroes').onclick = () => {
      hideOv();
      show('heroes');
    };
    return;
  }
  const i = result.stage;
  card(`<h2>Defeated</h2><p>Your team fell on wave ${result.wavesCleared + 1} of ${result.waveCount}.</p><p>Level up your heroes with gold from earlier stages, or try a different team.</p>
<button class="btn" id="again">Try again</button><button class="btn alt" id="heroes">Go to heroes</button>`);
  $('again').onclick = () => {
    show('map');
    preCard({ mode: 'stage', stage: i });
  };
  $('heroes').onclick = () => {
    hideOv();
    show('heroes');
  };
}
function intro() {
  const ids = HEROES.map((_, i) => i).filter((i) => own(save, i));
  card(`<h2>Emberfall</h2><p>The Ashen Wyrm has woken. Climb the Ashen Vale with your heroes.</p>
<ul><li>Swipe a gem onto any neighbor, diagonals included, to make a line of 3 or more.</li><li>Each color powers the heroes of that color. Chains and combos hit harder.</li><li>Light gems also heal your team.</li><li>Tap an enemy to target it. Tap a glowing hero to use their special.</li><li>You have ${TUNING.turnSeconds} seconds per move.</li><li>Some enemies freeze gems: frozen gems can't move, but still shatter in a match. Rooted gems break free when you match next to them.</li><li>Big combos pay off: ×${TIER.surge} Surge charges every special, ×${TIER.bonus} gives a bonus move, ×${TIER.shock} sends a Shockwave.</li><li>Match ${TUNING.lineGemRunLength} for a line gem, ${TUNING.prismRunLength} for a prism. Combos also fill the Fever meter: ×${TUNING.feverDamageMultiplier} damage for ${TUNING.feverMoves} moves.</li><li>Pick ${TEAM_SIZE} heroes before each battle. Recruit more with shards.</li><li>Win gold and shards, then level up and evolve your heroes.</li></ul>
<div class="roster">${ids.map((i) => `<div>${heroPortrait(i, save.heroes[i].ev)}<span><b>${HEROES[i].n}</b>, ${NAME[HEROES[i].e]}. ${HEROES[i].sp}: ${spDesc(i, save.heroes[i].ev)}</span></div>`).join('')}</div>
${elemChart()}
<button class="btn" id="go">${save.seen ? 'Got it' : 'Start adventure'}</button>`);
  $('go').onclick = () => {
    hideOv();
    if (!save.seen) {
      save.seen = 1;
      persist();
    }
  };
}
function initScreens() {
  $('card').addEventListener('click', (e) => {
    const b = e.target.closest('.ph');
    if (b) {
      const i = +b.dataset.h,
        k = pickT.indexOf(i);
      if (k >= 0) pickT.splice(k, 1);
      else if (pickT.length < TEAM_SIZE) pickT.push(i);
      updPick();
      return;
    }
    if (e.target.closest('#psug') && pickCfg) {
      pickT = suggest(save, cfgFoes(pickCfg));
      updPick();
    }
  });
  mainEl.addEventListener('click', (e) => {
    const n = e.target.closest('.node');
    if (n) {
      const i = +n.dataset.i;
      if (unlocked(save, i)) preCard({ mode: 'stage', stage: i });
      return;
    }
    const ct = e.target.closest('[data-ch]');
    if (ct) {
      if (!ct.disabled) {
        save.ch = +ct.dataset.ch;
        renderMap(false);
      }
      return;
    }
    if (e.target.closest('[data-auto]')) {
      save.tower.auto = save.tower.auto ? 0 : 1;
      persist();
      renderTower();
      return;
    }
    const tf = e.target.closest('[data-f]');
    if (tf) {
      preCard({ mode: 'tower', floor: +tf.dataset.f });
      return;
    }
    if (e.target.closest('#help')) {
      intro();
      return;
    }
    if (e.target.closest('#upall')) {
      const p = planAll(save);
      if (!p.n) return;
      save.gold -= p.spent;
      p.lv.forEach((l, i) => (save.heroes[i].lv = l));
      persist();
      show('heroes');
      card(
        `<h2>Team upgraded</h2><div class="roster">${HEROES.map((h, i) => (p.gains[i] ? `<div>${heroPortrait(i, save.heroes[i].ev)}<span><b>${h.n}</b> +${p.gains[i]} level${p.gains[i] > 1 ? 's' : ''} · now level ${save.heroes[i].lv}</span></div>` : '')).join('')}</div><p>Spent ${p.spent} gold. ${save.gold} gold left.</p><button class="btn" id="ok">Nice</button>`,
      );
      $('ok').onclick = hideOv;
      return;
    }
    const rc = e.target.closest('[data-rec]');
    if (rc && !rc.disabled) {
      const i = +rc.dataset.rec,
        h = HEROES[i];
      if (!own(save, i) && save.shards >= h.cost) {
        save.shards -= h.cost;
        save.heroes[i].own = 1;
        persist();
        show('heroes');
        card(
          `<h2>${h.n} joins you</h2><div class="preview"><div style="width:130px;height:130px">${heroPortrait(i, 0)}</div></div><p>${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span></p><p>${h.sp}: ${spDesc(i, 0)}.</p><p class="note">Pick ${h.n} in your team before your next battle.</p><button class="btn" id="ok">Great</button>`,
        );
        $('ok').onclick = hideOv;
      }
      return;
    }
    const mx = e.target.closest('[data-max]');
    if (mx && !mx.disabled) {
      const i = +mx.dataset.max,
        pm = planOne(save, i);
      if (own(save, i) && pm.n) {
        save.gold -= pm.c;
        save.heroes[i].lv = pm.lv;
        persist();
        show('heroes');
      }
      return;
    }
    const up = e.target.closest('[data-up]');
    if (up && !up.disabled) {
      const i = +up.dataset.up,
        sv = save.heroes[i],
        c = upCost(sv.lv);
      if (save.gold >= c && sv.lv < maxLv(save, i)) {
        save.gold -= c;
        sv.lv++;
        persist();
        show('heroes');
      }
      return;
    }
    const ev = e.target.closest('[data-evo]');
    if (ev && !ev.disabled) {
      const i = +ev.dataset.evo,
        sv = save.heroes[i];
      if (sv.lv >= TUNING.levelCap && !sv.ev && save.gold >= TUNING.evolveGold && save.shards >= TUNING.evolveShards) {
        save.gold -= TUNING.evolveGold;
        save.shards -= TUNING.evolveShards;
        sv.ev = 1;
        persist();
        show('heroes');
        card(
          `<h2>${HEROES[i].n}</h2><div class="preview"><div style="width:130px;height:130px">${heroPortrait(i, 1)}</div></div><p>Ultimate form unlocked. ${HEROES[i].sp} now: ${spDesc(i, 1)}.</p><button class="btn" id="ok">Great</button>`,
        );
        $('ok').onclick = hideOv;
      }
    }
  });
  $('nav').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) show(b.dataset.s);
  });
  $('goldv').addEventListener('click', () => curHint('gold'));
  $('shardv').addEventListener('click', () => curHint('shards'));
  $('elh').addEventListener('click', () => {
    if (!S) return;
    pauseTurnTimer();
    card(`<h2>Elements</h2>${elemChart()}<button class="btn" id="ok">Back to battle</button>`);
    $('ok').onclick = closeAndResume;
  });
  $('retreat').addEventListener('click', () => {
    if (!S) return;
    const tw = S.mode === 'tower';
    if (tw && climbGo) {
      clearTimeout(climbT);
      climbT = 0;
      const go = climbGo,
        nx = S.floor + 1;
      card(
        `<h2>Paused</h2><p>Floor ${S.floor} cleared.</p><button class="btn" id="stay">Climb to floor ${nx}</button><button class="btn alt" id="leave">Leave the tower</button><p class="note">Your best floor and milestone rewards are kept.</p>`,
      );
      $('stay').onclick = go;
      $('leave').onclick = () => {
        climbGo = null;
        $('clr').hidden = true;
        hideOv();
        show('tower');
      };
      return;
    }
    if (S.phase !== 'player') return;
    pauseTurnTimer();
    if (tw) {
      card(
        `<h2>Paused</h2><p>Floor ${S.floor} · Health ${Math.round((S.hp / S.maxHp) * 100)}%</p><button class="btn" id="stay">Resume</button><button class="btn alt" id="leave">Leave the tower</button><p class="note">Your best floor and milestone rewards are kept.</p>`,
      );
      $('stay').onclick = closeAndResume;
      $('leave').onclick = () => {
        abandonBattle();
        hideOv();
        show('tower');
      };
      return;
    }
    card(
      `<h2>Retreat?</h2><p>You'll leave this battle and earn no rewards.</p><button class="btn" id="stay">Keep fighting</button><button class="btn alt" id="leave">Retreat</button>`,
    );
    $('stay').onclick = closeAndResume;
    $('leave').onclick = () => {
      abandonBattle();
      hideOv();
      show('map');
    };
  });
}
export { battleOver, initScreens, intro, preCard, show, startTower };
