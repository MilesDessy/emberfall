import { COL, COLS, FOES, HEROES, MOVE, NAME, ROWS, TUNING } from '../data.js';
import { $ } from '../util.js';
import { adv, beatBy } from '../rules.js';
import { save } from '../save.js';
import { foeURL, gemImg, gemURL, heroPortrait, stageLook } from '../art.js';
import { S, setSpMsg, special, timeUp, trySwap } from '../battle.js';
import { screen } from './screens.js';
const boardEl = $('board'),
  wrapEl = $('wrap'),
  foesEl = $('foes'),
  teamEl = $('team'),
  infoEl = $('info');
let gemEl = [],
  cell = 50,
  sel = -1,
  st = null,
  tStart = 0,
  wasReady = [0, 0, 0, 0, 0];
const pos = (i) => `translate(${(i % COLS) * cell}px,${((i / COLS) | 0) * cell}px)`;
function placeRC(d, r, c) {
  d.style.transform = `translate(${c * cell}px,${r * cell}px)`;
}
function place(d, i) {
  if (d) placeRC(d, (i / COLS) | 0, i % COLS);
}
function mkGem(t, r, c) {
  const d = document.createElement('div');
  d.className = 'gem';
  d.innerHTML = gemImg(t);
  placeRC(d, r, c);
  boardEl.appendChild(d);
  return d;
}
function size() {
  if (screen !== 'battle') return;
  const w = Math.min(wrapEl.clientWidth - 10, 464);
  cell = Math.max(30, Math.floor(w / COLS));
  const stg = $('stage'),
    setB = () => {
      boardEl.style.width = cell * COLS + 'px';
      boardEl.style.height = cell * ROWS + 'px';
    };
  setB();
  let free = stg.clientHeight;
  if (free < 200 && cell > 48) {
    cell = Math.max(48, cell - Math.ceil((200 - free) / ROWS));
    setB();
    free = stg.clientHeight;
  }
  if (free < 140 && cell > 30) {
    cell = Math.max(30, cell - Math.ceil((140 - free) / ROWS));
    setB();
    free = stg.clientHeight;
  }
  const room = free - 78;
  stg.style.setProperty('--bs', Math.round(Math.max(90, Math.min(196, room / 0.82))) + 'px');
  stg.style.setProperty('--fs', Math.round(Math.max(52, Math.min(92, room - 6))) + 'px');
  document.documentElement.style.setProperty('--cell', cell + 'px');
  boardEl.classList.add('nt');
  gemEl.forEach(place);
  boardEl.offsetHeight;
  boardEl.classList.remove('nt');
}
function buildGems() {
  boardEl.innerHTML = '';
  boardEl.classList.add('nt');
  gemEl = S.board.map((t, i) => {
    const d = mkGem(t, (i / COLS) | 0, i % COLS);
    if (S.ice[i]) d.classList.add('ice');
    if (S.vine[i]) d.classList.add('vine');
    if (S.pw[i]) d.classList.add('pw' + S.pw[i]);
    return d;
  });
  boardEl.offsetHeight;
  boardEl.classList.remove('nt');
}
function buildFoes() {
  foesEl.innerHTML = S.foes
    .map((f, i) => {
      const F = FOES[f.k];
      return `<button aria-label="${F.n}, ${NAME[F.e]}, weak to ${NAME[beatBy(F.e)]}" class="foe${F.boss ? ' boss' : ''}${f.hp <= 0 ? ' dead' : ''}" data-i="${i}"><span class="cd"></span><span class="spr"><img src="${foeURL(f.k)}" alt=""><span class="wk"><img src="${gemURL(beatBy(F.e))}" alt=""></span></span><span class="nm"><i style="background:${COL[F.e]};color:${COL[F.e]}"></i><span class="nt">${F.n}</span><span class="rage"></span></span><span class="bar"><b></b></span></button>`;
    })
    .join('');
  $('wave').textContent = S.mode === 'tower' ? `Floor ${S.floor}` : `Wave ${S.wave + 1} of ${S.waves.length}`;
  $('sname').textContent = S.name;
  updFoes();
}
function updFoes() {
  [...foesEl.children].forEach((el, i) => {
    const f = S.foes[i],
      F = FOES[f.k];
    const bb = el.querySelector('.bar b'),
      tf = `scaleX(${(f.hp / f.max).toFixed(4)})`;
    if (bb.style.transform !== tf) bb.style.transform = tf;
    const mv = F.pat ? F.pat[f.pi % F.pat.length] : '',
      lbl = mv ? MOVE[mv] : 'Attacks';
    const cd = el.querySelector('.cd');
    cd.textContent = f.cd <= 1 ? `${lbl} next turn` : `${lbl} in ${f.cd}`;
    cd.classList.toggle('now', f.cd <= 1);
    el.querySelector('.rage').textContent =
      f.hp > 0 && f.gd > 0
        ? 'GUARD'
        : F.boss && f.hp > 0 && f.hp < f.max * TUNING.enragedBelowHealthFraction
          ? 'ENRAGED'
          : '';
    el.classList.toggle('tgt', i === S.tgt && f.hp > 0);
    el.classList.toggle('dead', f.hp <= 0);
  });
}
function renderTeam() {
  if (!teamEl.children.length) {
    teamEl.innerHTML = S.team
      .map((h, s) => {
        const H = HEROES[h];
        return `<button class="hero panel" data-i="${s}" aria-label="${H.n}, ${H.sp}"><span class="rdy" aria-hidden="true">READY</span>${heroPortrait(h, S.ev[s])}<span class="ch"><b style="background:linear-gradient(90deg,${COL[H.e]},#fff);color:${COL[H.e]}"></b></span></button>`;
      })
      .join('');
  }
  let fresh = -1;
  [...teamEl.children].forEach((el, s) => {
    if (!el.classList.contains('hero')) return;
    const H = HEROES[S.team[s]],
      r = S.ch[s] >= 100;
    el.querySelector('.ch b').style.width = S.ch[s] + '%';
    el.classList.toggle('ready', r);
    el.setAttribute('aria-label', `${H.n}, ${H.sp}${r ? ', ready, tap to use' : ''}`);
    if (r && !wasReady[s]) fresh = s;
    wasReady[s] = r ? 1 : 0;
  });
  if (fresh >= 0) skillReady(fresh);
}
function infoLine(...parts) {
  const sp = document.createElement('span');
  sp.append(...parts);
  infoEl.append(sp);
}
function readyMsg(s) {
  const H = HEROES[S.team[s]];
  infoEl.innerHTML = '';
  const b = document.createElement('b');
  b.textContent = `${H.sp} is ready!`;
  infoLine(b, ` Tap ${H.n} to use it.`);
  infoEl.classList.add('hot');
}
function skillReady(s) {
  const H = HEROES[S.team[s]];
  readyMsg(s);
  try {
    navigator.vibrate && navigator.vibrate([25, 40, 25]);
  } catch (_) {}
  if (!save.tipSkill) {
    const old = $('coach');
    if (old) old.remove();
    const c = document.createElement('div');
    c.id = 'coach';
    c.textContent = `Tap ${H.n} to unleash ${H.sp}`;
    c.style.left = '50%';
    teamEl.appendChild(c);
    const hr = teamEl.children[s].getBoundingClientRect(),
      br = c.getBoundingClientRect();
    c.style.setProperty('--ax', hr.left + hr.width / 2 - br.left + 'px');
  }
}
function updHp() {
  $('hpbar').firstElementChild.style.transform = `scaleX(${(S.hp / S.maxHp).toFixed(4)})`;
  $('hptxt').textContent = `${S.hp} / ${S.maxHp}`;
}
let lastBuffs = '';
function updBuffs() {
  const b = S.buf,
    p = [],
    fv = S.fever;
  p.push(
    fv.t > 0
      ? `<span class="fv on"><em>FEVER ${fv.t}</em></span>`
      : `<span class="fv"><b style="transform:scaleX(${fv.m / 100})"></b><em>FEVER</em></span>`,
  );
  $('wrap').classList.toggle('fever', fv.t > 0);
  if (b.aegis > 0) p.push(`<span class="ag">AEGIS ${b.aegis}</span>`);
  if (S.poison.t > 0) p.push(`<span class="ps">POISON ${S.poison.t}</span>`);
  if (b.rally > 0) p.push(`<span class="rl">WARCRY ${b.rally}</span>`);
  const h = p.join('');
  if (h !== lastBuffs) {
    lastBuffs = h;
    $('buffs').innerHTML = h;
  }
}
function float(parent, text, color, sub) {
  const d = document.createElement('div');
  d.className = 'fl';
  d.style.color = color;
  d.textContent = text;
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    d.appendChild(s);
  }
  parent.appendChild(d);
  setTimeout(() => d.remove(), 950);
}
function banner(text, color) {
  const b = $('banner');
  b.textContent = text;
  b.style.color = color;
  b.classList.remove('go');
  b.offsetWidth;
  b.classList.add('go');
}
function setPw(el, t) {
  if (!el) return;
  el.classList.remove('pw1', 'pw2', 'pw3');
  if (t) el.classList.add('pw' + t);
}
function beam(i, t) {
  const r = (i / COLS) | 0,
    c = i % COLS,
    b = document.createElement('div');
  if (t === 1) {
    b.className = 'beam';
    b.style.width = cell * COLS + 'px';
    b.style.height = cell + 'px';
    b.style.setProperty('--t', `translate(0px,${r * cell}px)`);
  } else {
    b.className = 'beam v';
    b.style.width = cell + 'px';
    b.style.height = cell * ROWS + 'px';
    b.style.setProperty('--t', `translate(${c * cell}px,0px)`);
  }
  boardEl.appendChild(b);
  setTimeout(() => b.remove(), 420);
}
const timerEl = $('timer'),
  timerB = timerEl.firstElementChild;
let tInt = 0;
function startTimer() {
  tStart = performance.now();
  clearInterval(tInt);
  tick();
  tInt = setInterval(tick, 100);
}
function stopTimer() {
  clearInterval(tInt);
  tInt = 0;
}
function tick() {
  const turnMs = TUNING.turnSeconds * 1000,
    left = turnMs - (performance.now() - tStart),
    isLow = left < TUNING.turnWarningSeconds * 1000;
  timerB.style.transform = `scaleX(${Math.max(0, left / turnMs).toFixed(4)})`;
  if (timerEl.classList.contains('low') !== isLow) timerEl.classList.toggle('low', isLow);
  if (left <= 0 && S.phase === 'player') {
    stopTimer();
    timeUp();
  }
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
function cellAt(e) {
  const r = boardEl.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left - 5) / cell),
    w = Math.floor((e.clientY - r.top - 5) / cell);
  return c < 0 || c >= COLS || w < 0 || w >= ROWS ? -1 : w * COLS + c;
}
const adj = (a, b) =>
  a !== b && Math.abs(((a / COLS) | 0) - ((b / COLS) | 0)) <= 1 && Math.abs((a % COLS) - (b % COLS)) <= 1;
let redraw = false;
function redrawIfDue() {
  if (redraw) {
    redraw = false;
    clearSel();
    buildGems();
  }
}
function repaint() {
  if (!S || screen !== 'battle') return;
  if (S.phase === 'player' || S.phase === 'idle' || S.phase === 'over') {
    clearSel();
    buildGems();
    [...foesEl.querySelectorAll('img'), ...teamEl.querySelectorAll('img')].forEach((i) => {
      const u = i.src;
      i.src = '';
      i.src = u;
    });
    redraw = false;
  } else redraw = true;
}
function ambience() {
  const st = $('stage');
  st.classList.remove('amb');
  st.offsetWidth;
  st.classList.add('amb');
  clearTimeout(ambience.t);
  ambience.t = setTimeout(() => st.classList.remove('amb'), 15000);
}
function buildAll() {
  $('clr').hidden = true;
  ambience();
  $('retreat').textContent = S.mode === 'tower' ? 'Pause' : 'Retreat';
  teamEl.innerHTML = '';
  wasReady = [0, 0, 0, 0, 0];
  infoEl.classList.remove('hot');
  stageLook(S.bg);
  size();
  buildGems();
  buildFoes();
  renderTeam();
  updHp();
  updBuffs();
  size();
}
function initBattleView() {
  $('embers').innerHTML = Array.from(
    { length: 12 },
    (_, k) =>
      `<span class="ember" style="left:${(k * 8.3 + 3) % 100}%;animation-delay:${(k * 0.53) % 6}s;animation-duration:${5 + (k % 4)}s"></span>`,
  ).join('');
  boardEl.addEventListener('pointerdown', (e) => {
    if (!S || S.phase !== 'player') return;
    const i = cellAt(e);
    if (i < 0) return;
    st = { i, x: e.clientX, y: e.clientY };
    try {
      boardEl.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  boardEl.addEventListener('pointermove', (e) => {
    if (!st) return;
    const dx = e.clientX - st.x,
      dy = e.clientY - st.y,
      ax = Math.abs(dx),
      ay = Math.abs(dy);
    if (Math.hypot(dx, dy) < cell * 0.4) return;
    const a = st.i,
      r = (a / COLS) | 0,
      c = a % COLS;
    let sc = 0,
      sr = 0;
    if (ax > ay * 2) sc = Math.sign(dx);
    else if (ay > ax * 2) sr = Math.sign(dy);
    else {
      sc = Math.sign(dx);
      sr = Math.sign(dy);
    }
    const nr = r + sr,
      nc = c + sc,
      j = nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS ? nr * COLS + nc : -1;
    st = null;
    if (j >= 0) trySwap(a, j);
  });
  boardEl.addEventListener('pointerup', () => {
    if (!st) return;
    const i = st.i;
    st = null;
    if (sel >= 0 && adj(sel, i)) {
      const a = sel;
      clearSel();
      trySwap(a, i);
    } else if (sel === i) clearSel();
    else setSel(i);
  });
  boardEl.addEventListener('pointercancel', () => {
    st = null;
  });
  foesEl.addEventListener('click', (e) => {
    const b = e.target.closest('.foe');
    if (!b || !S) return;
    const i = +b.dataset.i;
    if (S.foes[i].hp <= 0) return;
    S.tgt = i;
    updFoes();
    const F = FOES[S.foes[i].k],
      w = beatBy(F.e),
      r = [0, 1, 2, 3, 4].filter((a) => adv(a, F.e) < 1);
    infoEl.classList.remove('hot');
    infoEl.innerHTML = '';
    const x = document.createElement('b');
    x.textContent = `${F.n} (${NAME[F.e]}):`;
    infoLine(
      x,
      ` ${NAME[w]} gems hit ×${TUNING.strongHitMultiplier}${r.length ? `, ${NAME[r[0]]} only ×${TUNING.weakHitMultiplier}` : ''}.`,
    );
    setSpMsg(1);
  });
  teamEl.addEventListener('click', (e) => {
    const b = e.target.closest('.hero');
    if (!b || !S) return;
    const s = +b.dataset.i,
      H = HEROES[S.team[s]];
    if (S.ch[s] >= 100 && S.phase === 'player') {
      special(s);
      return;
    }
    infoEl.innerHTML = '';
    const x = document.createElement('b');
    x.textContent = `${H.n}, ${H.t}`;
    infoLine(x, ` · ${NAME[H.e]} · ${H.sp}: ${H.d(H.px[S.ev[s] ? 1 : 0])} (${S.ch[s]}%)`);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) requestAnimationFrame(repaint);
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) requestAnimationFrame(repaint);
  });
  document.addEventListener('visibilitychange', () => {
    if (!S || S.phase !== 'player' || screen !== 'battle' || !$('ov').hidden) return;
    if (document.hidden) stopTimer();
    else startTimer();
  });
  addEventListener('resize', () => size());
}
export {
  ambience,
  banner,
  beam,
  boardEl,
  buildAll,
  buildFoes,
  buildGems,
  clearSel,
  float,
  foesEl,
  gemEl,
  infoEl,
  initBattleView,
  mkGem,
  place,
  pos,
  readyMsg,
  redrawIfDue,
  renderTeam,
  setPw,
  startTimer,
  stopTimer,
  teamEl,
  updBuffs,
  updFoes,
  updHp,
};
