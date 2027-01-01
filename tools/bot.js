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

  // Gems of a colour the team fields, against a foe weak to it, are worth
  // most; light gems also heal; extra match groups start combos.
  scoreSwap(board, i, j, heroesPerColour, foeColour) {
    const swapped = board.slice();
    [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
    const match = G.findMatches(swapped);
    if (!match.cells.size) return -1;
    const LIGHT = 3;
    let score = match.groups.length * 0.5;
    for (const cell of match.cells) {
      const colour = swapped[cell];
      score += heroesPerColour[colour] * G.adv(colour, foeColour) + (colour === LIGHT ? 0.3 : 0) + 0.05;
    }
    return score;
  },

  // Returns the best swap as [cellA, cellB], or null when no swap matches.
  best() {
    const S = G.S, cols = this.boardCols(), rows = S.board.length / cols;
    const isStuck = i => S.ice[i] || S.vine[i];
    const heroesPerColour = [0, 0, 0, 0, 0];
    S.team.forEach(hero => heroesPerColour[G.HEROES[hero].e]++);
    const foe = S.foes.find(f => f.hp > 0);
    const foeColour = foe ? G.FOES[foe.key].e : 0;
    let best = null, bestScore = -1;
    for (let i = 0; i < S.board.length; i++) {
      if (isStuck(i)) continue;
      for (const j of this.neighbours(i, cols, rows)) {
        if (isStuck(j)) continue;
        const score = this.scoreSwap(S.board, i, j, heroesPerColour, foeColour);
        if (score > bestScore) { bestScore = score; best = [i, j]; }
      }
    }
    return best;
  },

  // One player action: a charged special if allowed, otherwise the best swap.
  async act(useSpecials) {
    const charged = G.S.charges.findIndex(charge => charge >= 100);
    if (useSpecials && charged >= 0) { await G.special(charged); return 'special'; }
    const swap = this.best();
    if (!swap) return 'none';
    await G.trySwap(swap[0], swap[1]);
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
  async run(cfg, { speed = 0.02, noSpecial = false, timeoutMs = 60000 } = {}) {
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    const startedMs = performance.now();
    const done = { move: 0, special: 0, none: 0 };
    G.setSpeed(speed);
    try {
      if (cfg) G.startBattle(cfg);
      while (G.S.phase !== 'over') {
        this.failIfOverdue(startedMs, timeoutMs);
        if (G.S.phase === 'player') done[await this.act(!noSpecial)]++;
        await pause(5);
      }
    } finally {
      G.setSpeed(this.baseSpeed);
    }
    return this.summary(done, performance.now() - startedMs);
  },
};
