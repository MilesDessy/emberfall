// injected into page: window.BOT.run(cfg) plays a battle to the end
window.BOT={
  best(){
    const S=G.S,C=7,R=6,b=S.board,ice=(S.ice||[]).map((x,i)=>x||(S.vine&&S.vine[i]));const tc=[0,0,0,0,0];(S.team||[0,1,2,3,4]).forEach(h=>tc[G.HEROES?G.HEROES[h].e:h]++);
    const t=S.foes.find(f=>f.hp>0);const te=t&&G.FOES?G.FOES[t.k].e:0;const adv=G.adv||(()=>1);
    let best=null,bs=-1;
    for(let i=0;i<b.length;i++){if(ice[i])continue;const r=i/C|0,c=i%C;
      for(const j of [c<C-1?i+1:-1,r<R-1?i+C:-1,r<R-1&&c<C-1?i+C+1:-1,r<R-1&&c>0?i+C-1:-1]){
        if(j<0||ice[j])continue;const x=b.slice();[x[i],x[j]]=[x[j],x[i]];const m=G.findMatches(x);if(!m.cells.size)continue;
        let s=0;for(const k of m.cells){const e=x[k];s+=tc[e]*adv(e,te)+(e===3?.3:0)+.05;}s+=m.groups.length*.5;
        if(s>bs){bs=s;best=[i,j];}
      }}
    return best;
  },
  async run(cfg,opt={}){
    G.setSpeed(opt.speed||0.02);
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    if(cfg)G.startBattle(cfg);
    let moves=0,specials=0;const t0=performance.now();
    while(true){
      await sleep(5);
      const S=G.S;
      if(S.phase==='over')break;
      if(S.phase!=='player')continue;
      const r=S.ch.findIndex(c=>c>=100);
      if(r>=0&&!opt.noSpecial){specials++;await G.special(r);continue;}
      const mv=this.best();if(!mv){await sleep(20);continue;}
      moves++;await G.trySwap(mv[0],mv[1]);
      if(moves>400)break;
    }
    const S=G.S;
    return {win:S.foes.every(f=>f.hp<=0)&&S.wave>=S.waves.length-1&&S.hp>0,hp:Math.round(S.hp/S.maxHp*100),wave:S.wave+1,moves,specials,ms:Math.round(performance.now()-t0)};
  }
};
