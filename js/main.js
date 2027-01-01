import { FOES, HEROES, STAGES, TIER } from './data.js';
import { setSpeed } from './util.js';
import { adv, findMatches, stageCfg, towerCfg } from './rules.js';
import { loadLocal, persist, save, setSave } from './save.js';
import { warm } from './art.js';
import { S, setBattleHooks, special, startBattle, trySwap } from './battle.js';
import { initBattleView } from './ui/battle-view.js';
import { defeat, initScreens, intro, preCard, show, startTower, victory } from './ui/screens.js';
function start() {
  loadLocal();
  warm();
  show('map');
  if (!save.seen) intro();
}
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
setBattleHooks({ onStart: () => show('battle'), onVictory: victory, onDefeat: defeat });
start();
