const COLS=7,ROWS=6,TEAM_SIZE=5;
/* What a cell of the pw array held before power gems had tiers. Nothing in the game reads it any more: it waits
   under "Held for a later deploy" in CLAUDE.md, for the copies of the game that still do. */
const POWER={row:1,column:2,prism:3};
/* A cell of the pw array holds 0, or the tier of its power gem: the numeral it is shown with. */
const TIER_NUMERALS=['','I','II','III','IV'];
/* Every number that sets how a fight, a reward or a level-up plays out. `thinkSeconds` is how long a player may
   look at the board before the first swap (0: as long as they like); `comboSeconds` is how long they may go on
   matching after it. turnSeconds, turnWarningSeconds, lineGemRunLength and prismRunLength are read only by
   copies of the game from before that turn (CLAUDE.md, "Held for a later deploy"). The unit is in the name:
   Pct is 0 to 100, Fraction and Chance are 0 to 1, Multiplier scales a value, the rest are whole amounts. */
const TUNING={
  turnSeconds:10,
  turnWarningSeconds:3,
  thinkSeconds:0,
  comboSeconds:5,
  comboSecondsPerSwap:.5,
  strongHitMultiplier:1.5,
  weakHitMultiplier:.75,
  foeHealthMultiplier:1.35,
  foeAttackMultiplier:1.1,
  gemDamageFraction:.45,
  comboDamageStepFraction:.1,
  comboDamageMaxMultiplier:4,
  chargePerGemPct:6,
  surgeChargePct:12,
  lightGemHealFraction:.015,
  lineGemRunLength:4,
  prismRunLength:5,
  powerGemFromSize:5,
  shockwaveDamageFraction:.6,
  shockwaveExtraComboFraction:.15,
  feverPctPerCombo:8,
  feverMoves:2,
  feverDamageMultiplier:1.5,
  feverTeamGemChance:.45,
  enragedBelowHealthFraction:.5,
  enragedDamageMultiplier:1.3,
  guardDamageMultiplier:.5,
  freezeTurns:2,
  poisonTurns:3,
  rallyMoves:2,
  aegisTurns:2,
  reapFinishBelowHealthFraction:.3,
  reapFinishMultiplier:2,
  threeStarHealthFraction:.6,
  twoStarHealthFraction:.3,
  firstClearGoldMultiplier:2,
  bossFirstClearShards:3,
  chestShardChance:.2,
  chestShardChancePerExtraStar:.05,
  chestDryRunCount:5,
  chestTwoShardChance:.12,
  chestGoldMinFraction:.2,
  chestGoldSpreadFraction:.3,
  levelStatStepFraction:.08,
  ultimateStatMultiplier:1.3,
  levelCap:10,
  ultimateLevelCap:20,
  levelCostGold:25,
  levelCostExponent:1.3,
  evolveGold:500,
  evolveShards:5,
  towerFirstFloorDifficulty:.6,
  towerDifficultyGrowthMultiplier:1.085,
  towerMilestoneFloors:5,
  towerMilestoneGoldPerFloor:60,
  towerMilestoneShards:3,
  towerFloorsPerExtraMilestoneShard:20,
  towerChestGoldFraction:.5,
  towerRestHealthFraction:.25,
  towerAutoClimbSeconds:3
};
const asPct=fraction=>Math.round(fraction*100);
const COL=['#ff5a3c','#3d8bff','#3cc46a','#ffd23f','#a45cf0'];
const NAME=['Fire','Water','Nature','Light','Dark'];
const HEROES=[
{n:'Brann',t:'Ember Knight',e:0,atk:130,hp:950,skill:'strike',sp:'Blazing Strike',specialPower:[5,7],describe:p=>`${p}× damage to the target`},
{n:'Mira',t:'Tide Mage',e:1,atk:110,hp:700,skill:'wave',sp:'Tidal Wave',specialPower:[2.5,3.5],describe:p=>`${p}× damage to every enemy`},
{n:'Thorn',t:'Grove Warden',e:2,atk:100,hp:1050,skill:'heal',sp:'Regrowth',specialPower:[.35,.5],describe:p=>`Heals the team for ${asPct(p)}%`},
{n:'Solene',t:'Dawn Cleric',e:3,atk:95,hp:800,skill:'seal',sp:'Sun Seal',specialPower:[2,3],describe:p=>`Delays every enemy attack by ${p} turns`},
{n:'Vex',t:'Shade Rogue',e:4,atk:125,hp:750,skill:'night',sp:'Night Harvest',specialPower:[8,12],describe:p=>`Turns ${p} random gems into Dark gems`},
{n:'Kael',t:'Pyre Herald',e:0,atk:135,hp:850,skill:'rally',sp:'Warcry',specialPower:[1.5,1.8],cost:10,describe:p=>`Team damage ×${p} for your next ${TUNING.rallyMoves} moves`},
{n:'Isolde',t:'Frost Oracle',e:1,atk:105,hp:750,skill:'shatter',sp:'Glacier Shatter',specialPower:[1,2],cost:15,describe:p=>p>1?'Shatters every gem of the 2 most common colors':'Shatters every gem of the most common color'},
{n:'Aurelia',t:'Sun Paladin',e:3,atk:90,hp:1150,skill:'aegis',sp:'Aegis',specialPower:[.5,.7],cost:20,describe:p=>`Blocks ${asPct(p)}% of enemy damage for ${TUNING.aegisTurns} turns`},
{n:'Morrow',t:'Grave Reaper',e:4,atk:140,hp:700,skill:'reap',sp:'Reap',specialPower:[4,6],cost:25,describe:p=>`${p}× damage to the weakest enemy, doubled below ${asPct(TUNING.reapFinishBelowHealthFraction)}% health`}
];
const FOES={
goblin:{n:'Bog Goblin',e:2,hp:1500,atk:320,cooldownTurns:2},
imp:{n:'Cinder Imp',e:0,hp:1300,atk:360,cooldownTurns:2},
wisp:{n:'Mire Wisp',e:1,hp:1600,atk:300,cooldownTurns:2},
golem:{n:'Rune Golem',e:3,hp:2400,atk:400,cooldownTurns:3},
wolf:{n:'Dusk Wolf',e:4,hp:2200,atk:460,cooldownTurns:3},
wyrm:{n:'Ashen Wyrm',e:0,hp:9000,atk:780,cooldownTurns:3,isBoss:true},
troll:{n:'Frost Troll',e:1,hp:2900,atk:430,cooldownTurns:3,regenFraction:.06,trait:'regenerates'},
shard:{n:'Shardling',e:3,hp:1700,atk:360,cooldownTurns:2,frozenGemCount:2,trait:'freezes gems'},
wraith:{n:'Hollow Wraith',e:4,hp:2000,atk:540,cooldownTurns:3,trait:'hits hard'},
lich:{n:'Rime Lich',e:1,hp:11000,atk:720,cooldownTurns:2,isBoss:true,pattern:['bolt','freeze','nova'],trait:'Freeze, then Glacial Nova'},
ogre:{n:'Cinder Ogre',e:0,hp:10500,atk:700,cooldownTurns:2,isBoss:true,pattern:['smash','smash','erupt'],trait:'Eruption every third move'},
witch:{n:'Ash Witch',e:4,hp:10000,atk:740,cooldownTurns:2,isBoss:true,pattern:['hex','drain'],trait:'drains your health'},
yeti:{n:'Frost Yeti',e:1,hp:11000,atk:740,cooldownTurns:2,isBoss:true,pattern:['smash','freeze','smash'],trait:'Freeze'},
knight:{n:'Glacier Knight',e:3,hp:10000,atk:720,cooldownTurns:2,isBoss:true,pattern:['smash','guard','cleave'],trait:'Ice Guard, then Glacial Cleave'},
thorn:{n:'Thornling',e:2,hp:2200,atk:440,cooldownTurns:2,rootedGemCount:2,trait:'tangles gems'},
weaver:{n:'Venom Weaver',e:4,hp:2100,atk:480,cooldownTurns:3,poisonMultiplier:.35,trait:'poisons'},
beetle:{n:'Sunshell Beetle',e:3,hp:3400,atk:380,cooldownTurns:3,mendFraction:.08,trait:'heals allies'},
bloom:{n:'Corpse Bloom',e:2,hp:8000,atk:600,cooldownTurns:2,isBoss:true,pattern:['bite','spores','roots'],trait:'Spores and roots'},
viper:{n:'Nightfang Viper',e:4,hp:7600,atk:700,cooldownTurns:2,isBoss:true,pattern:['bite','bite','venom'],trait:'Venom Strike'},
treant:{n:'Elder Treant',e:2,hp:14000,atk:760,cooldownTurns:2,isBoss:true,pattern:['slam','roots','quake','spores'],trait:'Roots, Earthquake, spores'}
};
/* What each foe move does. damageMultiplier scales the foe's attack (0: the move does not hit); where there is
   an `enraged` twin of a value, a boss below half health uses it. `banner` is the colour the move's name is
   announced in ('element': the foe's own); a move without one lands unannounced. A foe with no pattern of
   moves only ever uses `attack`. */
const MOVES={
attack:{damageMultiplier:1},
bolt:{name:'Frost Bolt',damageMultiplier:1},
bite:{name:'Bite',damageMultiplier:1},
slam:{name:'Branch Slam',damageMultiplier:1},
smash:{name:'Crushing Blow',damageMultiplier:1,banner:'element'},
hex:{name:'Hex Bolt',damageMultiplier:1,banner:'element'},
nova:{name:'Glacial Nova',damageMultiplier:1.6,enragedDamageMultiplier:1.9,banner:'#9fdcff'},
erupt:{name:'Eruption',damageMultiplier:1.6,enragedDamageMultiplier:1.9,banner:'#ff8a4a'},
cleave:{name:'Glacial Cleave',damageMultiplier:1.6,enragedDamageMultiplier:1.9,banner:'#bfe8ff'},
quake:{name:'Earthquake',damageMultiplier:1.6,enragedDamageMultiplier:1.9,banner:'#d8b070'},
freeze:{name:'Freeze',damageMultiplier:.4,frozenGemCount:5,enragedFrozenGemCount:7,banner:'#bfe8ff'},
roots:{name:'Strangling Roots',damageMultiplier:.4,rootedGemCount:6,enragedRootedGemCount:8,banner:'#8ad13a'},
spores:{name:'Spore Cloud',damageMultiplier:.5,poisonMultiplier:.3,enragedPoisonMultiplier:.4,banner:'#c8ff6a'},
venom:{name:'Venom Strike',damageMultiplier:1.3,poisonMultiplier:.4,banner:'#c8ff6a'},
drain:{name:'Life Drain',damageMultiplier:1,drainFraction:.6,banner:'#c890ff'},
guard:{name:'Ice Guard',damageMultiplier:0,guardTurns:2,banner:'#bfe8ff'}
};
const STAGES=[
{n:'Mossy Trail',difficulty:.55,waves:[['goblin'],['goblin','goblin']],mapXPct:50},
{n:'Cinder Path',difficulty:.6,waves:[['imp'],['imp','goblin']],mapXPct:24},
{n:'Misty Ford',difficulty:.65,waves:[['wisp','wisp'],['wisp','imp']],mapXPct:58},
{n:'Old Watchtower',difficulty:.7,waves:[['golem'],['goblin','golem']],mapXPct:80},
{n:"Brute's Hollow",difficulty:.72,isMiniBoss:true,firstClearShards:2,waves:[['goblin','imp'],['ogre']],mapXPct:50},
{n:'Duskwood',difficulty:.76,waves:[['wolf'],['wolf','wolf']],mapXPct:22},
{n:'Sunken Shrine',difficulty:.8,waves:[['wisp','wisp','wisp'],['golem','wolf']],mapXPct:50},
{n:'Ember Gate',difficulty:.84,waves:[['imp','imp'],['wolf','golem','imp']],mapXPct:78},
{n:'Scorched Steps',difficulty:.88,waves:[['imp','goblin','imp'],['golem','wolf']],mapXPct:52},
{n:"Witch's Pyre",difficulty:.88,isMiniBoss:true,firstClearShards:2,waves:[['wolf','imp'],['wisp','golem'],['witch']],mapXPct:28},
{n:'Ashfall Ridge',difficulty:.92,waves:[['golem','imp'],['wolf','wolf','imp']],mapXPct:60},
{n:'Smoldering Bridge',difficulty:.95,waves:[['wisp','imp','wisp'],['goblin','golem','goblin']],mapXPct:82},
{n:'Cinder Keep',difficulty:.98,waves:[['golem','golem'],['imp','wolf','imp']],mapXPct:54},
{n:'Obsidian Stair',difficulty:1,waves:[['wolf','imp','wolf'],['golem','wisp','golem']],mapXPct:26},
{n:"Wyrm's Lair",difficulty:1.05,isBoss:true,waves:[['goblin','imp'],['wisp','wolf','goblin'],['wyrm']],mapXPct:50},
{n:'Frozen Pass',chapter:1,difficulty:1.2,firstClearShards:2,waves:[['shard','wisp'],['troll']],mapXPct:50},
{n:'Rimewood',chapter:1,difficulty:1.24,firstClearShards:2,waves:[['wolf','shard'],['wraith','wolf']],mapXPct:26},
{n:'Hollow Cairn',chapter:1,difficulty:1.28,firstClearShards:2,waves:[['wraith'],['shard','wraith','shard']],mapXPct:60},
{n:'Glacier Steps',chapter:1,difficulty:1.32,firstClearShards:2,waves:[['troll','shard'],['golem','troll']],mapXPct:80},
{n:'Yeti Cavern',chapter:1,difficulty:1.3,isMiniBoss:true,firstClearShards:3,waves:[['shard','wisp'],['yeti']],mapXPct:50},
{n:'Moonlit Tarn',chapter:1,difficulty:1.38,firstClearShards:2,waves:[['wisp','wisp','shard'],['wraith','troll']],mapXPct:22},
{n:'Bone Chapel',chapter:1,difficulty:1.42,firstClearShards:2,waves:[['wraith','wraith'],['shard','troll','wolf'],['wraith','golem']],mapXPct:50},
{n:'Shiver Gate',chapter:1,difficulty:1.46,firstClearShards:2,waves:[['troll','troll'],['wraith','shard','wraith']],mapXPct:78},
{n:'Whiteout Trail',chapter:1,difficulty:1.5,firstClearShards:2,waves:[['troll','wisp'],['shard','wraith','shard']],mapXPct:52},
{n:"Knight's Vigil",chapter:1,difficulty:1.48,isMiniBoss:true,firstClearShards:3,waves:[['wraith','shard'],['troll','wisp'],['knight']],mapXPct:28},
{n:'Frozen Bastion',chapter:1,difficulty:1.55,firstClearShards:2,waves:[['troll','shard'],['wraith','troll','wisp']],mapXPct:60},
{n:'Hailstone Ridge',chapter:1,difficulty:1.6,firstClearShards:2,waves:[['shard','shard','shard'],['troll','wraith']],mapXPct:82},
{n:'Crystal Vault',chapter:1,difficulty:1.64,firstClearShards:2,waves:[['wraith','wisp','wraith'],['troll','shard','golem']],mapXPct:54},
{n:'Rimebound Stair',chapter:1,difficulty:1.68,firstClearShards:2,waves:[['troll','wraith','troll'],['shard','wraith','shard']],mapXPct:26},
{n:"Lich's Throne",chapter:1,difficulty:1.75,isBoss:true,firstClearShards:5,waves:[['shard','wraith'],['troll','shard','wraith'],['lich']],mapXPct:50},
{n:'Tangled Path',chapter:2,difficulty:1.6,firstClearShards:2,waves:[['thorn','wolf'],['thorn','shard']],mapXPct:50},
{n:'Fernhollow',chapter:2,difficulty:1.65,firstClearShards:2,waves:[['weaver','thorn'],['troll','thorn']],mapXPct:24},
{n:'Canopy Bridge',chapter:2,difficulty:1.7,firstClearShards:2,waves:[['beetle','thorn'],['weaver','weaver']],mapXPct:56},
{n:'Mossy Shrine',chapter:2,difficulty:1.75,firstClearShards:2,waves:[['thorn','beetle','thorn'],['weaver','golem']],mapXPct:80},
{n:'Bloom Grotto',chapter:2,difficulty:1.7,isMiniBoss:true,firstClearShards:4,waves:[['thorn','weaver'],['bloom']],mapXPct:50},
{n:'Glowcap Marsh',chapter:2,difficulty:1.8,firstClearShards:2,waves:[['weaver','beetle'],['thorn','thorn','wraith']],mapXPct:22},
{n:'Vine Ruins',chapter:2,difficulty:1.85,firstClearShards:2,waves:[['beetle','beetle'],['weaver','thorn','weaver']],mapXPct:50},
{n:'Sunken Idol',chapter:2,difficulty:1.9,firstClearShards:2,waves:[['thorn','troll','thorn'],['beetle','wraith']],mapXPct:78},
{n:'Strangler Fig',chapter:2,difficulty:1.95,firstClearShards:2,waves:[['weaver','thorn','beetle'],['weaver','weaver']],mapXPct:52},
{n:"Viper's Den",chapter:2,difficulty:1.9,isMiniBoss:true,firstClearShards:4,waves:[['weaver','thorn'],['beetle','weaver'],['viper']],mapXPct:28},
{n:'Amber Falls',chapter:2,difficulty:2,firstClearShards:2,waves:[['beetle','thorn','beetle'],['weaver','wraith','weaver']],mapXPct:60},
{n:'Rotwood',chapter:2,difficulty:2.05,firstClearShards:2,waves:[['thorn','thorn','thorn'],['beetle','weaver','troll']],mapXPct:82},
{n:'Elder Grove',chapter:2,difficulty:2.02,firstClearShards:2,waves:[['weaver','beetle','weaver'],['thorn','shard','thorn']],mapXPct:54},
{n:'Heartroot Gate',chapter:2,difficulty:2.08,firstClearShards:2,waves:[['beetle','weaver','beetle'],['thorn','weaver','thorn']],mapXPct:26},
{n:"Treant's Heart",chapter:2,difficulty:2.25,isBoss:true,firstClearShards:6,waves:[['thorn','weaver'],['beetle','thorn','weaver'],['treant']],mapXPct:50}
];
/* A chapter's stages run from firstStage up to, but not including, endStage. */
const CHAPTERS=[{n:'Ashen Vale',firstStage:0,endStage:15,goal:'Climb to the Wyrm',look:'ember',bg:0,firstStageGold:80,goldPerStage:15},{n:'Frostfang Peaks',firstStage:15,endStage:30,goal:'Climb to the Rime Lich',look:'frost',bg:1,firstStageGold:320,goldPerStage:15},{n:'Thornwild',firstStage:30,endStage:45,goal:'Reach the Elder Treant',look:'jungle',bg:3,firstStageGold:560,goldPerStage:30}];
const NH=HEROES.length;
const STAGE_IDS=STAGES.map((_,stage)=>stage);
const ELEMENTS=NAME.map((_,element)=>element),DARK=4,LIGHT=3;
/* BEATS[element] is the element it hits hard. Fire, water and nature go round in a ring; light and dark beat each other. */
const BEATS=[2,0,1,4,3];
const HERO_IDS=HEROES.map((_,hero)=>hero);
const ROLE={strike:'Damage',wave:'Damage',night:'Damage',reap:'Damage',heal:'Healer',seal:'Control',shatter:'Control',rally:'Support',aegis:'Support'};
const RCOL={Damage:'#ff9a6a',Healer:'#7dffaa',Control:'#9fdcff',Support:'#ffd86b'};
const TPOOL=['goblin','imp','wisp','golem','wolf','troll','shard','wraith','thorn','weaver','beetle'];
/* The combo sizes that pay a reward. */
const TIER={surge:6,bonus:10,shock:14};
export {BEATS,CHAPTERS,COL,COLS,DARK,ELEMENTS,FOES,HEROES,HERO_IDS,LIGHT,MOVES,NAME,NH,POWER,RCOL,ROLE,ROWS,STAGES,STAGE_IDS,TEAM_SIZE,TIER,TIER_NUMERALS,TPOOL,TUNING,asPct};
