import {CHAPTERS,COL,COLS,EVO_GOLD,EVO_SHARDS,FEV_PER,FOES,HEROES,MOVE,NAME,NH,RCOL,ROWS,STAGES,TIER,TURN_MS} from './data.js';
import {$,SPEED,rnd,setSpeed,sleep} from './util.js';
import {adv,avgAdv,avgHurt,beatBy,cfgFoes,chUnlocked,findMatches,goalFoes,hasMove,heroAtk,heroHp,maxLv,msGold,msShards,newBoard,own,planAll,planOne,reward,role,rollChest,spDesc,stageCfg,stageGold,stageShards,suggest,towerCfg,towerOpen,unlocked,upCost} from './rules.js';
import {loadLocal,persist,save,setSave} from './save.js';
import {CHEST_SVG,COIN,LOCK,SHARD,TOWERART,foeURL,gemImg,gemURL,heroPortrait,stageLook,star,warm} from './art.js';
const boardEl=$('board'),wrapEl=$('wrap'),foesEl=$('foes'),teamEl=$('team'),infoEl=$('info');
const mainEl=$('main');
let S=null;
let gemEl=[],cell=50,sel=-1,st=null,tStart=0,wasReady=[0,0,0,0,0];
let screen='';
const foeTxt=k=>`${FOES[k].n} (${NAME[FOES[k].e]}${FOES[k].tr?', '+FOES[k].tr:''})`;
function updCur(){$('goldv').innerHTML=COIN+save.gold;$('shardv').innerHTML=SHARD+save.shards;$('goldv').setAttribute('aria-label',save.gold+' gold, tap for where to earn more');$('shardv').setAttribute('aria-label',save.shards+' shards, tap for where to earn more');}

function show(s){
  const prev=screen;screen=s;
  $('home').hidden=s==='battle';$('app').hidden=s!=='battle';
  if(s==='battle'){scrollTo(0,0);return;}
  document.querySelectorAll('#nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===s)));
  updCur();
  if(s==='map')renderMap(prev==='map');
  else if(s==='heroes'){renderHeroes();if(prev!=='heroes')mainEl.scrollTop=0;}
  else{renderTower();if(prev!=='tower')mainEl.scrollTop=0;}
}
function renderMap(keep){
  const prevTop=mainEl.scrollTop;
  if(!chUnlocked(save,save.ch))save.ch=0;
  const C=CHAPTERS[save.ch],fr=C.frost,jg=C.jungle,idx=[];for(let i=C.a;i<C.b;i++)idx.push(i);
  const top=72,steps=idx.map((i,k)=>k?(STAGES[i].boss||STAGES[i].mini?178:120):0),span=steps.reduce((a,b)=>a+b,0),H=top*2+span;
  const ys=[];idx.forEach((i,k)=>ys.push(k?ys[k-1]-steps[k]:H-top));
  const y=k=>ys[k];
  const next=idx.find(i=>unlocked(save,i)&&save.stages[i].c===0)??-1;
  const done=save.stages[C.b-1].c>0;
  const lastDone=idx.reduce((m,i,k)=>save.stages[i].c?k:m,-1);
  const pts=idx.map((i,k)=>`${STAGES[i].x},${y(k)}`);
  mainEl.innerHTML=`<div class="chtabs">${CHAPTERS.map((c,k)=>{const ok=chUnlocked(save,k);return `<button data-ch="${k}" aria-pressed="${k===save.ch}"${ok?'':' disabled'}><small>Chapter ${k+1}</small><b>${c.n}</b>${ok?'':`<small>Beat ${k?CHAPTERS[k-1].n:''} first</small>`}</button>`;}).join('')}</div>
<div class="chap"><div><h2${fr?' style="color:#bfe8ff"':jg?' style="color:#c8f58a"':''}>${C.n}</h2><p>${done?'Chapter cleared. Replay stages for gold and shards.':`Chapter ${save.ch+1} · ${C.goal}`}</p></div><button class="btn alt" id="help">How to play</button></div>
<div id="mapwrap" class="panel${fr?' frost':jg?' jungle':''}" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${fr?'#2a3a5a':jg?'#2a4a2a':'#4a2636'}" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>${lastDone>=0?`<polyline points="${pts.slice(0,lastDone+2).join(' ')}" fill="none" stroke="${fr?'#9fdcff':jg?'#8ad13a':'#e6ae42'}" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`:''}</svg>
${idx.map((i,k)=>{const s=STAGES[i],sv=save.stages[i],lk=!unlocked(save,i),last=s.w[s.w.length-1],ico=s.boss||s.mini?last[last.length-1]:s.w[0][0];const icon=lk?LOCK:`<img src="${foeURL(ico)}" alt=""${FOES[ico].is?` style="width:${FOES[ico].is*100}%;height:${FOES[ico].is*100}%"`:''}>`;
return `<button class="node${s.boss||s.mini?' boss':''}${lk?' lock':''}${sv.c?' done':''}${i===next?' next':''}" data-i="${i}" style="left:${s.x}%;top:${y(k)}px" aria-label="Stage ${k+1}, ${s.n}${lk?', locked':`, ${sv.s} stars`}"${lk?' aria-disabled="true"':''}>${i===next?'<span class="halo"></span>':''}<span class="disc">${icon}</span><span class="lbl">${k+1}. ${s.n}</span><span class="stars">${[0,1,2].map(q=>star(q<sv.s)).join('')}</span></button>`;}).join('')}</div>`;
  if(keep){mainEl.scrollTop=prevTop;return;}
  const tgt=mainEl.querySelector('.node.next')||mainEl.querySelector('.node');
  if(tgt)requestAnimationFrame(()=>{mainEl.scrollTop=Math.max(0,tgt.offsetTop+mainEl.querySelector('#mapwrap').offsetTop-mainEl.clientHeight/2);});
}

/* ---------- roles, team summary, recruit advice ---------- */
function elemChart(){
  const g=(e,x,y)=>`<image href="${gemURL(e)}" x="${x-27}" y="${y-27}" width="54" height="54"/><text class="nmx" x="${x}" y="${y+38}" text-anchor="middle">${NAME[e]}</text>`;
  const ar=(x1,y1,x2,y2,lx,ly)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffcf6b" stroke-width="2.5" marker-end="url(#ah)"/><text x="${lx}" y="${ly}" text-anchor="middle">×1.5</text>`;
  return `<svg class="ech" viewBox="0 0 300 308" role="img" aria-label="Fire beats Nature, Nature beats Water, Water beats Fire. Light and Dark beat each other.">
<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="#ffcf6b"/></marker></defs>
${g(0,150,34)}${g(2,250,176)}${g(1,50,176)}
${ar(178,58,232,138,222,88)}${ar(214,184,88,184,150,174)}${ar(66,138,120,58,76,88)}
${g(3,70,262)}${g(4,230,262)}
<line x1="104" y1="262" x2="196" y2="262" stroke="#ffcf6b" stroke-width="2.5" marker-start="url(#ah)" marker-end="url(#ah)"/><text x="150" y="252" text-anchor="middle">×1.5 both ways</text>
</svg><p>An arrow means that color hits the next one <b>×1.5</b>. Against the arrow it only hits <b>×0.75</b>.</p><p class="note">Heroes attack with gems of their own color, so a Nature hero is strong against Water enemies. The small gem badge on each enemy shows the color that beats it.</p>`;
}
const roleTag=i=>`<span class="role" style="color:${RCOL[role(i)]}">${role(i)}</span>`;
const names=a=>a.length<3?a.join(' and '):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function teamSummary(team,keys){
  const roles={},cov=[0,0,0,0,0],tips=[];
  team.forEach(i=>{roles[role(i)]=(roles[role(i)]||0)+1;cov[HEROES[i].e]++;});
  const full=team.length===5,els=keys.flatMap(k=>FOES[k].boss?[k,k,k]:[k]).map(k=>FOES[k].e);
  if(full){
    const strong=team.filter(i=>avgAdv(i,els)>=1.15),weak=team.filter(i=>avgAdv(i,els)<=.9);
    if(strong.length)tips.push(['good',`Strong here: ${names(strong.map(i=>HEROES[i].n))}`]);
    else{const best=[0,1,2,3,4].filter(a=>els.reduce((s,e)=>s+adv(a,e),0)/els.length>=1.15);if(best.length)tips.push(['warn',`Nobody has the advantage here. ${names(best.map(e=>NAME[e]))} heroes would hit harder.`]);}
    if(weak.length)tips.push(['warn',`Weak here: ${names(weak.map(i=>HEROES[i].n))}`]);
    if(!roles.Healer)tips.push(['warn','No healer. Only Light gems will restore health.']);
    const idle=[0,1,2,3,4].filter(e=>!cov[e]);
    if(idle.length)tips.push(['warn',`${names(idle.map(e=>NAME[e]))} gems won't attack: no hero of that color.`]);
  }
  return `<div class="tcov">${[0,1,2,3,4].map(e=>`<span class="${cov[e]?'':'off'}" aria-label="${cov[e]} ${NAME[e]}"><i style="background:${COL[e]}"></i>${cov[e]}</span>`).join('')}<span class="troles">${['Damage','Healer','Control','Support'].filter(r=>roles[r]).map(r=>`${roles[r]} ${r}`).join(' · ')||'Pick 5 heroes'}</span></div>${tips.slice(0,3).map(([c,t])=>`<p class="${c}">${t}</p>`).join('')}`;
}
function advise(){
  const cand=HEROES.map((_,i)=>i).filter(i=>!own(save,i));if(!cand.length)return null;
  const g=goalFoes(save),els=g.keys.map(k=>FOES[k].e),have=new Set(HEROES.map((_,i)=>i).filter(i=>own(save,i)).map(role));
  const sc=i=>(HEROES[i].atk+HEROES[i].hp*.12)*avgAdv(i,els)/avgHurt(i,els)*(have.has(role(i))?1:1.35);
  const i=cand.sort((a,b)=>sc(b)-sc(a))[0],H=HEROES[i],r=[];
  if(avgAdv(i,els)>=1.1){const beat=[...new Set(els)].filter(e=>adv(H.e,e)>1).map(e=>NAME[e]);r.push(`strong against the ${names(beat)} enemies in ${g.name}`);}
  if(!have.has(role(i)))r.push(`your first ${role(i)} hero`);
  if(!r.length)r.push(`the best overall fit for ${g.name}`);
  return {i,why:`<b>${H.n}</b>: ${r.join(', and ')}. ${H.sp}: ${spDesc(i,0)}.`};
}

/* ---------- pre-battle card with team picker ---------- */
let pickT=[],pickCfg=null;
function pickHTML(){
  const ids=HEROES.map((_,i)=>i).filter(i=>own(save,i));
  return `<div class="pick"><div class="pickh"><b>Choose 5 heroes</b><span class="cnt" id="pcnt"></span><button class="mini" id="psug" type="button">Suggest</button></div><div class="pgrid">${ids.map(i=>`<button class="ph" data-h="${i}" type="button" aria-pressed="false" aria-label="${HEROES[i].n}, ${NAME[HEROES[i].e]}, ${role(i)}">${heroPortrait(i,save.heroes[i].ev)}<i style="background:${COL[HEROES[i].e]}"></i><span class="no"></span>${HEROES[i].n}</button>`).join('')}</div><div class="tsum" id="tsum"></div>${ids.length<NH?'<p class="note" style="margin-top:6px">Recruit more heroes with shards on the Heroes screen.</p>':''}</div>`;
}
function updPick(){
  document.querySelectorAll('.ph').forEach(b=>{const i=+b.dataset.h,k=pickT.indexOf(i);b.classList.toggle('on',k>=0);b.setAttribute('aria-pressed',String(k>=0));b.querySelector('.no').textContent=k>=0?k+1:'';});
  const c=$('pcnt');if(c)c.textContent=`${pickT.length}/5`;
  const f=$('fight');if(f)f.disabled=pickT.length!==5;
  const t=$('tsum');if(t&&pickCfg)t.innerHTML=teamSummary(pickT,cfgFoes(pickCfg));
}
function preCard(cfg){
  pickCfg=cfg;
  pickT=save.team.filter(i=>own(save,i)).slice(0,5);
  for(let i=0;pickT.length<5&&i<NH;i++)if(own(save,i)&&!pickT.includes(i))pickT.push(i);
  const foes=[...new Set(cfgFoes(cfg))];
  let head;
  if(cfg.mode==='stage'){
    const i=cfg.stage,s=STAGES[i],C=CHAPTERS[s.ch|0],sv=save.stages[i],first=sv.c===0;
    head=`<h2>${s.n}</h2><p>${C.n} · Stage ${i-C.a+1} · ${s.w.length} waves</p>
<div class="preview">${foes.map(k=>`<img src="${foeURL(k)}" alt="${FOES[k].n}">`).join('')}</div>
<p>${foes.map(foeTxt).join(', ')}</p>
<div class="rw"><span>${COIN}${stageGold(i)*(first?2:1)}</span>${first?`<span>${SHARD}${stageShards(i)}</span>`:''}</div>
<p class="note">${first?'First clear pays double gold and shards.':'Replays pay gold and sometimes a shard.'} Finish with 60% health for 3 stars.</p>
<div class="stars" style="gap:4px">${[0,1,2].map(k=>star(k<sv.s)).join('')}</div>`;
  }else{
    head=`<h2>Endless Tower</h2><p>Starting at floor ${cfg.floor}. Your team stays the same for the whole climb.</p>
<div class="preview">${foes.map(k=>`<img src="${foeURL(k)}" alt="${FOES[k].n}">`).join('')}</div>
<p>Floor ${cfg.floor}: ${foes.map(foeTxt).join(', ')}</p>`;
  }
  card(head+pickHTML()+`<button class="btn" id="fight">${cfg.mode==='tower'?'Enter the tower':'Fight'}</button><button class="btn alt" id="close">Back</button>`);
  updPick();
  $('fight').onclick=()=>{
    if(pickT.length!==5)return;
    save.team=pickT.slice();persist();hideOv();
    if(cfg.mode==='tower')startTower(cfg.floor);else startBattle(stageCfg(cfg.stage));
  };
  $('close').onclick=hideOv;
}
/* ---------- heroes screen ---------- */
function allBtn(){
  const p=planAll(save);
  if(p.n)return `<div class="allbox panel"><button class="btn" id="upall">Level up all · +${p.n} level${p.n>1?'s':''} · ${COIN}${p.spent}</button><div class="need">Spreads your gold over your team first, then your other heroes, lowest level first. Evolutions stay manual.</div></div>`;
  const left=save.heroes.some((h,i)=>own(save,i)&&h.lv<maxLv(save,i));
  return `<div class="allbox panel"><button class="btn" disabled>Level up all</button><div class="need">${left?'Not enough gold for another level yet.':'Every hero is at max level. Evolve them to go further.'}</div></div>`;
}
function renderHeroes(){
  const n=HEROES.filter((_,i)=>own(save,i)).length,ad=advise();
  let adv1='';
  if(ad){const H=HEROES[ad.i],ok=save.shards>=H.cost;adv1=`<div class="advp panel">${heroPortrait(ad.i,0)}<div><h3>RECRUIT ADVICE</h3><p>${ad.why}</p><div class="need">${ok?`You have enough shards: recruit ${H.n} below for ${H.cost}.`:`${H.cost-save.shards} more shards to go. Shards come from first clears, 3-star clears and tower milestones.`}</div></div></div>`;}
  mainEl.innerHTML=`<div class="hhead"><h2>Heroes · ${n} of ${NH}</h2>Level up with gold. At level 10, evolve a hero with ${EVO_SHARDS} shards and ${EVO_GOLD} gold into their Ultimate form: stronger stats, a stronger special and 10 more levels. Recruit new heroes with shards won in battle.</div>${adv1}${allBtn()}`+
  HEROES.map((h,i)=>{
    const sv=save.heroes[i],mx=maxLv(save,i);
    if(!sv.own){
      const ok=save.shards>=h.cost;
      const rec=ad&&ad.i===i;
      return `<div class="hc panel lockd${rec?' rec':''}">${heroPortrait(i,0)}<div><h3>${h.n}${rec?'<span class="recb">RECOMMENDED</span>':'<span class="lk">NOT RECRUITED</span>'}</h3><div class="sub">${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span> · ${roleTag(i)}</div><div class="stats"><span>Attack ${h.atk}</span><span>Health ${h.hp}</span></div><div class="spd"><b>${h.sp}:</b> ${spDesc(i,0)}</div><button class="btn" data-rec="${i}"${ok?'':' disabled'}>Recruit · ${SHARD}${h.cost}</button>${ok?'':`<div class="need">Need ${h.cost-save.shards} more shards</div>`}</div></div>`;
    }
    let act='';
    if(sv.lv<mx){const c=upCost(sv.lv),pm=planOne(save,i);act=`<button class="btn" data-up="${i}"${save.gold<c?' disabled':''}>Level up · ${COIN}${c}</button>${pm.n>=2?`<button class="btn alt mx" data-max="${i}">Max · +${pm.n} levels · ${COIN}${pm.c}</button>`:''}${save.gold<c?`<div class="need">Need ${c-save.gold} more gold</div>`:''}`;}
    else if(!sv.ev){const ok=save.gold>=EVO_GOLD&&save.shards>=EVO_SHARDS;act=`<button class="btn" data-evo="${i}"${ok?'':' disabled'}>Evolve · ${SHARD}${EVO_SHARDS} + ${COIN}${EVO_GOLD}</button>${ok?'':`<div class="need">Need ${[save.shards<EVO_SHARDS?`${EVO_SHARDS-save.shards} more shards`:'',save.gold<EVO_GOLD?`${EVO_GOLD-save.gold} more gold`:''].filter(Boolean).join(' and ')}</div>`}`;}
    else act='<button class="btn" disabled>Max level</button>';
    return `<div class="hc panel${sv.ev?' ev':''}">${heroPortrait(i,sv.ev)}<div><h3>${h.n}${sv.ev?'<span class="badge">ULTIMATE</span>':''}</h3><div class="sub">${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span> · ${roleTag(i)} · Level ${sv.lv} of ${mx}${save.team.includes(i)?' · In team':''}</div><div class="stats"><span>Attack ${heroAtk(save,i)}</span><span>Health ${heroHp(save,i)}</span></div><div class="spd"><b>${h.sp}:</b> ${spDesc(i,sv.ev)}${!sv.ev?` (Ultimate: ${spDesc(i,1).replace(/^./,c=>c.toLowerCase())})`:''}</div>${act}</div></div>`;
  }).join('');
}

/* ---------- tower ---------- */
function startTower(n){save.tower.runs=(save.tower.runs|0)+1;persist();startBattle(towerCfg(n));}
function renderTower(){
  const t=save.tower;
  if(!towerOpen(save)){
    mainEl.innerHTML=`<div class="hhead"><h2>Endless Tower</h2>Floors that never end, each one stronger than the last.</div><div class="tw panel"><div class="tart">${TOWERART}</div><h3>Locked</h3><p>Defeat the Ashen Wyrm at the end of Chapter 1 to open the tower.</p></div>`;
    return;
  }
  const cp=t.best>=5?Math.floor(t.best/5)*5+1:0;
  const rows=[];for(let f=Math.max(5,Math.floor(t.ms/5)*5-5);rows.length<6;f+=5)rows.push(f);
  mainEl.innerHTML=`<div class="hhead"><h2>Endless Tower</h2>Each floor is one fight, and every floor is stronger than the last. Health and special charges carry over, with a short rest between floors. Every 5th floor has a boss and pays a reward.</div>
<div class="tw panel"><div class="tart">${TOWERART}</div><p>Best floor</p><div class="tbig">${t.best}</div><p>${t.runs|0} climb${(t.runs|0)===1?'':'s'} so far</p>
<button class="btn" data-f="1">Start at floor 1</button>${cp>1?`<button class="btn alt" data-f="${cp}">Start at checkpoint · floor ${cp}</button>`:''}
<button class="tgl" data-auto type="button" aria-pressed="${t.auto?'true':'false'}"><span><b>Auto-climb</b><br><small>${t.auto?'The next floor starts 3 seconds after each win':'Stop after each floor and choose to climb or leave'}</small></span><i>${t.auto?'On':'Off'}</i></button></div>
<div class="tw panel"><h3>Milestones</h3><p>Every 5 floors: gold each time you reach it, plus shards the first time.</p><div class="mls">${rows.map(f=>`<div class="${f<=t.ms?'got':''}"><b>Floor ${f}</b><span>${COIN}${msGold(f)}${f>t.ms?` ${SHARD}${msShards(f)}`:' · shards claimed'}</span></div>`).join('')}</div></div>`;
}

function curHint(kind){
  const cleared=STAGES.map((_,i)=>i).filter(i=>save.stages[i].c>0),best=cleared.length?Math.max(...cleared):-1;
  if(kind==='gold'){
    card(`<h2>Gold</h2><p>You have ${COIN}${save.gold}</p><ul><li><b>Win stages.</b> A first clear pays double.</li><li><b>Replay cleared stages.</b> Later stages pay more${best>=0?`: ${STAGES[best].n} pays ${stageGold(best)} gold`:''}.</li><li><b>Endless Tower.</b> Every 5th floor pays 60 gold × the floor number, every time you reach it.</li></ul><p class="note">Spend gold on the Heroes screen: Level up, Max, Level up all, and evolving (${EVO_GOLD} gold).</p><button class="btn" id="ok">Got it</button>`);
  }else{
    const firsts=STAGES.map((_,i)=>i).filter(i=>unlocked(save,i)&&!save.stages[i].c),stars=cleared.filter(i=>save.stages[i].s<3),t=save.tower,nf=(Math.floor(t.ms/5)+1)*5,wait=[];
    if(firsts.length)wait.push(`<li><b>${firsts.reduce((a,i)=>a+stageShards(i),0)}</b> for the first clear of ${names(firsts.slice(0,3).map(i=>STAGES[i].n))}${firsts.length>3?' and more':''}</li>`);
    if(stars.length)wait.push(`<li><b>${stars.length}</b> for 3 stars on ${names(stars.slice(0,3).map(i=>STAGES[i].n))}${stars.length>3?` and ${stars.length-3} more`:''}</li>`);
    if(towerOpen(save))wait.push(`<li><b>${msShards(nf)}</b> for reaching tower floor ${nf}</li>`);
    card(`<h2>Shards</h2><p>You have ${SHARD}${save.shards}</p><ul><li><b>First clears</b> of stages: 1 in Chapter 1, 2 in Chapter 2, more for bosses.</li><li><b>3 stars</b> (finish with 60% health or more): +1 the first time.</li><li><b>Treasure chests:</b> every win opens one. It often holds a shard, and you're guaranteed one after 5 wins without.</li><li><b>Endless Tower:</b> every 5th floor, the first time you reach it, plus a chest every time.</li></ul>${wait.length?`<p><b>Waiting for you:</b></p><ul>${wait.join('')}</ul>`:''}<p class="note">Spend shards on the Heroes screen: recruiting heroes and evolving (${EVO_SHARDS} shards).</p><button class="btn" id="ok">Got it</button>`);
  }
  $('ok').onclick=hideOv;
}
const pos=i=>`translate(${(i%COLS)*cell}px,${(i/COLS|0)*cell}px)`;
function placeRC(d,r,c){d.style.transform=`translate(${c*cell}px,${r*cell}px)`;}
function place(d,i){if(d)placeRC(d,i/COLS|0,i%COLS);}
function mkGem(t,r,c){const d=document.createElement('div');d.className='gem';d.innerHTML=gemImg(t);placeRC(d,r,c);boardEl.appendChild(d);return d;}
function size(){
  if(screen!=='battle')return;
  const w=Math.min(wrapEl.clientWidth-10,464);
  cell=Math.max(30,Math.floor(w/COLS));
  const stg=$('stage'),setB=()=>{boardEl.style.width=cell*COLS+'px';boardEl.style.height=cell*ROWS+'px';};
  setB();
  let free=stg.clientHeight;
  if(free<200&&cell>48){cell=Math.max(48,cell-Math.ceil((200-free)/ROWS));setB();free=stg.clientHeight;}
  if(free<140&&cell>30){cell=Math.max(30,cell-Math.ceil((140-free)/ROWS));setB();free=stg.clientHeight;}
  const room=free-78;
  stg.style.setProperty('--bs',Math.round(Math.max(90,Math.min(196,room/.82)))+'px');
  stg.style.setProperty('--fs',Math.round(Math.max(52,Math.min(92,room-6)))+'px');
  document.documentElement.style.setProperty('--cell',cell+'px');
  boardEl.classList.add('nt');gemEl.forEach(place);boardEl.offsetHeight;boardEl.classList.remove('nt');
}
function buildGems(){
  boardEl.innerHTML='';boardEl.classList.add('nt');
  gemEl=S.board.map((t,i)=>{const d=mkGem(t,i/COLS|0,i%COLS);if(S.ice[i])d.classList.add('ice');if(S.vine[i])d.classList.add('vine');if(S.pw[i])d.classList.add('pw'+S.pw[i]);return d;});
  boardEl.offsetHeight;boardEl.classList.remove('nt');
}

/* ---------- battle ---------- */
function makeWave(){
  S.foes=S.waves[S.wave].map(k=>{const F=FOES[k],hp=Math.round(F.hp*S.m*1.35);return {k,hp,max:hp,cd:F.cd,atk:Math.round(F.atk*S.m*1.1),pi:0};});
  S.tgt=0;
}
function buildFoes(){
  foesEl.innerHTML=S.foes.map((f,i)=>{const F=FOES[f.k];return `<button aria-label="${F.n}, ${NAME[F.e]}, weak to ${NAME[beatBy(F.e)]}" class="foe${F.boss?' boss':''}${f.hp<=0?' dead':''}" data-i="${i}"><span class="cd"></span><span class="spr"><img src="${foeURL(f.k)}" alt=""><span class="wk"><img src="${gemURL(beatBy(F.e))}" alt=""></span></span><span class="nm"><i style="background:${COL[F.e]};color:${COL[F.e]}"></i><span class="nt">${F.n}</span><span class="rage"></span></span><span class="bar"><b></b></span></button>`;}).join('');
  $('wave').textContent=S.mode==='tower'?`Floor ${S.floor}`:`Wave ${S.wave+1} of ${S.waves.length}`;
  $('sname').textContent=S.name;
  updFoes();
}
function updFoes(){
  [...foesEl.children].forEach((el,i)=>{
    const f=S.foes[i],F=FOES[f.k];
    const bb=el.querySelector('.bar b'),tf=`scaleX(${(f.hp/f.max).toFixed(4)})`;if(bb.style.transform!==tf)bb.style.transform=tf;
    const mv=F.pat?F.pat[f.pi%F.pat.length]:'',lbl=mv?MOVE[mv]:'Attacks';
    const cd=el.querySelector('.cd');cd.textContent=f.cd<=1?`${lbl} next turn`:`${lbl} in ${f.cd}`;cd.classList.toggle('now',f.cd<=1);
    el.querySelector('.rage').textContent=f.hp>0&&f.gd>0?'GUARD':F.boss&&f.hp>0&&f.hp<f.max/2?'ENRAGED':'';
    el.classList.toggle('tgt',i===S.tgt&&f.hp>0);
    el.classList.toggle('dead',f.hp<=0);
  });
}
function renderTeam(){
  if(!teamEl.children.length){
    teamEl.innerHTML=S.team.map((h,s)=>{const H=HEROES[h];return `<button class="hero panel" data-i="${s}" aria-label="${H.n}, ${H.sp}"><span class="rdy" aria-hidden="true">READY</span>${heroPortrait(h,S.ev[s])}<span class="ch"><b style="background:linear-gradient(90deg,${COL[H.e]},#fff);color:${COL[H.e]}"></b></span></button>`;}).join('');
  }
  let fresh=-1;
  [...teamEl.children].forEach((el,s)=>{
    if(!el.classList.contains('hero'))return;
    const H=HEROES[S.team[s]],r=S.ch[s]>=100;
    el.querySelector('.ch b').style.width=S.ch[s]+'%';
    el.classList.toggle('ready',r);
    el.setAttribute('aria-label',`${H.n}, ${H.sp}${r?', ready, tap to use':''}`);
    if(r&&!wasReady[s])fresh=s;
    wasReady[s]=r?1:0;
  });
  if(fresh>=0)skillReady(fresh);
}
let spMsg=0;
function setSpMsg(v){spMsg=v;}
function infoLine(...parts){const sp=document.createElement('span');sp.append(...parts);infoEl.append(sp);}
function readyMsg(s){
  const H=HEROES[S.team[s]];
  infoEl.innerHTML='';const b=document.createElement('b');b.textContent=`${H.sp} is ready!`;infoLine(b,` Tap ${H.n} to use it.`);infoEl.classList.add('hot');
}
function skillReady(s){
  const H=HEROES[S.team[s]];
  readyMsg(s);
  try{navigator.vibrate&&navigator.vibrate([25,40,25]);}catch(_){}
  if(!save.tipSkill){
    const old=$('coach');if(old)old.remove();
    const c=document.createElement('div');c.id='coach';c.textContent=`Tap ${H.n} to unleash ${H.sp}`;
    c.style.left='50%';teamEl.appendChild(c);
    const hr=teamEl.children[s].getBoundingClientRect(),br=c.getBoundingClientRect();c.style.setProperty('--ax',(hr.left+hr.width/2-br.left)+'px');
  }
}
function updHp(){
  $('hpbar').firstElementChild.style.transform=`scaleX(${(S.hp/S.maxHp).toFixed(4)})`;
  $('hptxt').textContent=`${S.hp} / ${S.maxHp}`;
}
let lastBuffs='';
function updBuffs(){const b=S.buf,p=[],fv=S.fever;p.push(fv.t>0?`<span class="fv on"><em>FEVER ${fv.t}</em></span>`:`<span class="fv"><b style="transform:scaleX(${fv.m/100})"></b><em>FEVER</em></span>`);$('wrap').classList.toggle('fever',fv.t>0);if(b.aegis>0)p.push(`<span class="ag">AEGIS ${b.aegis}</span>`);if(S.poison.t>0)p.push(`<span class="ps">POISON ${S.poison.t}</span>`);if(b.rally>0)p.push(`<span class="rl">WARCRY ${b.rally}</span>`);const h=p.join('');if(h!==lastBuffs){lastBuffs=h;$('buffs').innerHTML=h;}}
const rallyM=()=>S.buf.rally>0?S.buf.rm:1;
const feverM=()=>S.fever.t>0?1.5:1;
async function comboRewards(combo,move){
  const cb=$('combo'),got=[];
  if(combo>=TIER.surge){for(let s=0;s<5;s++)S.ch[s]=Math.min(100,S.ch[s]+12);got.push('Surge');renderTeam();}
  if(combo>=TIER.shock&&S.foes.some(f=>f.hp>0)){
    got.push('Shockwave');banner('Shockwave!','#ffe9b0');
    const d=Math.round(S.atk.reduce((a,b)=>a+b,0)*.6*(1+.15*(combo-TIER.shock))*rallyM()*feverM());
    S.foes.forEach((f,i)=>{if(f.hp>0)float(foesEl.children[i],wound(f,d),'#fff','SHOCKWAVE');});
    updFoes();await sleep(450);
  }
  if(move&&combo>=TIER.bonus){S.bonus=1;got.push('Bonus move');}
  if(got.length){cb.textContent=`×${combo} · ${got.join(' · ')}`;cb.classList.add('on');setTimeout(()=>cb.classList.remove('on'),1100);}
  if(move&&S.fever.t<=0&&combo>1){
    S.fever.m=Math.min(100,S.fever.m+(combo-1)*FEV_PER);
    if(S.fever.m>=100){S.fever.m=0;S.fever.t=2;S.fever.fresh=1;banner('FEVER!','#ffb347');$('wrap').classList.add('fever');}
  }
  updBuffs();
}
function float(parent,text,color,sub){
  const d=document.createElement('div');d.className='fl';d.style.color=color;d.textContent=text;
  if(sub){const s=document.createElement('small');s.textContent=sub;d.appendChild(s);}
  parent.appendChild(d);setTimeout(()=>d.remove(),950);
}
function banner(text,color){const b=$('banner');b.textContent=text;b.style.color=color;b.classList.remove('go');b.offsetWidth;b.classList.add('go');}
function target(){
  if(S.foes[S.tgt]&&S.foes[S.tgt].hp>0)return S.tgt;
  const i=S.foes.findIndex(f=>f.hp>0);S.tgt=i;return i;
}
function wound(f,dmg){
  if(f.gd>0)dmg=Math.round(dmg*.5);
  f.hp=Math.max(0,f.hp-dmg);
  return dmg;
}
function hit(i,dmg,e){
  const f=S.foes[i];if(!f||f.hp<=0)return;
  dmg=wound(f,dmg);
  const a=adv(e,FOES[f.k].e);
  float(foesEl.children[i],dmg,COL[e],a>1?'STRONG':a<1?'WEAK':'');
  updFoes();
}
function heal(n){S.hp=Math.min(S.maxHp,S.hp+n);float(document.querySelector('.hpwrap'),'+'+n,'#7dffaa');updHp();}
function hurt(a){
  const sh=S.buf.aegis>0;if(sh)a=Math.round(a*(1-S.buf.ap));
  S.hp=Math.max(0,S.hp-a);updHp();
  float(document.querySelector('.hpwrap'),'-'+a,'#ff6a7a',sh?'AEGIS':'');
  const app=$('app'),hu=$('hurt');app.classList.remove('shake');app.offsetWidth;app.classList.add('shake');
  hu.classList.add('on');setTimeout(()=>hu.classList.remove('on'),60);
}
function freeze(n,who){
  const pool=[];for(let i=0;i<S.board.length;i++)if(!S.ice[i])pool.push(i);
  for(let k=pool.length-1;k>0;k--){const j=rnd(k+1);[pool[k],pool[j]]=[pool[j],pool[k]];}
  const got=pool.slice(0,n);
  got.forEach(i=>{S.ice[i]=2;if(gemEl[i])gemEl[i].classList.add('ice');});
  infoEl.classList.remove('hot');infoEl.textContent=`${who} froze ${got.length} gems for 2 turns!`;S.frzMsg=1;
}
function tangle(n,who){
  const pool=[];for(let i=0;i<S.board.length;i++)if(!S.ice[i]&&!S.vine[i])pool.push(i);
  for(let k=pool.length-1;k>0;k--){const j=rnd(k+1);[pool[k],pool[j]]=[pool[j],pool[k]];}
  const got=pool.slice(0,n);got.forEach(i=>{S.vine[i]=1;if(gemEl[i])gemEl[i].classList.add('vine');});
  infoEl.classList.remove('hot');infoEl.textContent=`${who} rooted ${got.length} gems! Match next to them to break free.`;S.frzMsg=1;
}
function poison(d,who){S.poison={d:Math.max(S.poison.d&&S.poison.t>0?S.poison.d:0,d),t:3};updBuffs();infoEl.classList.remove('hot');infoEl.textContent=`${who} poisoned your team for 3 turns. Thorn's Regrowth cures it.`;S.frzMsg=1;}
function thaw(){for(let i=0;i<S.ice.length;i++)if(S.ice[i]>0){S.ice[i]--;if(!S.ice[i]&&gemEl[i])gemEl[i].classList.remove('ice');}}
function setPw(el,t){if(!el)return;el.classList.remove('pw1','pw2','pw3');if(t)el.classList.add('pw'+t);}
function beam(i,t){
  const r=i/COLS|0,c=i%COLS,b=document.createElement('div');
  if(t===1){b.className='beam';b.style.width=cell*COLS+'px';b.style.height=cell+'px';b.style.setProperty('--t',`translate(0px,${r*cell}px)`);}
  else{b.className='beam v';b.style.width=cell+'px';b.style.height=cell*ROWS+'px';b.style.setProperty('--t',`translate(${c*cell}px,0px)`);}
  boardEl.appendChild(b);setTimeout(()=>b.remove(),420);
}
async function resolve(init,hint){
  const counts=[0,0,0,0,0];let combo=0,pows=0;const cb=$('combo');
  const TC=[...new Set(S.team.map(h=>HEROES[h].e))];
  for(let first=1;;first=0){
    let cells,runs=[];
    if(first&&init&&init.size)cells=new Set(init);
    else{const m=findMatches(S.board);if(!m.cells.size)break;combo+=m.groups.length;cells=m.cells;runs=m.runs;}
    const make=new Map();
    for(const r of runs){
      if(r.c.length<4)continue;
      const free=r.c.filter(i=>!S.pw[i]&&!make.has(i));if(!free.length)continue;
      const at=(first&&hint?free.find(i=>hint.includes(i)):undefined)??free[free.length>>1];
      make.set(at,r.c.length>=5?3:(r.d==='h'?1:2));
    }
    const fired=new Set(),half=new Set(),q=[...cells].filter(i=>S.pw[i]);
    while(q.length){
      const i=q.pop();if(fired.has(i))continue;fired.add(i);pows++;
      const t=S.pw[i],add=[];
      if(t===1){const r=i/COLS|0;for(let c=0;c<COLS;c++)add.push(r*COLS+c);beam(i,1);}
      else if(t===2){const c=i%COLS;for(let r=0;r<ROWS;r++)add.push(r*COLS+c);beam(i,2);}
      else S.board.forEach((x,k)=>{if(x===S.board[i])add.push(k);});
      for(const k of add)if(!cells.has(k)){cells.add(k);half.add(k);if(S.pw[k])q.push(k);}
      for(const k of add)if(gemEl[k])gemEl[k].classList.add('flash');
    }
    for(const i of make.keys())cells.delete(i);
    if(combo>1){cb.textContent=`Combo ×${combo}`;cb.classList.add('on');}
    for(const [i,t] of make){counts[S.board[i]]++;S.pw[i]=t;S.ice[i]=0;const g=gemEl[i];g.classList.remove('ice');setPw(g,t);g.classList.remove('flash');g.offsetWidth;g.classList.add('flash');}
    if(make.size&&!S.pwTip){S.pwTip=1;infoEl.classList.remove('hot');infoEl.textContent=[...make.values()].includes(3)?'Prism made! Match it to clear every gem of its color.':'Line gem made! Match it to clear its whole line.';spMsg=1;}
    for(const i of cells){
      counts[S.board[i]]+=half.has(i)?.5:1;gemEl[i].classList.add('pop');
      const b=document.createElement('div');b.className='burst';b.style.setProperty('--p',pos(i));b.style.color=COL[S.board[i]];boardEl.appendChild(b);setTimeout(()=>b.remove(),450);
    }
    await sleep(230);
    const snap=[];for(const i of cells){const r=i/COLS|0,c=i%COLS;for(const j of [c>0?i-1:-1,c<COLS-1?i+1:-1,r>0?i-COLS:-1,r<ROWS-1?i+COLS:-1])if(j>=0&&S.vine[j]&&!cells.has(j)&&!snap.includes(j))snap.push(j);}
    for(const j of snap){S.vine[j]=0;if(gemEl[j]){gemEl[j].classList.remove('vine');const bb=document.createElement('div');bb.className='burst';bb.style.setProperty('--p',pos(j));bb.style.color='#8ad13a';boardEl.appendChild(bb);setTimeout(()=>bb.remove(),450);}}
    for(const i of cells){gemEl[i].remove();gemEl[i]=null;S.board[i]=-1;S.ice[i]=0;S.pw[i]=0;S.vine[i]=0;}
    const spawn=[];
    for(let c=0;c<COLS;c++){
      let w=ROWS-1;
      for(let r=ROWS-1;r>=0;r--){
        const i=r*COLS+c;
        if(S.board[i]>=0){
          if(w!==r){const j=w*COLS+c;S.board[j]=S.board[i];gemEl[j]=gemEl[i];S.ice[j]=S.ice[i];S.pw[j]=S.pw[i];S.vine[j]=S.vine[i];S.board[i]=-1;gemEl[i]=null;S.ice[i]=0;S.pw[i]=0;S.vine[i]=0;place(gemEl[j],j);}
          w--;
        }
      }
      let k=0;
      for(let r=w;r>=0;r--){const i=r*COLS+c,t=S.fever.t>0&&Math.random()<.45?TC[rnd(TC.length)]:rnd(5);S.board[i]=t;S.ice[i]=0;S.pw[i]=0;S.vine[i]=0;gemEl[i]=mkGem(t,-1-k,c);spawn.push(i);k++;}
    }
    boardEl.offsetHeight;
    spawn.forEach(i=>place(gemEl[i],i));
    await sleep(270);
  }
  setTimeout(()=>cb.classList.remove('on'),500);
  return {counts,combo};
}
async function attack(counts,combo){
  const mult=Math.min(2.5,1+.1*(Math.max(1,combo)-1))*rallyM()*feverM();
  if(counts[3])heal(Math.round(S.maxHp*.015*counts[3]));
  for(let s=0;s<5;s++){
    const H=HEROES[S.team[s]],n=counts[H.e];if(!n)continue;
    S.ch[s]=Math.min(100,Math.round(S.ch[s]+n*6));
    const t=target();if(t<0)continue;
    const el=teamEl.children[s];el.classList.add('atk');
    hit(t,Math.round(S.atk[s]*n*.45*mult*adv(H.e,FOES[S.foes[t].k].e)),H.e);
    await sleep(240);el.classList.remove('atk');
  }
  renderTeam();
}
async function enemyTurn(){
  S.foes.forEach(f=>{if(f.gd>0)f.gd--;});
  for(let i=0;i<S.foes.length;i++){
    const f=S.foes[i];if(f.hp<=0)continue;
    const F=FOES[f.k];
    f.cd--;
    if(f.cd>0)continue;
    const enr=F.boss&&f.hp<f.max/2,mv=F.pat?F.pat[f.pi%F.pat.length]:'';
    let a=f.atk;if(enr)a=Math.round(a*1.3);
    if(F.pat)f.pi++;
    f.cd=F.cd;updFoes();
    const el=foesEl.children[i];el.classList.add('atk');await sleep(220);el.classList.remove('atk');
    if(mv==='freeze'){banner(MOVE[mv],'#bfe8ff');hurt(Math.round(a*.4));freeze(enr?7:5,F.n);}
    else if(mv==='roots'){banner(MOVE[mv],'#8ad13a');hurt(Math.round(a*.4));tangle(enr?8:6,F.n);}
    else if(mv==='spores'){banner(MOVE[mv],'#c8ff6a');hurt(Math.round(a*.5));poison(Math.round(a*(enr?.4:.3)),F.n);}
    else if(mv==='drain'){banner(MOVE[mv],'#c890ff');hurt(a);const h=Math.min(f.max-f.hp,Math.round(a*.6));if(h>0){f.hp+=h;float(el,'+'+h,'#7dffaa','DRAIN');updFoes();}}
    else if(mv==='guard'){banner(MOVE[mv],'#bfe8ff');f.gd=2;infoEl.classList.remove('hot');infoEl.textContent=`${F.n} raised an Ice Guard: it takes half damage for 2 turns.`;S.frzMsg=1;updFoes();}
    else if(mv==='venom'){banner(MOVE[mv],'#c8ff6a');hurt(Math.round(a*1.3));poison(Math.round(a*.4),F.n);}
    else{
      if(mv==='nova'){banner(MOVE[mv],'#9fdcff');a=Math.round(a*(enr?1.9:1.6));}
      if(mv==='quake'||mv==='erupt'||mv==='cleave'){banner(MOVE[mv],mv==='erupt'?'#ff8a4a':mv==='cleave'?'#bfe8ff':'#d8b070');a=Math.round(a*(enr?1.9:1.6));}
      if(mv==='smash'||mv==='hex')banner(MOVE[mv],COL[F.e]);
      hurt(a);
      if(F.frz)freeze(F.frz,F.n);
      if(F.tangle)tangle(F.tangle,F.n);
      if(F.poison)poison(Math.round(a*F.poison),F.n);
    }
    if(F.mend){S.foes.forEach((o,j)=>{if(j!==i&&o.hp>0&&o.hp<o.max){const h=Math.min(o.max-o.hp,Math.round(o.max*F.mend));o.hp+=h;float(foesEl.children[j],'+'+h,'#7dffaa','MEND');}});updFoes();}
    await sleep(380);
    if(S.hp<=0)return;
  }
  S.foes.forEach((f,i)=>{const F=FOES[f.k];if(f.hp>0&&F.regen&&f.hp<f.max){const n=Math.min(f.max-f.hp,Math.round(f.max*F.regen));f.hp+=n;float(foesEl.children[i],'+'+n,'#7dffaa','REGEN');}});
  if(S.poison.t>0){await sleep(200);hurt(S.poison.d);S.poison.t--;if(S.hp<=0)return;}
  if(S.buf.aegis>0)S.buf.aegis--;
  updFoes();updBuffs();
}
const timerEl=$('timer'),timerB=timerEl.firstElementChild;
let tInt=0;
function startTimer(){tStart=performance.now();clearInterval(tInt);tick();tInt=setInterval(tick,100);}
function stopTimer(){clearInterval(tInt);tInt=0;}
function tick(){
  const left=TURN_MS-(performance.now()-tStart);
  timerB.style.transform=`scaleX(${Math.max(0,left/TURN_MS).toFixed(4)})`;
  if(timerEl.classList.contains('low')!==(left<3000))timerEl.classList.toggle('low',left<3000);
  if(left<=0&&S.phase==='player'){stopTimer();timeUp();}
}
async function timeUp(){
  if(S.phase!=='player')return;
  S.phase='resolve';clearSel();
  infoEl.textContent="Time's up!";S.frzMsg=0;
  await afterPlayer();
}
async function afterPlayer(){
  thaw();
  if(S.buf.rally>0)S.buf.rally--;
  if(S.fever.t>0){if(S.fever.fresh)S.fever.fresh=0;else S.fever.t--;}
  updBuffs();
  if(S.frzMsg||spMsg){S.frzMsg=0;spMsg=0;infoEl.classList.remove('hot');infoEl.textContent='Swipe gems to match 3 or more';}
  updFoes();renderTeam();
  if(S.foes.every(f=>f.hp<=0)){S.bonus=0;await nextWave();if(S.phase==='over')return;return playerTurn();}
  if(S.bonus){S.bonus=0;banner('Bonus move!','#ffe29a');infoEl.classList.remove('hot');infoEl.textContent='Bonus move: enemies skip this turn';spMsg=1;await sleep(700);return playerTurn();}
  await sleep(250);
  await enemyTurn();
  if(S.hp<=0)return hooks.onDefeat();
  playerTurn();
}
async function shuffle(){
  infoEl.textContent='No moves left, shuffling';
  S.board=newBoard(Math.random);S.ice.fill(0);S.pw.fill(0);S.vine.fill(0);
  gemEl.forEach(d=>d&&d.classList.add('pop'));await sleep(250);
  buildGems();await sleep(200);
}
async function playerTurn(){
  if(!hasMove(S.board,S.ice.map((x,i)=>x||S.vine[i])))await shuffle();
  redrawIfDue();
  S.phase='player';
  updFoes();renderTeam();updHp();updBuffs();
  const rdy=S.ch.findIndex(c=>c>=100);
  if(/Time|shuffling|Frozen gems| is ready!/.test(infoEl.textContent)){infoEl.classList.remove('hot');infoEl.textContent='Swipe gems to match 3 or more';}
  if(rdy>=0&&!spMsg&&!S.frzMsg&&!infoEl.classList.contains('hot'))readyMsg(rdy);
  if(document.hidden||!$('ov').hidden)return;
  startTimer();
}
async function nextWave(){
  await sleep(450);
  S.wave++;
  if(S.wave>=S.waves.length)return hooks.onVictory();
  makeWave();buildFoes();ambience();
  const boss=S.foes.find(f=>FOES[f.k].boss);
  banner(boss?`Boss: ${FOES[boss.k].n}`:`Wave ${S.wave+1}`,'#ffcf6b');
  await sleep(1200);
}
async function trySwap(a,b){
  if(S.phase!=='player')return;
  if(S.ice[a]||S.ice[b]||S.vine[a]||S.vine[b]){
    const v=S.vine[a]||S.vine[b];
    clearSel();const g=gemEl[S.ice[a]||S.vine[a]?a:b];if(g){g.classList.remove('nope');g.offsetWidth;g.classList.add('nope');}
    infoEl.classList.remove('hot');infoEl.textContent=v?"Rooted gems can't move. Make a match next to them to break the roots.":"Frozen gems can't move, but still shatter in a match.";
    return;
  }
  clearSel();S.phase='swap';
  swapCells(a,b);await sleep(200);
  if(!findMatches(S.board).cells.size){swapCells(a,b);await sleep(200);S.phase='player';return;}
  stopTimer();S.phase='resolve';S.turns++;
  const r=await resolve(null,[a,b]);
  S.best=Math.max(S.best,r.combo);
  await attack(r.counts,r.combo);
  await comboRewards(r.combo,true);
  await afterPlayer();
}
function swapCells(a,b){
  for(const g of [gemEl[a],gemEl[b]])if(g){g.classList.add('mv');clearTimeout(g._mv);g._mv=setTimeout(()=>g.classList.remove('mv'),260);}
  [S.board[a],S.board[b]]=[S.board[b],S.board[a]];
  [gemEl[a],gemEl[b]]=[gemEl[b],gemEl[a]];
  [S.pw[a],S.pw[b]]=[S.pw[b],S.pw[a]];
  [S.ice[a],S.ice[b]]=[S.ice[b],S.ice[a]];[S.vine[a],S.vine[b]]=[S.vine[b],S.vine[a]];
  place(gemEl[a],a);place(gemEl[b],b);
}
async function special(s){
  if(S.phase!=='player'||S.ch[s]<100)return;
  stopTimer();clearSel();S.phase='special';S.ch[s]=0;renderTeam();
  infoEl.classList.remove('hot');{const c=$('coach');if(c)c.remove();}if(!save.tipSkill){save.tipSkill=1;persist();}
  {const H0=HEROES[S.team[s]];infoEl.textContent=`${H0.n} used ${H0.sp}!`;spMsg=1;}
  const H=HEROES[S.team[s]],el=teamEl.children[s],p=H.px[S.ev[s]?1:0],A=S.atk[s]*rallyM()*feverM();
  banner(H.sp,COL[H.e]);el.classList.add('atk');await sleep(650);el.classList.remove('atk');
  switch(H.k){
    case 'strike':{const t=target();if(t>=0)hit(t,Math.round(A*p*adv(H.e,FOES[S.foes[t].k].e)),H.e);break;}
    case 'wave':S.foes.forEach((f,i)=>{if(f.hp>0)hit(i,Math.round(A*p*adv(H.e,FOES[f.k].e)),H.e);});break;
    case 'heal':heal(Math.round(S.maxHp*p));if(S.poison.t>0){S.poison.t=0;updBuffs();infoEl.textContent='Regrowth cured the poison!';}break;
    case 'seal':S.foes.forEach(f=>{if(f.hp>0)f.cd+=p;});updFoes();break;
    case 'rally':S.buf.rally=2;S.buf.rm=p;updBuffs();infoEl.textContent=`Team damage ×${p} for your next 2 moves`;break;
    case 'aegis':S.buf.aegis=2;S.buf.ap=p;updBuffs();infoEl.textContent=`Aegis blocks ${Math.round(p*100)}% of enemy damage for 2 turns`;break;
    case 'reap':{
      let w=-1;S.foes.forEach((f,i)=>{if(f.hp>0&&(w<0||f.hp<S.foes[w].hp))w=i;});
      if(w>=0){const f=S.foes[w],x=f.hp<f.max*.3?2:1;hit(w,Math.round(A*p*x*adv(H.e,FOES[f.k].e)),H.e);}
      break;
    }
    case 'night':{
      const pool=S.board.map((t,i)=>t===4?-1:i).filter(i=>i>=0).sort(()=>Math.random()-.5).slice(0,p);
      pool.forEach(i=>{S.board[i]=4;gemEl[i].innerHTML=gemImg(4);gemEl[i].classList.add('flash');});
      await sleep(500);
      const r=await resolve();S.best=Math.max(S.best,r.combo);
      await attack(r.counts,r.combo);await comboRewards(r.combo,false);
      break;
    }
    case 'shatter':{
      const cnt=[0,0,0,0,0];S.board.forEach(t=>cnt[t]++);
      const top=[0,1,2,3,4].sort((a,b)=>cnt[b]-cnt[a]).slice(0,p),cells=new Set();
      S.board.forEach((t,i)=>{if(top.includes(t))cells.add(i);});
      cells.forEach(i=>gemEl[i].classList.add('flash'));
      await sleep(450);
      const r=await resolve(cells);S.best=Math.max(S.best,r.combo);
      await attack(r.counts,r.combo);await comboRewards(r.combo,false);
      break;
    }
  }
  await sleep(500);
  if(S.foes.every(f=>f.hp<=0)){await nextWave();if(S.phase==='over')return;}
  playerTurn();
}
function clearSel(){if(sel>=0&&gemEl[sel])gemEl[sel].classList.remove('sel');sel=-1;}
function setSel(i){clearSel();sel=i;gemEl[i].classList.add('sel');}
function cellAt(e){
  const r=boardEl.getBoundingClientRect();
  const c=Math.floor((e.clientX-r.left-5)/cell),w=Math.floor((e.clientY-r.top-5)/cell);
  return c<0||c>=COLS||w<0||w>=ROWS?-1:w*COLS+c;
}
const adj=(a,b)=>a!==b&&Math.abs((a/COLS|0)-(b/COLS|0))<=1&&Math.abs(a%COLS-b%COLS)<=1;
let climbT=0,climbGo=null;
let redraw=false;
function redrawIfDue(){if(redraw){redraw=false;clearSel();buildGems();}}
function repaint(){
  if(!S||screen!=='battle')return;
  if(S.phase==='player'||S.phase==='idle'||S.phase==='over'){
    clearSel();buildGems();
    [...foesEl.querySelectorAll('img'),...teamEl.querySelectorAll('img')].forEach(i=>{const u=i.src;i.src='';i.src=u;});
    redraw=false;
  }else redraw=true;
}
function card(html){$('card').innerHTML=html;$('ov').hidden=false;$('ov').scrollTop=0;const b=$('card').querySelector('button');if(b)b.focus({preventScroll:true});}
function hideOv(){$('ov').hidden=true;}
function closeAndResume(){hideOv();if(S.phase==='player')startTimer();}
const chestHTML=ch=>`<div class="chest">${CHEST_SVG}<div>${ch.sh?`${SHARD}+${ch.sh} shard${ch.sh>1?'s':''}`:`${COIN}+${ch.gold}`}<small>Treasure chest${ch.lucky?' · lucky streak':''}</small></div></div>`;
function victory(){
  S.phase='over';stopTimer();
  if(S.mode==='tower')return towerWin();
  const pct=S.hp/S.maxHp,stars=pct>=.6?3:pct>=.3?2:1,i=S.stage,r=reward(save,i,stars,Math.random),s=STAGES[i],c=s.ch|0;
  persist();
  let extra='';
  if(r.first&&s.boss)extra=c+1<CHAPTERS.length?`<p><b style="color:#bfe8ff">Chapter ${c+2} unlocked: ${CHAPTERS[c+1].n}.</b>${c===0?' The Endless Tower is open too.':''}</p>`:'<p>Chapter cleared! Replay any stage for more gold and shards.</p>';
  else if(r.first&&i+1<CHAPTERS[c].b)extra=`<p>Next stage unlocked: ${STAGES[i+1].n}</p>`;
  card(`<h2>Victory</h2><div class="bigstars">${[0,1,2].map(k=>star(k<stars)).join('')}</div>
<div class="rw"><span>${COIN}+${r.gold}</span>${r.shards?`<span>${SHARD}+${r.shards}</span>`:''}</div>
${r.first?'<p>First clear bonus</p>':''}${chestHTML(r.chest)}${extra}<p class="note">Moves ${S.turns} · Best combo ×${S.best} · Health left ${Math.round(pct*100)}%</p>
<button class="btn" id="cont">Continue</button><button class="btn alt" id="again">Fight again</button>`);
  $('cont').onclick=()=>{hideOv();if(r.first&&s.boss&&c+1<CHAPTERS.length)save.ch=c+1;show('map');};
  $('again').onclick=()=>{hideOv();startBattle(stageCfg(i));};
}
function towerWin(){
  const n=S.floor,t=save.tower,ms=n%5===0;let gold=0,shards=0,rec=false;
  if(n>t.best){t.best=n;rec=true;}
  let chest=null;
  if(ms){gold=msGold(n);if(n>t.ms){shards=msShards(n);t.ms=n;}chest=rollChest(save.chest,3,msGold(n)/2,Math.random);}
  save.gold+=gold+(chest?chest.gold:0);save.shards+=shards+(chest?chest.sh:0);persist();
  const hpFrac=Math.min(1,S.hp/S.maxHp+.25),ch=S.ch.slice(),nx=n+1,nm=Math.ceil(nx/5)*5,carry={board:S.board.slice(),pw:S.pw.slice(),fever:{m:S.fever.m,t:S.fever.t}};
  const go=()=>{clearTimeout(climbT);climbT=0;climbGo=null;$('clr').hidden=true;hideOv();startBattle(towerCfg(nx,hpFrac,ch,carry));};
  if(t.auto){
    const el=$('clr');
    el.innerHTML=`<h3>Floor ${n} cleared</h3>${rec?'<p style="color:var(--gold);font-weight:800">New best floor!</p>':''}${ms?`<div class="rw"><span>${COIN}+${gold}</span>${shards?`<span>${SHARD}+${shards}</span>`:''}</div>${chestHTML(chest)}`:''}<p>Health ${Math.round(S.hp/S.maxHp*100)}% → ${Math.round(hpFrac*100)}%</p><div class="cbar"><b></b></div><button class="btn" id="cnow" type="button">Climb now ›</button><p class="note">Floor ${nx} starts in 3 seconds. Tap Pause to stop.</p>`;
    $('combo').classList.remove('on');el.hidden=false;climbGo=go;
    $('cnow').onclick=go;
    climbT=setTimeout(go,3000);
    return;
  }
  card(`<h2>Floor ${n} cleared</h2>${rec?'<p><b style="color:var(--gold)">New best floor!</b></p>':`<p>Best floor: ${t.best}</p>`}
${ms?`<div class="rw"><span>${COIN}+${gold}</span>${shards?`<span>${SHARD}+${shards}</span>`:''}</div>${chestHTML(chest)}<p class="note">Milestone reward for floor ${n}.${shards?'':' Shards are paid the first time you reach a milestone.'}</p>`:`<p class="note">Next reward at floor ${nm}: ${msGold(nm)} gold${nm>t.ms?` and ${msShards(nm)} shards`:''}</p>`}
<p>Health ${Math.round(S.hp/S.maxHp*100)}%, back to ${Math.round(hpFrac*100)}% after a short rest. Special charges carry over.</p>
<button class="btn" id="tnext">Climb to floor ${nx}</button><button class="btn alt" id="tleave">Leave the tower</button>`);
  $('tnext').onclick=go;
  $('tleave').onclick=()=>{hideOv();show('tower');};
}
function defeat(){
  S.phase='over';stopTimer();
  if(S.mode==='tower'){
    const n=S.floor,t=save.tower,cp=t.best>=5?Math.floor(t.best/5)*5+1:0;
    card(`<h2>Climb over</h2><p>Your team fell on floor ${n}.</p><p>Best floor: <b>${t.best}</b></p><p class="note">Level up and evolve your heroes, then climb again.${cp>1?` You can restart from the floor ${cp} checkpoint.`:''}</p>
<button class="btn" id="again">Back to the tower</button><button class="btn alt" id="heroes">Go to heroes</button>`);
    $('again').onclick=()=>{hideOv();show('tower');};
    $('heroes').onclick=()=>{hideOv();show('heroes');};
    return;
  }
  const i=S.stage;
  card(`<h2>Defeated</h2><p>Your team fell on wave ${S.wave+1} of ${S.waves.length}.</p><p>Level up your heroes with gold from earlier stages, or try a different team.</p>
<button class="btn" id="again">Try again</button><button class="btn alt" id="heroes">Go to heroes</button>`);
  $('again').onclick=()=>{show('map');preCard({mode:'stage',stage:i});};
  $('heroes').onclick=()=>{hideOv();show('heroes');};
}
function intro(){
  const ids=HEROES.map((_,i)=>i).filter(i=>own(save,i));
  card(`<h2>Emberfall</h2><p>The Ashen Wyrm has woken. Climb the Ashen Vale with your heroes.</p>
<ul><li>Swipe a gem onto any neighbor, diagonals included, to make a line of 3 or more.</li><li>Each color powers the heroes of that color. Chains and combos hit harder.</li><li>Light gems also heal your team.</li><li>Tap an enemy to target it. Tap a glowing hero to use their special.</li><li>You have 10 seconds per move.</li><li>Some enemies freeze gems: frozen gems can't move, but still shatter in a match. Rooted gems break free when you match next to them.</li><li>Big combos pay off: ×4 Surge charges every special, ×6 gives a bonus move, ×8 sends a Shockwave.</li><li>Match 4 for a line gem, 5 for a prism. Combos also fill the Fever meter: ×1.5 damage for 2 moves.</li><li>Pick 5 heroes before each battle. Recruit more with shards.</li><li>Win gold and shards, then level up and evolve your heroes.</li></ul>
<div class="roster">${ids.map(i=>`<div>${heroPortrait(i,save.heroes[i].ev)}<span><b>${HEROES[i].n}</b>, ${NAME[HEROES[i].e]}. ${HEROES[i].sp}: ${spDesc(i,save.heroes[i].ev)}</span></div>`).join('')}</div>
${elemChart()}
<button class="btn" id="go">${save.seen?'Got it':'Start adventure'}</button>`);
  $('go').onclick=()=>{hideOv();if(!save.seen){save.seen=1;persist();}};
}
/* The battle reports to whoever set it going and knows nothing of the screens around it. */
const hooks={};
function setBattleHooks(h){Object.assign(hooks,h);}
function startBattle(cfg){
  const team=save.team.slice(),atk=team.map(h=>heroAtk(save,h)),max=team.reduce((s,h)=>s+heroHp(save,h),0);
  S={mode:cfg.mode,stage:cfg.stage??-1,floor:cfg.floor||0,name:cfg.name,waves:cfg.waves,m:cfg.m,bg:cfg.bg||0,team,
     board:newBoard(Math.random),ice:Array(ROWS*COLS).fill(0),vine:Array(ROWS*COLS).fill(0),poison:{d:0,t:0},pw:Array(ROWS*COLS).fill(0),fever:{m:0,t:0,fresh:0},bonus:0,wave:0,maxHp:max,hp:max,atk,ev:team.map(h=>save.heroes[h].ev),foes:[],ch:[0,0,0,0,0],tgt:0,turns:0,best:0,phase:'idle',buf:{rally:0,rm:1,aegis:0,ap:0},frzMsg:0};
  if(cfg.hpFrac!=null)S.hp=Math.max(1,Math.round(max*cfg.hpFrac));
  if(cfg.ch)S.ch=cfg.ch.slice();
  const cy=cfg.carry;
  if(cy){S.board=cy.board.slice();S.pw=cy.pw.slice();S.fever={m:cy.fever.m,t:cy.fever.t,fresh:0};}
  makeWave();hooks.onStart();buildAll();infoEl.textContent='Swipe gems to match 3 or more';
  banner(S.mode==='tower'?`Floor ${S.floor}`:S.name,'#ffcf6b');
  const tok=S;setTimeout(()=>{if(S===tok&&S.phase==='idle')playerTurn();},900*SPEED);
}
function ambience(){const st=$('stage');st.classList.remove('amb');st.offsetWidth;st.classList.add('amb');clearTimeout(ambience.t);ambience.t=setTimeout(()=>st.classList.remove('amb'),15000);}
function buildAll(){$('clr').hidden=true;ambience();$('retreat').textContent=S.mode==='tower'?'Pause':'Retreat';teamEl.innerHTML='';wasReady=[0,0,0,0,0];infoEl.classList.remove('hot');stageLook(S.bg);size();buildGems();buildFoes();renderTeam();updHp();updBuffs();size();}
function initScreens(){
  $('card').addEventListener('click',e=>{
    const b=e.target.closest('.ph');
    if(b){const i=+b.dataset.h,k=pickT.indexOf(i);if(k>=0)pickT.splice(k,1);else if(pickT.length<5)pickT.push(i);updPick();return;}
    if(e.target.closest('#psug')&&pickCfg){pickT=suggest(save,cfgFoes(pickCfg));updPick();}
  });
  mainEl.addEventListener('click',e=>{
    const n=e.target.closest('.node');
    if(n){const i=+n.dataset.i;if(unlocked(save,i))preCard({mode:'stage',stage:i});return;}
    const ct=e.target.closest('[data-ch]');
    if(ct){if(!ct.disabled){save.ch=+ct.dataset.ch;renderMap(false);}return;}
    if(e.target.closest('[data-auto]')){save.tower.auto=save.tower.auto?0:1;persist();renderTower();return;}
    const tf=e.target.closest('[data-f]');
    if(tf){preCard({mode:'tower',floor:+tf.dataset.f});return;}
    if(e.target.closest('#help')){intro();return;}
    if(e.target.closest('#upall')){
      const p=planAll(save);if(!p.n)return;
      save.gold-=p.spent;p.lv.forEach((l,i)=>save.heroes[i].lv=l);persist();show('heroes');
      card(`<h2>Team upgraded</h2><div class="roster">${HEROES.map((h,i)=>p.gains[i]?`<div>${heroPortrait(i,save.heroes[i].ev)}<span><b>${h.n}</b> +${p.gains[i]} level${p.gains[i]>1?'s':''} · now level ${save.heroes[i].lv}</span></div>`:'').join('')}</div><p>Spent ${p.spent} gold. ${save.gold} gold left.</p><button class="btn" id="ok">Nice</button>`);$('ok').onclick=hideOv;
      return;
    }
    const rc=e.target.closest('[data-rec]');
    if(rc&&!rc.disabled){
      const i=+rc.dataset.rec,h=HEROES[i];
      if(!own(save,i)&&save.shards>=h.cost){
        save.shards-=h.cost;save.heroes[i].own=1;persist();show('heroes');
        card(`<h2>${h.n} joins you</h2><div class="preview"><div style="width:130px;height:130px">${heroPortrait(i,0)}</div></div><p>${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span></p><p>${h.sp}: ${spDesc(i,0)}.</p><p class="note">Pick ${h.n} in your team before your next battle.</p><button class="btn" id="ok">Great</button>`);$('ok').onclick=hideOv;
      }
      return;
    }
    const mx=e.target.closest('[data-max]');
    if(mx&&!mx.disabled){const i=+mx.dataset.max,pm=planOne(save,i);if(own(save,i)&&pm.n){save.gold-=pm.c;save.heroes[i].lv=pm.lv;persist();show('heroes');}return;}
    const up=e.target.closest('[data-up]');
    if(up&&!up.disabled){const i=+up.dataset.up,sv=save.heroes[i],c=upCost(sv.lv);if(save.gold>=c&&sv.lv<maxLv(save,i)){save.gold-=c;sv.lv++;persist();show('heroes');}return;}
    const ev=e.target.closest('[data-evo]');
    if(ev&&!ev.disabled){const i=+ev.dataset.evo,sv=save.heroes[i];if(sv.lv>=10&&!sv.ev&&save.gold>=EVO_GOLD&&save.shards>=EVO_SHARDS){save.gold-=EVO_GOLD;save.shards-=EVO_SHARDS;sv.ev=1;persist();show('heroes');card(`<h2>${HEROES[i].n}</h2><div class="preview"><div style="width:130px;height:130px">${heroPortrait(i,1)}</div></div><p>Ultimate form unlocked. ${HEROES[i].sp} now: ${spDesc(i,1)}.</p><button class="btn" id="ok">Great</button>`);$('ok').onclick=hideOv;}}
  });
  $('nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(b.dataset.s);});
  $('goldv').addEventListener('click',()=>curHint('gold'));
  $('shardv').addEventListener('click',()=>curHint('shards'));
  $('elh').addEventListener('click',()=>{
    if(!S)return;if(S.phase==='player')stopTimer();
    card(`<h2>Elements</h2>${elemChart()}<button class="btn" id="ok">Back to battle</button>`);
    $('ok').onclick=closeAndResume;
  });
  $('retreat').addEventListener('click',()=>{
    if(!S)return;
    const tw=S.mode==='tower';
    if(tw&&climbGo){
      clearTimeout(climbT);climbT=0;const go=climbGo,nx=S.floor+1;
      card(`<h2>Paused</h2><p>Floor ${S.floor} cleared.</p><button class="btn" id="stay">Climb to floor ${nx}</button><button class="btn alt" id="leave">Leave the tower</button><p class="note">Your best floor and milestone rewards are kept.</p>`);
      $('stay').onclick=go;
      $('leave').onclick=()=>{climbGo=null;$('clr').hidden=true;hideOv();show('tower');};
      return;
    }
    if(S.phase!=='player')return;
    stopTimer();
    if(tw){
      card(`<h2>Paused</h2><p>Floor ${S.floor} · Health ${Math.round(S.hp/S.maxHp*100)}%</p><button class="btn" id="stay">Resume</button><button class="btn alt" id="leave">Leave the tower</button><p class="note">Your best floor and milestone rewards are kept.</p>`);
      $('stay').onclick=closeAndResume;
      $('leave').onclick=()=>{S.phase='over';hideOv();show('tower');};
      return;
    }
    card(`<h2>Retreat?</h2><p>You'll leave this battle and earn no rewards.</p><button class="btn" id="stay">Keep fighting</button><button class="btn alt" id="leave">Retreat</button>`);
    $('stay').onclick=closeAndResume;
    $('leave').onclick=()=>{S.phase='over';hideOv();show('map');};
  });
}
function initBattleView(){
  $('embers').innerHTML=Array.from({length:12},(_,k)=>`<span class="ember" style="left:${(k*8.3+3)%100}%;animation-delay:${(k*.53)%6}s;animation-duration:${5+k%4}s"></span>`).join('');
  boardEl.addEventListener('pointerdown',e=>{
    if(!S||S.phase!=='player')return;
    const i=cellAt(e);if(i<0)return;
    st={i,x:e.clientX,y:e.clientY};
    try{boardEl.setPointerCapture(e.pointerId);}catch(_){}
  });
  boardEl.addEventListener('pointermove',e=>{
    if(!st)return;
    const dx=e.clientX-st.x,dy=e.clientY-st.y,ax=Math.abs(dx),ay=Math.abs(dy);
    if(Math.hypot(dx,dy)<cell*.4)return;
    const a=st.i,r=a/COLS|0,c=a%COLS;
    let sc=0,sr=0;
    if(ax>ay*2)sc=Math.sign(dx);else if(ay>ax*2)sr=Math.sign(dy);else{sc=Math.sign(dx);sr=Math.sign(dy);}
    const nr=r+sr,nc=c+sc,j=nr>=0&&nr<ROWS&&nc>=0&&nc<COLS?nr*COLS+nc:-1;
    st=null;if(j>=0)trySwap(a,j);
  });
  boardEl.addEventListener('pointerup',()=>{
    if(!st)return;const i=st.i;st=null;
    if(sel>=0&&adj(sel,i)){const a=sel;clearSel();trySwap(a,i);}
    else if(sel===i)clearSel();else setSel(i);
  });
  boardEl.addEventListener('pointercancel',()=>{st=null;});
  foesEl.addEventListener('click',e=>{
    const b=e.target.closest('.foe');if(!b||!S)return;
    const i=+b.dataset.i;if(S.foes[i].hp<=0)return;
    S.tgt=i;updFoes();
    const F=FOES[S.foes[i].k],w=beatBy(F.e),r=[0,1,2,3,4].filter(a=>adv(a,F.e)<1);
    infoEl.classList.remove('hot');infoEl.innerHTML='';
    const x=document.createElement('b');x.textContent=`${F.n} (${NAME[F.e]}):`;
    infoLine(x,` ${NAME[w]} gems hit ×1.5${r.length?`, ${NAME[r[0]]} only ×0.75`:''}.`);setSpMsg(1);
  });
  teamEl.addEventListener('click',e=>{
    const b=e.target.closest('.hero');if(!b||!S)return;
    const s=+b.dataset.i,H=HEROES[S.team[s]];
    if(S.ch[s]>=100&&S.phase==='player'){special(s);return;}
    infoEl.innerHTML='';
    const x=document.createElement('b');x.textContent=`${H.n}, ${H.t}`;
    infoLine(x,` · ${NAME[H.e]} · ${H.sp}: ${H.d(H.px[S.ev[s]?1:0])} (${S.ch[s]}%)`);
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestAnimationFrame(repaint);});
  addEventListener('pageshow',e=>{if(e.persisted)requestAnimationFrame(repaint);});
  document.addEventListener('visibilitychange',()=>{
    if(!S||S.phase!=='player'||screen!=='battle'||!$('ov').hidden)return;
    if(document.hidden)stopTimer();else startTimer();
  });
  addEventListener('resize',()=>size());
}
function start(){
  loadLocal();
  warm();
  show('map');
  if(!save.seen)intro();
}
window.G={TIER,get S(){return S;},get save(){return save;},set save(v){setSave(v);},setSpeed,trySwap,special,findMatches,startBattle,stageCfg,towerCfg,startTower,preCard,show,adv,FOES,HEROES,STAGES,persist};
initScreens();
initBattleView();
setBattleHooks({onStart:()=>show('battle'),onVictory:victory,onDefeat:defeat});
start();
