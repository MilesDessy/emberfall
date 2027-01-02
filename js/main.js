import { FOES, HEROES, STAGES, TIER } from './data.js';
import { adv, findMatches, stageCfg, towerCfg } from './rules.js';
import { loadLocal, persist, save, setSave } from './save.js';
import { S, endRun, setUpBattles, special, startBattle, trySwap } from './battle.js';
import { battleView, initBattleView, setSpeed } from './ui/battle-view.js';
import { battleOver, initScreens, intro, preCard, show, startTower } from './ui/screens.js';
import { initAppShell } from './ui/app-shell.js';

function start() {
  loadLocal();
  show('map');
  if (!save.seen) intro();
}
/* The handle the tests and the bot drive the game by. */
window.G = {
  TIER,
  get S() {
    return S;
  },
  get save() {
    return save;
  },
  set save(v) {
    setSave(v);
  },
  setSpeed,
  trySwap,
  endRun,
  special,
  findMatches,
  startBattle,
  stageCfg,
  towerCfg,
  startTower,
  preCard,
  show,
  adv,
  FOES,
  HEROES,
  STAGES,
  persist,
};
initScreens();
initBattleView();
setUpBattles({
  view: battleView,
  /* Each is looked up when it is used, so that a test can stand in for the page's clock or dice. */
  clock: {
    now: () => performance.now(),
    setInterval: (tick, ms) => setInterval(tick, ms),
    clearInterval: (id) => clearInterval(id),
  },
  random: () => Math.random(),
  onStart: () => show('battle'),
  onOver: battleOver,
});
start();
/* Last, so that whatever goes wrong in what makes the page an app, the game has started. */
initAppShell();
