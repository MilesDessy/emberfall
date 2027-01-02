// Auto-player injected into the game page by tools/harness.py.
// It plays through the same window.G entry points a player's taps reach.
window.BOT = {
  // The game exposes no speed getter, so the bot remembers the speed it must
  // hand back after a run. Set the game speed through here, not G.setSpeed.
  baseSpeed: 1,

  setSpeed(speed) {
    this.baseSpeed = speed;
    G.setSpeed(speed);
  },

  boardCols() {
    const cellPx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cell'));
    const boardWidthPx = parseFloat(document.getElementById('board').style.width);
    return Math.round(boardWidthPx / cellPx);
  },

  // Each cell is paired with its right, lower and two lower-diagonal
  // neighbours, which covers every adjacent pair exactly once.
  neighbours(i, cols, rows) {
    const row = Math.floor(i / cols), col = i % cols;
    const hasRight = col < cols - 1, hasLeft = col > 0, hasBelow = row < rows - 1;
    const out = [];
    if (hasRight) out.push(i + 1);
    if (hasBelow) out.push(i + cols);
    if (hasBelow && hasRight) out.push(i + cols + 1);
    if (hasBelow && hasLeft) out.push(i + cols - 1);
    return out;
  },

  // What a swap is worth. Two power gems that touch beat everything. Otherwise the swap must match more than
  // is matched already: each newly matched gem counts for the heroes of its colour against the foe in front,
  // light gems also heal, and a swap that brings more gems in at once is how groups reach five.
  scoreSwap(S, i, j, heroesPerColour, foeColour) {
    if (S.pw[i] && S.pw[j]) return 1000;
    const swapped = S.board.slice();
    [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
    const matched = G.findMatches(swapped).cells;
    const already = S.run ? S.run.matched : new Set();
    if (matched.size <= already.size) return -1;
    const LIGHT = 3;
    let score = 0;
    for (const cell of matched) {
      if (already.has(cell)) continue;
      const colour = swapped[cell];
      score += heroesPerColour[colour] * G.adv(colour, foeColour) + (colour === LIGHT ? 0.3 : 0) + 0.55;
    }
    return score;
  },

  // Returns the best swap as [cellA, cellB], or null when no swap matches more.
  best() {
    const S = G.S, cols = this.boardCols(), rows = S.board.length / cols;
    const isHeld = i => S.ice[i] || S.vine[i] || (S.run && S.run.matched.has(i));
    const heroesPerColour = [0, 0, 0, 0, 0];
    S.team.forEach(hero => heroesPerColour[G.HEROES[hero].e]++);
    const foe = S.foes.find(f => f.hp > 0);
    const foeColour = foe ? G.FOES[foe.key].e : 0;
    let best = null, bestScore = -1;
    for (let i = 0; i < S.board.length; i++) {
      if (isHeld(i)) continue;
      for (const j of this.neighbours(i, cols, rows)) {
        if (isHeld(j)) continue;
        const score = this.scoreSwap(S, i, j, heroesPerColour, foeColour);
        if (score > bestScore) { bestScore = score; best = [i, j]; }
      }
    }
    return best;
  },

  // One turn of swaps: up to `swapsPerTurn` that each match more, one straight after the other as a quick
  // player makes them, then the run is ended without waiting for its clock.
  async playTurn(swapsPerTurn) {
    for (let swaps = 0; swaps < swapsPerTurn; swaps++) {
      const swap = G.S.phase === 'player' || G.S.phase === 'run' ? this.best() : null;
      if (!swap) break;
      G.trySwap(swap[0], swap[1]);
    }
    await G.endRun();
  },

  // One player action: a charged special if allowed, otherwise a turn of swaps.
  async act(useSpecials, swapsPerTurn) {
    const charged = G.S.charges.findIndex(charge => charge >= 100);
    if (useSpecials && charged >= 0) { await G.special(charged); return 'special'; }
    if (!this.best()) return 'none';
    await this.playTurn(swapsPerTurn);
    return 'move';
  },

  failIfOverdue(startedMs, timeoutMs) {
    if (performance.now() - startedMs > timeoutMs) {
      throw new Error(`BOT.run: battle still in phase '${G.S.phase}' after ${timeoutMs} ms`);
    }
  },

  summary(done, elapsedMs) {
    const S = G.S;
    const lastWaveCleared = S.wave >= S.waves.length - 1 && S.foes.every(foe => foe.hp <= 0);
    return {
      win: S.hp > 0 && lastWaveCleared,
      hp: Math.round(S.hp / S.maxHp * 100),
      wave: S.wave + 1,
      moves: done.move,
      specials: done.special,
      ms: Math.round(elapsedMs),
    };
  },

  // Plays the current battle (or starts `cfg`) to its end.
  // `swapsPerTurn` is the player being modelled: 1 takes the first match and stops, 6 keeps a run going.
  async run(cfg, { speed = 0.02, noSpecial = false, swapsPerTurn = 1, timeoutMs = 60000 } = {}) {
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    const startedMs = performance.now();
    const done = { move: 0, special: 0, none: 0 };
    G.setSpeed(speed);
    try {
      if (cfg) G.startBattle(cfg);
      while (G.S.phase !== 'over') {
        this.failIfOverdue(startedMs, timeoutMs);
        if (G.S.phase === 'player') done[await this.act(!noSpecial, swapsPerTurn)]++;
        await pause(5);
      }
    } finally {
      G.setSpeed(this.baseSpeed);
    }
    return this.summary(done, performance.now() - startedMs);
  },
};
