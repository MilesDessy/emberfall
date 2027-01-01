import { COL, COLS, FOES, HEROES, MOVE, ROWS, TEAM_SIZE, TIER, TUNING, asPct } from './data.js';
import { $, SPEED, rnd, sleep } from './util.js';
import { adv, findMatches, hasMove, heroAtk, heroHp, newBoard } from './rules.js';
import { persist, save } from './save.js';
import { gemImg } from './art.js';
import {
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
} from './ui/battle-view.js';
let S = null;
/* ---------- battle ---------- */
function makeWave() {
  S.foes = S.waves[S.wave].map((k) => {
    const F = FOES[k],
      hp = Math.round(F.hp * S.m * TUNING.foeHealthMultiplier);
    return { k, hp, max: hp, cd: F.cd, atk: Math.round(F.atk * S.m * TUNING.foeAttackMultiplier), pi: 0 };
  });
  S.tgt = 0;
}
let spMsg = 0;
function setSpMsg(v) {
  spMsg = v;
}
const rallyM = () => (S.buf.rally > 0 ? S.buf.rm : 1);
const feverM = () => (S.fever.t > 0 ? TUNING.feverDamageMultiplier : 1);
async function comboRewards(combo, move) {
  const cb = $('combo'),
    got = [];
  if (combo >= TIER.surge) {
    for (let s = 0; s < TEAM_SIZE; s++) S.ch[s] = Math.min(100, S.ch[s] + TUNING.surgeChargePct);
    got.push('Surge');
    renderTeam();
  }
  if (combo >= TIER.shock && S.foes.some((f) => f.hp > 0)) {
    got.push('Shockwave');
    banner('Shockwave!', '#ffe9b0');
    const d = Math.round(
      S.atk.reduce((a, b) => a + b, 0) *
        TUNING.shockwaveDamageFraction *
        (1 + TUNING.shockwaveExtraComboFraction * (combo - TIER.shock)) *
        rallyM() *
        feverM(),
    );
    S.foes.forEach((f, i) => {
      if (f.hp > 0) float(foesEl.children[i], wound(f, d), '#fff', 'SHOCKWAVE');
    });
    updFoes();
    await sleep(450);
  }
  if (move && combo >= TIER.bonus) {
    S.bonus = 1;
    got.push('Bonus move');
  }
  if (got.length) {
    cb.textContent = `×${combo} · ${got.join(' · ')}`;
    cb.classList.add('on');
    setTimeout(() => cb.classList.remove('on'), 1100);
  }
  if (move && S.fever.t <= 0 && combo > 1) {
    S.fever.m = Math.min(100, S.fever.m + (combo - 1) * TUNING.feverPctPerCombo);
    if (S.fever.m >= 100) {
      S.fever.m = 0;
      S.fever.t = TUNING.feverMoves;
      S.fever.fresh = 1;
      banner('FEVER!', '#ffb347');
      $('wrap').classList.add('fever');
    }
  }
  updBuffs();
}
function target() {
  if (S.foes[S.tgt] && S.foes[S.tgt].hp > 0) return S.tgt;
  const i = S.foes.findIndex((f) => f.hp > 0);
  S.tgt = i;
  return i;
}
function wound(f, dmg) {
  if (f.gd > 0) dmg = Math.round(dmg * TUNING.guardDamageMultiplier);
  f.hp = Math.max(0, f.hp - dmg);
  return dmg;
}
function hit(i, dmg, e) {
  const f = S.foes[i];
  if (!f || f.hp <= 0) return;
  dmg = wound(f, dmg);
  const a = adv(e, FOES[f.k].e);
  float(foesEl.children[i], dmg, COL[e], a > 1 ? 'STRONG' : a < 1 ? 'WEAK' : '');
  updFoes();
}
function heal(n) {
  S.hp = Math.min(S.maxHp, S.hp + n);
  float(document.querySelector('.hpwrap'), '+' + n, '#7dffaa');
  updHp();
}
function hurt(a) {
  const sh = S.buf.aegis > 0;
  if (sh) a = Math.round(a * (1 - S.buf.ap));
  S.hp = Math.max(0, S.hp - a);
  updHp();
  float(document.querySelector('.hpwrap'), '-' + a, '#ff6a7a', sh ? 'AEGIS' : '');
  const app = $('app'),
    hu = $('hurt');
  app.classList.remove('shake');
  app.offsetWidth;
  app.classList.add('shake');
  hu.classList.add('on');
  setTimeout(() => hu.classList.remove('on'), 60);
}
function freeze(n, who) {
  const pool = [];
  for (let i = 0; i < S.board.length; i++) if (!S.ice[i]) pool.push(i);
  for (let k = pool.length - 1; k > 0; k--) {
    const j = rnd(k + 1);
    [pool[k], pool[j]] = [pool[j], pool[k]];
  }
  const got = pool.slice(0, n);
  got.forEach((i) => {
    S.ice[i] = TUNING.freezeTurns;
    if (gemEl[i]) gemEl[i].classList.add('ice');
  });
  infoEl.classList.remove('hot');
  infoEl.textContent = `${who} froze ${got.length} gems for ${TUNING.freezeTurns} turns!`;
  S.frzMsg = 1;
}
function tangle(n, who) {
  const pool = [];
  for (let i = 0; i < S.board.length; i++) if (!S.ice[i] && !S.vine[i]) pool.push(i);
  for (let k = pool.length - 1; k > 0; k--) {
    const j = rnd(k + 1);
    [pool[k], pool[j]] = [pool[j], pool[k]];
  }
  const got = pool.slice(0, n);
  got.forEach((i) => {
    S.vine[i] = 1;
    if (gemEl[i]) gemEl[i].classList.add('vine');
  });
  infoEl.classList.remove('hot');
  infoEl.textContent = `${who} rooted ${got.length} gems! Match next to them to break free.`;
  S.frzMsg = 1;
}
function poison(d, who) {
  S.poison = { d: Math.max(S.poison.d && S.poison.t > 0 ? S.poison.d : 0, d), t: TUNING.poisonTurns };
  updBuffs();
  infoEl.classList.remove('hot');
  infoEl.textContent = `${who} poisoned your team for ${TUNING.poisonTurns} turns. Thorn's Regrowth cures it.`;
  S.frzMsg = 1;
}
function thaw() {
  for (let i = 0; i < S.ice.length; i++)
    if (S.ice[i] > 0) {
      S.ice[i]--;
      if (!S.ice[i] && gemEl[i]) gemEl[i].classList.remove('ice');
    }
}
async function resolve(init, hint) {
  const counts = [0, 0, 0, 0, 0];
  let combo = 0,
    pows = 0;
  const cb = $('combo');
  const TC = [...new Set(S.team.map((h) => HEROES[h].e))];
  for (let first = 1; ; first = 0) {
    let cells,
      runs = [];
    if (first && init && init.size) cells = new Set(init);
    else {
      const m = findMatches(S.board);
      if (!m.cells.size) break;
      combo += m.groups.length;
      cells = m.cells;
      runs = m.runs;
    }
    const make = new Map();
    for (const r of runs) {
      if (r.c.length < TUNING.lineGemRunLength) continue;
      const free = r.c.filter((i) => !S.pw[i] && !make.has(i));
      if (!free.length) continue;
      const at = (first && hint ? free.find((i) => hint.includes(i)) : undefined) ?? free[free.length >> 1];
      make.set(at, r.c.length >= TUNING.prismRunLength ? 3 : r.d === 'h' ? 1 : 2);
    }
    const fired = new Set(),
      half = new Set(),
      q = [...cells].filter((i) => S.pw[i]);
    while (q.length) {
      const i = q.pop();
      if (fired.has(i)) continue;
      fired.add(i);
      pows++;
      const t = S.pw[i],
        add = [];
      if (t === 1) {
        const r = (i / COLS) | 0;
        for (let c = 0; c < COLS; c++) add.push(r * COLS + c);
        beam(i, 1);
      } else if (t === 2) {
        const c = i % COLS;
        for (let r = 0; r < ROWS; r++) add.push(r * COLS + c);
        beam(i, 2);
      } else
        S.board.forEach((x, k) => {
          if (x === S.board[i]) add.push(k);
        });
      for (const k of add)
        if (!cells.has(k)) {
          cells.add(k);
          half.add(k);
          if (S.pw[k]) q.push(k);
        }
      for (const k of add) if (gemEl[k]) gemEl[k].classList.add('flash');
    }
    for (const i of make.keys()) cells.delete(i);
    if (combo > 1) {
      cb.textContent = `Combo ×${combo}`;
      cb.classList.add('on');
    }
    for (const [i, t] of make) {
      counts[S.board[i]]++;
      S.pw[i] = t;
      S.ice[i] = 0;
      const g = gemEl[i];
      g.classList.remove('ice');
      setPw(g, t);
      g.classList.remove('flash');
      g.offsetWidth;
      g.classList.add('flash');
    }
    if (make.size && !S.pwTip) {
      S.pwTip = 1;
      infoEl.classList.remove('hot');
      infoEl.textContent = [...make.values()].includes(3)
        ? 'Prism made! Match it to clear every gem of its color.'
        : 'Line gem made! Match it to clear its whole line.';
      spMsg = 1;
    }
    for (const i of cells) {
      counts[S.board[i]] += half.has(i) ? 0.5 : 1;
      gemEl[i].classList.add('pop');
      const b = document.createElement('div');
      b.className = 'burst';
      b.style.setProperty('--p', pos(i));
      b.style.color = COL[S.board[i]];
      boardEl.appendChild(b);
      setTimeout(() => b.remove(), 450);
    }
    await sleep(230);
    const snap = [];
    for (const i of cells) {
      const r = (i / COLS) | 0,
        c = i % COLS;
      for (const j of [
        c > 0 ? i - 1 : -1,
        c < COLS - 1 ? i + 1 : -1,
        r > 0 ? i - COLS : -1,
        r < ROWS - 1 ? i + COLS : -1,
      ])
        if (j >= 0 && S.vine[j] && !cells.has(j) && !snap.includes(j)) snap.push(j);
    }
    for (const j of snap) {
      S.vine[j] = 0;
      if (gemEl[j]) {
        gemEl[j].classList.remove('vine');
        const bb = document.createElement('div');
        bb.className = 'burst';
        bb.style.setProperty('--p', pos(j));
        bb.style.color = '#8ad13a';
        boardEl.appendChild(bb);
        setTimeout(() => bb.remove(), 450);
      }
    }
    for (const i of cells) {
      gemEl[i].remove();
      gemEl[i] = null;
      S.board[i] = -1;
      S.ice[i] = 0;
      S.pw[i] = 0;
      S.vine[i] = 0;
    }
    const spawn = [];
    for (let c = 0; c < COLS; c++) {
      let w = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        const i = r * COLS + c;
        if (S.board[i] >= 0) {
          if (w !== r) {
            const j = w * COLS + c;
            S.board[j] = S.board[i];
            gemEl[j] = gemEl[i];
            S.ice[j] = S.ice[i];
            S.pw[j] = S.pw[i];
            S.vine[j] = S.vine[i];
            S.board[i] = -1;
            gemEl[i] = null;
            S.ice[i] = 0;
            S.pw[i] = 0;
            S.vine[i] = 0;
            place(gemEl[j], j);
          }
          w--;
        }
      }
      let k = 0;
      for (let r = w; r >= 0; r--) {
        const i = r * COLS + c,
          t = S.fever.t > 0 && Math.random() < TUNING.feverTeamGemChance ? TC[rnd(TC.length)] : rnd(5);
        S.board[i] = t;
        S.ice[i] = 0;
        S.pw[i] = 0;
        S.vine[i] = 0;
        gemEl[i] = mkGem(t, -1 - k, c);
        spawn.push(i);
        k++;
      }
    }
    boardEl.offsetHeight;
    spawn.forEach((i) => place(gemEl[i], i));
    await sleep(270);
  }
  setTimeout(() => cb.classList.remove('on'), 500);
  return { counts, combo };
}
async function attack(counts, combo) {
  const mult =
    Math.min(TUNING.comboDamageMaxMultiplier, 1 + TUNING.comboDamageStepFraction * (Math.max(1, combo) - 1)) *
    rallyM() *
    feverM();
  if (counts[3]) heal(Math.round(S.maxHp * TUNING.lightGemHealFraction * counts[3]));
  for (let s = 0; s < TEAM_SIZE; s++) {
    const H = HEROES[S.team[s]],
      n = counts[H.e];
    if (!n) continue;
    S.ch[s] = Math.min(100, Math.round(S.ch[s] + n * TUNING.chargePerGemPct));
    const t = target();
    if (t < 0) continue;
    const el = teamEl.children[s];
    el.classList.add('atk');
    hit(t, Math.round(S.atk[s] * n * TUNING.gemDamageFraction * mult * adv(H.e, FOES[S.foes[t].k].e)), H.e);
    await sleep(240);
    el.classList.remove('atk');
  }
  renderTeam();
}
async function enemyTurn() {
  S.foes.forEach((f) => {
    if (f.gd > 0) f.gd--;
  });
  for (let i = 0; i < S.foes.length; i++) {
    const f = S.foes[i];
    if (f.hp <= 0) continue;
    const F = FOES[f.k];
    f.cd--;
    if (f.cd > 0) continue;
    const enr = F.boss && f.hp < f.max * TUNING.enragedBelowHealthFraction,
      mv = F.pat ? F.pat[f.pi % F.pat.length] : '';
    let a = f.atk;
    if (enr) a = Math.round(a * TUNING.enragedDamageMultiplier);
    if (F.pat) f.pi++;
    f.cd = F.cd;
    updFoes();
    const el = foesEl.children[i];
    el.classList.add('atk');
    await sleep(220);
    el.classList.remove('atk');
    if (mv === 'freeze') {
      banner(MOVE[mv], '#bfe8ff');
      hurt(Math.round(a * 0.4));
      freeze(enr ? 7 : 5, F.n);
    } else if (mv === 'roots') {
      banner(MOVE[mv], '#8ad13a');
      hurt(Math.round(a * 0.4));
      tangle(enr ? 8 : 6, F.n);
    } else if (mv === 'spores') {
      banner(MOVE[mv], '#c8ff6a');
      hurt(Math.round(a * 0.5));
      poison(Math.round(a * (enr ? 0.4 : 0.3)), F.n);
    } else if (mv === 'drain') {
      banner(MOVE[mv], '#c890ff');
      hurt(a);
      const h = Math.min(f.max - f.hp, Math.round(a * 0.6));
      if (h > 0) {
        f.hp += h;
        float(el, '+' + h, '#7dffaa', 'DRAIN');
        updFoes();
      }
    } else if (mv === 'guard') {
      banner(MOVE[mv], '#bfe8ff');
      f.gd = 2;
      infoEl.classList.remove('hot');
      infoEl.textContent = `${F.n} raised an Ice Guard: it takes half damage for 2 turns.`;
      S.frzMsg = 1;
      updFoes();
    } else if (mv === 'venom') {
      banner(MOVE[mv], '#c8ff6a');
      hurt(Math.round(a * 1.3));
      poison(Math.round(a * 0.4), F.n);
    } else {
      if (mv === 'nova') {
        banner(MOVE[mv], '#9fdcff');
        a = Math.round(a * (enr ? 1.9 : 1.6));
      }
      if (mv === 'quake' || mv === 'erupt' || mv === 'cleave') {
        banner(MOVE[mv], mv === 'erupt' ? '#ff8a4a' : mv === 'cleave' ? '#bfe8ff' : '#d8b070');
        a = Math.round(a * (enr ? 1.9 : 1.6));
      }
      if (mv === 'smash' || mv === 'hex') banner(MOVE[mv], COL[F.e]);
      hurt(a);
      if (F.frz) freeze(F.frz, F.n);
      if (F.tangle) tangle(F.tangle, F.n);
      if (F.poison) poison(Math.round(a * F.poison), F.n);
    }
    if (F.mend) {
      S.foes.forEach((o, j) => {
        if (j !== i && o.hp > 0 && o.hp < o.max) {
          const h = Math.min(o.max - o.hp, Math.round(o.max * F.mend));
          o.hp += h;
          float(foesEl.children[j], '+' + h, '#7dffaa', 'MEND');
        }
      });
      updFoes();
    }
    await sleep(380);
    if (S.hp <= 0) return;
  }
  S.foes.forEach((f, i) => {
    const F = FOES[f.k];
    if (f.hp > 0 && F.regen && f.hp < f.max) {
      const n = Math.min(f.max - f.hp, Math.round(f.max * F.regen));
      f.hp += n;
      float(foesEl.children[i], '+' + n, '#7dffaa', 'REGEN');
    }
  });
  if (S.poison.t > 0) {
    await sleep(200);
    hurt(S.poison.d);
    S.poison.t--;
    if (S.hp <= 0) return;
  }
  if (S.buf.aegis > 0) S.buf.aegis--;
  updFoes();
  updBuffs();
}
async function timeUp() {
  if (S.phase !== 'player') return;
  S.phase = 'resolve';
  clearSel();
  infoEl.textContent = "Time's up!";
  S.frzMsg = 0;
  await afterPlayer();
}
async function afterPlayer() {
  thaw();
  if (S.buf.rally > 0) S.buf.rally--;
  if (S.fever.t > 0) {
    if (S.fever.fresh) S.fever.fresh = 0;
    else S.fever.t--;
  }
  updBuffs();
  if (S.frzMsg || spMsg) {
    S.frzMsg = 0;
    spMsg = 0;
    infoEl.classList.remove('hot');
    infoEl.textContent = 'Swipe gems to match 3 or more';
  }
  updFoes();
  renderTeam();
  if (S.foes.every((f) => f.hp <= 0)) {
    S.bonus = 0;
    await nextWave();
    if (S.phase === 'over') return;
    return playerTurn();
  }
  if (S.bonus) {
    S.bonus = 0;
    banner('Bonus move!', '#ffe29a');
    infoEl.classList.remove('hot');
    infoEl.textContent = 'Bonus move: enemies skip this turn';
    spMsg = 1;
    await sleep(700);
    return playerTurn();
  }
  await sleep(250);
  await enemyTurn();
  if (S.hp <= 0) return hooks.onDefeat();
  playerTurn();
}
async function shuffle() {
  infoEl.textContent = 'No moves left, shuffling';
  S.board = newBoard(Math.random);
  S.ice.fill(0);
  S.pw.fill(0);
  S.vine.fill(0);
  gemEl.forEach((d) => d && d.classList.add('pop'));
  await sleep(250);
  buildGems();
  await sleep(200);
}
async function playerTurn() {
  if (
    !hasMove(
      S.board,
      S.ice.map((x, i) => x || S.vine[i]),
    )
  )
    await shuffle();
  redrawIfDue();
  S.phase = 'player';
  updFoes();
  renderTeam();
  updHp();
  updBuffs();
  const rdy = S.ch.findIndex((c) => c >= 100);
  if (/Time|shuffling|Frozen gems| is ready!/.test(infoEl.textContent)) {
    infoEl.classList.remove('hot');
    infoEl.textContent = 'Swipe gems to match 3 or more';
  }
  if (rdy >= 0 && !spMsg && !S.frzMsg && !infoEl.classList.contains('hot')) readyMsg(rdy);
  if (document.hidden || !$('ov').hidden) return;
  startTimer();
}
async function nextWave() {
  await sleep(450);
  S.wave++;
  if (S.wave >= S.waves.length) return hooks.onVictory();
  makeWave();
  buildFoes();
  ambience();
  const boss = S.foes.find((f) => FOES[f.k].boss);
  banner(boss ? `Boss: ${FOES[boss.k].n}` : `Wave ${S.wave + 1}`, '#ffcf6b');
  await sleep(1200);
}
async function trySwap(a, b) {
  if (S.phase !== 'player') return;
  if (S.ice[a] || S.ice[b] || S.vine[a] || S.vine[b]) {
    const v = S.vine[a] || S.vine[b];
    clearSel();
    const g = gemEl[S.ice[a] || S.vine[a] ? a : b];
    if (g) {
      g.classList.remove('nope');
      g.offsetWidth;
      g.classList.add('nope');
    }
    infoEl.classList.remove('hot');
    infoEl.textContent = v
      ? "Rooted gems can't move. Make a match next to them to break the roots."
      : "Frozen gems can't move, but still shatter in a match.";
    return;
  }
  clearSel();
  S.phase = 'swap';
  swapCells(a, b);
  await sleep(200);
  if (!findMatches(S.board).cells.size) {
    swapCells(a, b);
    await sleep(200);
    S.phase = 'player';
    return;
  }
  stopTimer();
  S.phase = 'resolve';
  S.turns++;
  const r = await resolve(null, [a, b]);
  S.best = Math.max(S.best, r.combo);
  await attack(r.counts, r.combo);
  await comboRewards(r.combo, true);
  await afterPlayer();
}
function swapCells(a, b) {
  for (const g of [gemEl[a], gemEl[b]])
    if (g) {
      g.classList.add('mv');
      clearTimeout(g._mv);
      g._mv = setTimeout(() => g.classList.remove('mv'), 260);
    }
  [S.board[a], S.board[b]] = [S.board[b], S.board[a]];
  [gemEl[a], gemEl[b]] = [gemEl[b], gemEl[a]];
  [S.pw[a], S.pw[b]] = [S.pw[b], S.pw[a]];
  [S.ice[a], S.ice[b]] = [S.ice[b], S.ice[a]];
  [S.vine[a], S.vine[b]] = [S.vine[b], S.vine[a]];
  place(gemEl[a], a);
  place(gemEl[b], b);
}
async function special(s) {
  if (S.phase !== 'player' || S.ch[s] < 100) return;
  stopTimer();
  clearSel();
  S.phase = 'special';
  S.ch[s] = 0;
  renderTeam();
  infoEl.classList.remove('hot');
  {
    const c = $('coach');
    if (c) c.remove();
  }
  if (!save.tipSkill) {
    save.tipSkill = 1;
    persist();
  }
  {
    const H0 = HEROES[S.team[s]];
    infoEl.textContent = `${H0.n} used ${H0.sp}!`;
    spMsg = 1;
  }
  const H = HEROES[S.team[s]],
    el = teamEl.children[s],
    p = H.px[S.ev[s] ? 1 : 0],
    A = S.atk[s] * rallyM() * feverM();
  banner(H.sp, COL[H.e]);
  el.classList.add('atk');
  await sleep(650);
  el.classList.remove('atk');
  switch (H.k) {
    case 'strike': {
      const t = target();
      if (t >= 0) hit(t, Math.round(A * p * adv(H.e, FOES[S.foes[t].k].e)), H.e);
      break;
    }
    case 'wave':
      S.foes.forEach((f, i) => {
        if (f.hp > 0) hit(i, Math.round(A * p * adv(H.e, FOES[f.k].e)), H.e);
      });
      break;
    case 'heal':
      heal(Math.round(S.maxHp * p));
      if (S.poison.t > 0) {
        S.poison.t = 0;
        updBuffs();
        infoEl.textContent = 'Regrowth cured the poison!';
      }
      break;
    case 'seal':
      S.foes.forEach((f) => {
        if (f.hp > 0) f.cd += p;
      });
      updFoes();
      break;
    case 'rally':
      S.buf.rally = TUNING.rallyMoves;
      S.buf.rm = p;
      updBuffs();
      infoEl.textContent = `Team damage ×${p} for your next ${TUNING.rallyMoves} moves`;
      break;
    case 'aegis':
      S.buf.aegis = TUNING.aegisTurns;
      S.buf.ap = p;
      updBuffs();
      infoEl.textContent = `Aegis blocks ${asPct(p)}% of enemy damage for ${TUNING.aegisTurns} turns`;
      break;
    case 'reap': {
      let w = -1;
      S.foes.forEach((f, i) => {
        if (f.hp > 0 && (w < 0 || f.hp < S.foes[w].hp)) w = i;
      });
      if (w >= 0) {
        const f = S.foes[w],
          x = f.hp < f.max * TUNING.reapFinishBelowHealthFraction ? TUNING.reapFinishMultiplier : 1;
        hit(w, Math.round(A * p * x * adv(H.e, FOES[f.k].e)), H.e);
      }
      break;
    }
    case 'night': {
      const pool = S.board
        .map((t, i) => (t === 4 ? -1 : i))
        .filter((i) => i >= 0)
        .sort(() => Math.random() - 0.5)
        .slice(0, p);
      pool.forEach((i) => {
        S.board[i] = 4;
        gemEl[i].innerHTML = gemImg(4);
        gemEl[i].classList.add('flash');
      });
      await sleep(500);
      const r = await resolve();
      S.best = Math.max(S.best, r.combo);
      await attack(r.counts, r.combo);
      await comboRewards(r.combo, false);
      break;
    }
    case 'shatter': {
      const cnt = [0, 0, 0, 0, 0];
      S.board.forEach((t) => cnt[t]++);
      const top = [0, 1, 2, 3, 4].sort((a, b) => cnt[b] - cnt[a]).slice(0, p),
        cells = new Set();
      S.board.forEach((t, i) => {
        if (top.includes(t)) cells.add(i);
      });
      cells.forEach((i) => gemEl[i].classList.add('flash'));
      await sleep(450);
      const r = await resolve(cells);
      S.best = Math.max(S.best, r.combo);
      await attack(r.counts, r.combo);
      await comboRewards(r.combo, false);
      break;
    }
  }
  await sleep(500);
  if (S.foes.every((f) => f.hp <= 0)) {
    await nextWave();
    if (S.phase === 'over') return;
  }
  playerTurn();
}
/* The battle reports to whoever set it going and knows nothing of the screens around it. */
const hooks = {};
function setBattleHooks(h) {
  Object.assign(hooks, h);
}
function startBattle(cfg) {
  const team = save.team.slice(),
    atk = team.map((h) => heroAtk(save, h)),
    max = team.reduce((s, h) => s + heroHp(save, h), 0);
  S = {
    mode: cfg.mode,
    stage: cfg.stage ?? -1,
    floor: cfg.floor || 0,
    name: cfg.name,
    waves: cfg.waves,
    m: cfg.m,
    bg: cfg.bg || 0,
    team,
    board: newBoard(Math.random),
    ice: Array(ROWS * COLS).fill(0),
    vine: Array(ROWS * COLS).fill(0),
    poison: { d: 0, t: 0 },
    pw: Array(ROWS * COLS).fill(0),
    fever: { m: 0, t: 0, fresh: 0 },
    bonus: 0,
    wave: 0,
    maxHp: max,
    hp: max,
    atk,
    ev: team.map((h) => save.heroes[h].ev),
    foes: [],
    ch: [0, 0, 0, 0, 0],
    tgt: 0,
    turns: 0,
    best: 0,
    phase: 'idle',
    buf: { rally: 0, rm: 1, aegis: 0, ap: 0 },
    frzMsg: 0,
  };
  if (cfg.hpFrac != null) S.hp = Math.max(1, Math.round(max * cfg.hpFrac));
  if (cfg.ch) S.ch = cfg.ch.slice();
  const cy = cfg.carry;
  if (cy) {
    S.board = cy.board.slice();
    S.pw = cy.pw.slice();
    S.fever = { m: cy.fever.m, t: cy.fever.t, fresh: 0 };
  }
  makeWave();
  hooks.onStart();
  buildAll();
  infoEl.textContent = 'Swipe gems to match 3 or more';
  banner(S.mode === 'tower' ? `Floor ${S.floor}` : S.name, '#ffcf6b');
  const tok = S;
  setTimeout(() => {
    if (S === tok && S.phase === 'idle') playerTurn();
  }, 900 * SPEED);
}
export { S, setBattleHooks, setSpMsg, special, startBattle, timeUp, trySwap };
