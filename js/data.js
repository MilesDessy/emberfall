const COLS=7,ROWS=6,TURN_MS=10000,EVO_GOLD=500,EVO_SHARDS=5;
const COL=['#ff5a3c','#3d8bff','#3cc46a','#ffd23f','#a45cf0'];
const NAME=['Fire','Water','Nature','Light','Dark'];
const HEROES=[
{n:'Brann',t:'Ember Knight',e:0,atk:130,hp:950,k:'strike',sp:'Blazing Strike',px:[5,7],d:p=>`${p}× damage to the target`},
{n:'Mira',t:'Tide Mage',e:1,atk:110,hp:700,k:'wave',sp:'Tidal Wave',px:[2.5,3.5],d:p=>`${p}× damage to every enemy`},
{n:'Thorn',t:'Grove Warden',e:2,atk:100,hp:1050,k:'heal',sp:'Regrowth',px:[.35,.5],d:p=>`Heals the team for ${Math.round(p*100)}%`},
{n:'Solene',t:'Dawn Cleric',e:3,atk:95,hp:800,k:'seal',sp:'Sun Seal',px:[2,3],d:p=>`Delays every enemy attack by ${p} turns`},
{n:'Vex',t:'Shade Rogue',e:4,atk:125,hp:750,k:'night',sp:'Night Harvest',px:[8,12],d:p=>`Turns ${p} random gems into Dark gems`},
{n:'Kael',t:'Pyre Herald',e:0,atk:135,hp:850,k:'rally',sp:'Warcry',px:[1.5,1.8],cost:10,d:p=>`Team damage ×${p} for your next 2 moves`},
{n:'Isolde',t:'Frost Oracle',e:1,atk:105,hp:750,k:'shatter',sp:'Glacier Shatter',px:[1,2],cost:15,d:p=>p>1?'Shatters every gem of the 2 most common colors':'Shatters every gem of the most common color'},
{n:'Aurelia',t:'Sun Paladin',e:3,atk:90,hp:1150,k:'aegis',sp:'Aegis',px:[.5,.7],cost:20,d:p=>`Blocks ${Math.round(p*100)}% of enemy damage for 2 turns`},
{n:'Morrow',t:'Grave Reaper',e:4,atk:140,hp:700,k:'reap',sp:'Reap',px:[4,6],cost:25,d:p=>`${p}× damage to the weakest enemy, doubled below 30% health`}
];
const FOES={
goblin:{n:'Bog Goblin',e:2,hp:1500,atk:320,cd:2},
imp:{n:'Cinder Imp',e:0,hp:1300,atk:360,cd:2},
wisp:{n:'Mire Wisp',e:1,hp:1600,atk:300,cd:2},
golem:{n:'Rune Golem',e:3,hp:2400,atk:400,cd:3},
wolf:{n:'Dusk Wolf',e:4,hp:2200,atk:460,cd:3},
wyrm:{n:'Ashen Wyrm',e:0,hp:9000,atk:780,cd:3,boss:1},
troll:{n:'Frost Troll',e:1,hp:2900,atk:430,cd:3,regen:.06,tr:'regenerates'},
shard:{n:'Shardling',e:3,hp:1700,atk:360,cd:2,frz:2,tr:'freezes gems'},
wraith:{n:'Hollow Wraith',e:4,hp:2000,atk:540,cd:3,tr:'hits hard'},
lich:{n:'Rime Lich',e:1,hp:11000,atk:720,cd:2,boss:1,pat:['bolt','freeze','nova'],tr:'Freeze, then Glacial Nova'},
ogre:{is:.86,n:'Cinder Ogre',e:0,hp:10500,atk:700,cd:2,boss:1,pat:['smash','smash','erupt'],tr:'Eruption every third move'},
witch:{is:.86,n:'Ash Witch',e:4,hp:10000,atk:740,cd:2,boss:1,pat:['hex','drain'],tr:'drains your health'},
yeti:{is:.86,n:'Frost Yeti',e:1,hp:11000,atk:740,cd:2,boss:1,pat:['smash','freeze','smash'],tr:'Freeze'},
knight:{is:.86,n:'Glacier Knight',e:3,hp:10000,atk:720,cd:2,boss:1,pat:['smash','guard','cleave'],tr:'Ice Guard, then Glacial Cleave'},
thorn:{n:'Thornling',e:2,hp:2200,atk:440,cd:2,tangle:2,tr:'tangles gems'},
weaver:{is:.78,n:'Venom Weaver',e:4,hp:2100,atk:480,cd:3,poison:.35,tr:'poisons'},
beetle:{n:'Sunshell Beetle',e:3,hp:3400,atk:380,cd:3,mend:.08,tr:'heals allies'},
bloom:{is:.74,n:'Corpse Bloom',e:2,hp:8000,atk:600,cd:2,boss:1,pat:['bite','spores','roots'],tr:'Spores and roots'},
viper:{is:.8,n:'Nightfang Viper',e:4,hp:7600,atk:700,cd:2,boss:1,pat:['bite','bite','venom'],tr:'Venom Strike'},
treant:{is:.7,n:'Elder Treant',e:2,hp:14000,atk:760,cd:2,boss:1,pat:['slam','roots','quake','spores'],tr:'Roots, Earthquake, spores'}
};
const MOVE={smash:'Crushing Blow',erupt:'Eruption',hex:'Hex Bolt',drain:'Life Drain',guard:'Ice Guard',cleave:'Glacial Cleave',bolt:'Frost Bolt',freeze:'Freeze',nova:'Glacial Nova',bite:'Bite',spores:'Spore Cloud',roots:'Strangling Roots',venom:'Venom Strike',slam:'Branch Slam',quake:'Earthquake'};
const STAGES=[
{n:'Mossy Trail',m:.55,w:[['goblin'],['goblin','goblin']],x:50},
{n:'Cinder Path',m:.6,w:[['imp'],['imp','goblin']],x:24},
{n:'Misty Ford',m:.65,w:[['wisp','wisp'],['wisp','imp']],x:58},
{n:'Old Watchtower',m:.7,w:[['golem'],['goblin','golem']],x:80},
{n:"Brute's Hollow",m:.72,mini:1,fs:2,w:[['goblin','imp'],['ogre']],x:50},
{n:'Duskwood',m:.76,w:[['wolf'],['wolf','wolf']],x:22},
{n:'Sunken Shrine',m:.8,w:[['wisp','wisp','wisp'],['golem','wolf']],x:50},
{n:'Ember Gate',m:.84,w:[['imp','imp'],['wolf','golem','imp']],x:78},
{n:'Scorched Steps',m:.88,w:[['imp','goblin','imp'],['golem','wolf']],x:52},
{n:"Witch's Pyre",m:.88,mini:1,fs:2,w:[['wolf','imp'],['wisp','golem'],['witch']],x:28},
{n:'Ashfall Ridge',m:.92,w:[['golem','imp'],['wolf','wolf','imp']],x:60},
{n:'Smoldering Bridge',m:.95,w:[['wisp','imp','wisp'],['goblin','golem','goblin']],x:82},
{n:'Cinder Keep',m:.98,w:[['golem','golem'],['imp','wolf','imp']],x:54},
{n:'Obsidian Stair',m:1,w:[['wolf','imp','wolf'],['golem','wisp','golem']],x:26},
{n:"Wyrm's Lair",m:1.05,boss:1,w:[['goblin','imp'],['wisp','wolf','goblin'],['wyrm']],x:50},
{n:'Frozen Pass',ch:1,m:1.2,fs:2,w:[['shard','wisp'],['troll']],x:50},
{n:'Rimewood',ch:1,m:1.24,fs:2,w:[['wolf','shard'],['wraith','wolf']],x:26},
{n:'Hollow Cairn',ch:1,m:1.28,fs:2,w:[['wraith'],['shard','wraith','shard']],x:60},
{n:'Glacier Steps',ch:1,m:1.32,fs:2,w:[['troll','shard'],['golem','troll']],x:80},
{n:'Yeti Cavern',ch:1,m:1.3,mini:1,fs:3,w:[['shard','wisp'],['yeti']],x:50},
{n:'Moonlit Tarn',ch:1,m:1.38,fs:2,w:[['wisp','wisp','shard'],['wraith','troll']],x:22},
{n:'Bone Chapel',ch:1,m:1.42,fs:2,w:[['wraith','wraith'],['shard','troll','wolf'],['wraith','golem']],x:50},
{n:'Shiver Gate',ch:1,m:1.46,fs:2,w:[['troll','troll'],['wraith','shard','wraith']],x:78},
{n:'Whiteout Trail',ch:1,m:1.5,fs:2,w:[['troll','wisp'],['shard','wraith','shard']],x:52},
{n:"Knight's Vigil",ch:1,m:1.48,mini:1,fs:3,w:[['wraith','shard'],['troll','wisp'],['knight']],x:28},
{n:'Frozen Bastion',ch:1,m:1.55,fs:2,w:[['troll','shard'],['wraith','troll','wisp']],x:60},
{n:'Hailstone Ridge',ch:1,m:1.6,fs:2,w:[['shard','shard','shard'],['troll','wraith']],x:82},
{n:'Crystal Vault',ch:1,m:1.64,fs:2,w:[['wraith','wisp','wraith'],['troll','shard','golem']],x:54},
{n:'Rimebound Stair',ch:1,m:1.68,fs:2,w:[['troll','wraith','troll'],['shard','wraith','shard']],x:26},
{n:"Lich's Throne",ch:1,m:1.75,boss:1,fs:5,w:[['shard','wraith'],['troll','shard','wraith'],['lich']],x:50},
{n:'Tangled Path',ch:2,m:1.6,fs:2,w:[['thorn','wolf'],['thorn','shard']],x:50},
{n:'Fernhollow',ch:2,m:1.65,fs:2,w:[['weaver','thorn'],['troll','thorn']],x:24},
{n:'Canopy Bridge',ch:2,m:1.7,fs:2,w:[['beetle','thorn'],['weaver','weaver']],x:56},
{n:'Mossy Shrine',ch:2,m:1.75,fs:2,w:[['thorn','beetle','thorn'],['weaver','golem']],x:80},
{n:'Bloom Grotto',ch:2,m:1.7,mini:1,fs:4,w:[['thorn','weaver'],['bloom']],x:50},
{n:'Glowcap Marsh',ch:2,m:1.8,fs:2,w:[['weaver','beetle'],['thorn','thorn','wraith']],x:22},
{n:'Vine Ruins',ch:2,m:1.85,fs:2,w:[['beetle','beetle'],['weaver','thorn','weaver']],x:50},
{n:'Sunken Idol',ch:2,m:1.9,fs:2,w:[['thorn','troll','thorn'],['beetle','wraith']],x:78},
{n:'Strangler Fig',ch:2,m:1.95,fs:2,w:[['weaver','thorn','beetle'],['weaver','weaver']],x:52},
{n:"Viper's Den",ch:2,m:1.9,mini:1,fs:4,w:[['weaver','thorn'],['beetle','weaver'],['viper']],x:28},
{n:'Amber Falls',ch:2,m:2,fs:2,w:[['beetle','thorn','beetle'],['weaver','wraith','weaver']],x:60},
{n:'Rotwood',ch:2,m:2.05,fs:2,w:[['thorn','thorn','thorn'],['beetle','weaver','troll']],x:82},
{n:'Elder Grove',ch:2,m:2.02,fs:2,w:[['weaver','beetle','weaver'],['thorn','shard','thorn']],x:54},
{n:'Heartroot Gate',ch:2,m:2.08,fs:2,w:[['beetle','weaver','beetle'],['thorn','weaver','thorn']],x:26},
{n:"Treant's Heart",ch:2,m:2.25,boss:1,fs:6,w:[['thorn','weaver'],['beetle','thorn','weaver'],['treant']],x:50}
];
const CHAPTERS=[{n:'Ashen Vale',a:0,b:15,goal:'Climb to the Wyrm',bg:0,g0:80,gk:15},{n:'Frostfang Peaks',a:15,b:30,goal:'Climb to the Rime Lich',frost:1,bg:1,g0:320,gk:15},{n:'Thornwild',a:30,b:45,goal:'Reach the Elder Treant',jungle:1,bg:3,g0:560,gk:30}];
const NH=HEROES.length;
const ROLE={strike:'Damage',wave:'Damage',night:'Damage',reap:'Damage',heal:'Healer',seal:'Control',shatter:'Control',rally:'Support',aegis:'Support'};
const RCOL={Damage:'#ff9a6a',Healer:'#7dffaa',Control:'#9fdcff',Support:'#ffd86b'};
const TPOOL=['goblin','imp','wisp','golem','wolf','troll','shard','wraith','thorn','weaver','beetle'];
const TIER={surge:4,bonus:6,shock:8},FEV_PER=8;
export {CHAPTERS,COL,COLS,EVO_GOLD,EVO_SHARDS,FEV_PER,FOES,HEROES,MOVE,NAME,NH,RCOL,ROLE,ROWS,STAGES,TIER,TPOOL,TURN_MS};
