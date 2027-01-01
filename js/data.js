const COLS=7,ROWS=6,TEAM_SIZE=5;
/* What a cell of the pw array holds: nothing, or a gem that clears its row, its column or every gem of its colour. */
const POWER={row:1,column:2,prism:3};
/* Every number that sets how a fight, a reward or a level-up plays out. The unit is in the name:
   Pct is 0 to 100, Fraction and Chance are 0 to 1, Multiplier scales a value, the rest are whole amounts. */
const TUNING={
  turnSeconds:10,
  turnWarningSeconds:3,
  strongHitMultiplier:1.5,
  weakHitMultiplier:.75,
  foeHealthMultiplier:1.35,
  foeAttackMultiplier:1.1,
  gemDamageFraction:.45,
  comboDamageStepFraction:.1,
  comboDamageMaxMultiplier:2.5,
  chargePerGemPct:6,
  surgeChargePct:12,
  lightGemHealFraction:.015,
  lineGemRunLength:4,
  prismRunLength:5,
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
ogre:{iconScale:.86,n:'Cinder Ogre',e:0,hp:10500,atk:700,cooldownTurns:2,isBoss:true,pattern:['smash','smash','erupt'],trait:'Eruption every third move'},
witch:{iconScale:.86,n:'Ash Witch',e:4,hp:10000,atk:740,cooldownTurns:2,isBoss:true,pattern:['hex','drain'],trait:'drains your health'},
yeti:{iconScale:.86,n:'Frost Yeti',e:1,hp:11000,atk:740,cooldownTurns:2,isBoss:true,pattern:['smash','freeze','smash'],trait:'Freeze'},
knight:{iconScale:.86,n:'Glacier Knight',e:3,hp:10000,atk:720,cooldownTurns:2,isBoss:true,pattern:['smash','guard','cleave'],trait:'Ice Guard, then Glacial Cleave'},
thorn:{n:'Thornling',e:2,hp:2200,atk:440,cooldownTurns:2,rootedGemCount:2,trait:'tangles gems'},
weaver:{iconScale:.78,n:'Venom Weaver',e:4,hp:2100,atk:480,cooldownTurns:3,poisonMultiplier:.35,trait:'poisons'},
beetle:{n:'Sunshell Beetle',e:3,hp:3400,atk:380,cooldownTurns:3,mendFraction:.08,trait:'heals allies'},
bloom:{iconScale:.74,n:'Corpse Bloom',e:2,hp:8000,atk:600,cooldownTurns:2,isBoss:true,pattern:['bite','spores','roots'],trait:'Spores and roots'},
viper:{iconScale:.8,n:'Nightfang Viper',e:4,hp:7600,atk:700,cooldownTurns:2,isBoss:true,pattern:['bite','bite','venom'],trait:'Venom Strike'},
treant:{iconScale:.7,n:'Elder Treant',e:2,hp:14000,atk:760,cooldownTurns:2,isBoss:true,pattern:['slam','roots','quake','spores'],trait:'Roots, Earthquake, spores'}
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
{n:'Mossy Trail',m:.55,w:[['goblin'],['goblin','goblin']],x:50},
{n:'Cinder Path',m:.6,w:[['imp'],['imp','goblin']],x:24},
{n:'Misty Ford',m:.65,w:[['wisp','wisp'],['wisp','imp']],x:58},
{n:'Old Watchtower',m:.7,w:[['golem'],['goblin','golem']],x:80},
{n:"Brute's Hollow",m:.72,isMiniBoss:true,fs:2,w:[['goblin','imp'],['ogre']],x:50},
{n:'Duskwood',m:.76,w:[['wolf'],['wolf','wolf']],x:22},
{n:'Sunken Shrine',m:.8,w:[['wisp','wisp','wisp'],['golem','wolf']],x:50},
{n:'Ember Gate',m:.84,w:[['imp','imp'],['wolf','golem','imp']],x:78},
{n:'Scorched Steps',m:.88,w:[['imp','goblin','imp'],['golem','wolf']],x:52},
{n:"Witch's Pyre",m:.88,isMiniBoss:true,fs:2,w:[['wolf','imp'],['wisp','golem'],['witch']],x:28},
{n:'Ashfall Ridge',m:.92,w:[['golem','imp'],['wolf','wolf','imp']],x:60},
{n:'Smoldering Bridge',m:.95,w:[['wisp','imp','wisp'],['goblin','golem','goblin']],x:82},
{n:'Cinder Keep',m:.98,w:[['golem','golem'],['imp','wolf','imp']],x:54},
{n:'Obsidian Stair',m:1,w:[['wolf','imp','wolf'],['golem','wisp','golem']],x:26},
{n:"Wyrm's Lair",m:1.05,isBoss:true,w:[['goblin','imp'],['wisp','wolf','goblin'],['wyrm']],x:50},
{n:'Frozen Pass',ch:1,m:1.2,fs:2,w:[['shard','wisp'],['troll']],x:50},
{n:'Rimewood',ch:1,m:1.24,fs:2,w:[['wolf','shard'],['wraith','wolf']],x:26},
{n:'Hollow Cairn',ch:1,m:1.28,fs:2,w:[['wraith'],['shard','wraith','shard']],x:60},
{n:'Glacier Steps',ch:1,m:1.32,fs:2,w:[['troll','shard'],['golem','troll']],x:80},
{n:'Yeti Cavern',ch:1,m:1.3,isMiniBoss:true,fs:3,w:[['shard','wisp'],['yeti']],x:50},
{n:'Moonlit Tarn',ch:1,m:1.38,fs:2,w:[['wisp','wisp','shard'],['wraith','troll']],x:22},
{n:'Bone Chapel',ch:1,m:1.42,fs:2,w:[['wraith','wraith'],['shard','troll','wolf'],['wraith','golem']],x:50},
{n:'Shiver Gate',ch:1,m:1.46,fs:2,w:[['troll','troll'],['wraith','shard','wraith']],x:78},
{n:'Whiteout Trail',ch:1,m:1.5,fs:2,w:[['troll','wisp'],['shard','wraith','shard']],x:52},
{n:"Knight's Vigil",ch:1,m:1.48,isMiniBoss:true,fs:3,w:[['wraith','shard'],['troll','wisp'],['knight']],x:28},
{n:'Frozen Bastion',ch:1,m:1.55,fs:2,w:[['troll','shard'],['wraith','troll','wisp']],x:60},
{n:'Hailstone Ridge',ch:1,m:1.6,fs:2,w:[['shard','shard','shard'],['troll','wraith']],x:82},
{n:'Crystal Vault',ch:1,m:1.64,fs:2,w:[['wraith','wisp','wraith'],['troll','shard','golem']],x:54},
{n:'Rimebound Stair',ch:1,m:1.68,fs:2,w:[['troll','wraith','troll'],['shard','wraith','shard']],x:26},
{n:"Lich's Throne",ch:1,m:1.75,isBoss:true,fs:5,w:[['shard','wraith'],['troll','shard','wraith'],['lich']],x:50},
{n:'Tangled Path',ch:2,m:1.6,fs:2,w:[['thorn','wolf'],['thorn','shard']],x:50},
{n:'Fernhollow',ch:2,m:1.65,fs:2,w:[['weaver','thorn'],['troll','thorn']],x:24},
{n:'Canopy Bridge',ch:2,m:1.7,fs:2,w:[['beetle','thorn'],['weaver','weaver']],x:56},
{n:'Mossy Shrine',ch:2,m:1.75,fs:2,w:[['thorn','beetle','thorn'],['weaver','golem']],x:80},
{n:'Bloom Grotto',ch:2,m:1.7,isMiniBoss:true,fs:4,w:[['thorn','weaver'],['bloom']],x:50},
{n:'Glowcap Marsh',ch:2,m:1.8,fs:2,w:[['weaver','beetle'],['thorn','thorn','wraith']],x:22},
{n:'Vine Ruins',ch:2,m:1.85,fs:2,w:[['beetle','beetle'],['weaver','thorn','weaver']],x:50},
{n:'Sunken Idol',ch:2,m:1.9,fs:2,w:[['thorn','troll','thorn'],['beetle','wraith']],x:78},
{n:'Strangler Fig',ch:2,m:1.95,fs:2,w:[['weaver','thorn','beetle'],['weaver','weaver']],x:52},
{n:"Viper's Den",ch:2,m:1.9,isMiniBoss:true,fs:4,w:[['weaver','thorn'],['beetle','weaver'],['viper']],x:28},
{n:'Amber Falls',ch:2,m:2,fs:2,w:[['beetle','thorn','beetle'],['weaver','wraith','weaver']],x:60},
{n:'Rotwood',ch:2,m:2.05,fs:2,w:[['thorn','thorn','thorn'],['beetle','weaver','troll']],x:82},
{n:'Elder Grove',ch:2,m:2.02,fs:2,w:[['weaver','beetle','weaver'],['thorn','shard','thorn']],x:54},
{n:'Heartroot Gate',ch:2,m:2.08,fs:2,w:[['beetle','weaver','beetle'],['thorn','weaver','thorn']],x:26},
{n:"Treant's Heart",ch:2,m:2.25,isBoss:true,fs:6,w:[['thorn','weaver'],['beetle','thorn','weaver'],['treant']],x:50}
];
const CHAPTERS=[{n:'Ashen Vale',a:0,b:15,goal:'Climb to the Wyrm',bg:0,g0:80,gk:15},{n:'Frostfang Peaks',a:15,b:30,goal:'Climb to the Rime Lich',frost:1,bg:1,g0:320,gk:15},{n:'Thornwild',a:30,b:45,goal:'Reach the Elder Treant',jungle:1,bg:3,g0:560,gk:30}];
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
const TIER={surge:4,bonus:6,shock:8};
export {BEATS,CHAPTERS,COL,COLS,DARK,ELEMENTS,FOES,HEROES,HERO_IDS,LIGHT,MOVES,NAME,NH,POWER,RCOL,ROLE,ROWS,STAGES,STAGE_IDS,TEAM_SIZE,TIER,TPOOL,TUNING,asPct};
