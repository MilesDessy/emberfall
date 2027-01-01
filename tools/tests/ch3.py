import asyncio,json
from playwright.async_api import async_playwright
V={"v":2,"gold":3000,"shards":20,"heroes":[{"ev":1,"lv":12},{"ev":1,"lv":12},{"ev":1,"lv":12},{"ev":0,"lv":10},{"ev":0,"lv":10},{"lv":6,"ev":0,"own":1},{"lv":1,"ev":0,"own":0},{"lv":8,"ev":0,"own":1},{"lv":1,"ev":0,"own":0}],"stages":[{"c":2,"s":3}]*16,"team":[0,1,2,3,7],"tower":{"best":14,"ms":10,"runs":5,"auto":1},"ch":1,"t":5,"seen":1,"nw2":1,"nw3":1,"tipSkill":1}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('emberfall-save-v1',JSON.stringify({json.dumps(V)}))}}")
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1200)
    print('1 migrated: stages',await pg.evaluate("G.save.stages.length"),'| card:',(await pg.evaluate("document.getElementById('card').innerText")).split('\n')[0])
    await pg.click('#ok');await pg.wait_for_timeout(500)
    print('  after OK: chapter',await pg.evaluate("G.save.ch"),'| title',await pg.evaluate("document.querySelector('.chap h2').textContent"),'| nodes',await pg.evaluate("document.querySelectorAll('.node').length"),'| big nodes',await pg.evaluate("document.querySelectorAll('.node.boss').length"))
    await pg.evaluate("document.getElementById('main').scrollTop=0");await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/ch3_map.png')
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    # 2 roots: tangle, blocked swap, adjacent match breaks
    await pg.evaluate("()=>{G.startBattle(G.stageCfg(16))}");await pg.wait_for_timeout(1500)
    wait="()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'){clearInterval(i);r()}},20)})"
    await pg.evaluate(wait)
    r=await pg.evaluate("""async()=>{const S=G.S;for(let i=0;i<42;i++){S.vine[i]=0}
      // find a valid move, then root a neighbor of the matched cells that is not itself in the match
      const m=BOT.best();const x=S.board.slice();[x[m[0]],x[m[1]]]=[x[m[1]],x[m[0]]];const cells=[...G.findMatches(x).cells];
      let tgt=-1;for(const c of cells){const r=c/7|0,k=c%7;for(const j of [k>0?c-1:-1,k<6?c+1:-1,r>0?c-7:-1,r<5?c+7:-1])if(j>=0&&!cells.includes(j)&&j!==m[0]&&j!==m[1]){tgt=j;break;}if(tgt>=0)break;}
      S.vine[tgt]=1;document.querySelectorAll('#board .gem')[0];
      const blocked=await (async()=>{const before=S.turns;const nb=tgt%7<6?tgt+1:tgt-1;await G.trySwap(tgt,nb);return S.turns===before;})();
      const msg=document.getElementById('info').textContent;
      await G.trySwap(m[0],m[1]);
      return {blocked,msg,freedAfterAdjacentMatch:S.vine[tgt]===0}}""")
    print('2 roots:',r)
    # 3 poison tick + regrowth cure + mend
    await pg.evaluate(wait)
    r=await pg.evaluate("""async()=>{const S=G.S;S.poison={d:100,t:3};S.foes.forEach(f=>f.cd=9);const hp0=S.hp;const m=BOT.best();await G.trySwap(m[0],m[1]);
      await new Promise(r=>{const i=setInterval(()=>{if(S.phase==='player'){clearInterval(i);r()}},20)});
      const ticked=S.poison.t;S.ch[2]=100;await G.special(2);return {poisonTurnsAfter1:ticked,curedByRegrowth:S.poison.t===0,info:document.getElementById('info').textContent}}""")
    print('3 poison:',r)
    # 4 full battles: boss moves + chest on victory card
    for st in [20,25,30]:
      await pg.evaluate("()=>{document.getElementById('ov').hidden=true}")
      res=await pg.evaluate(f"()=>BOT.run(G.stageCfg({st}),{{speed:.03}})")
      card=(await pg.evaluate("document.getElementById('ov').hidden?'':document.getElementById('card').innerText")).replace('\n',' | ')
      print(f'4 stage {st}:',res['win'],res['hp'],'|',card[:170])
    print('errors',errs)
    await b.close()
asyncio.run(main())
