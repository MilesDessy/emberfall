import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(360,640),(448,780)]:
      pg=await (await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page()
      await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
      await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>{h.lv=8;h.own=1});s.team=[5,6,7,8,2];document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(9))}")
      await pg.wait_for_timeout(1500)
      await pg.evaluate("()=>{const S=G.S;S.pw[10]=1;S.pw[25]=2;S.pw[31]=3;S.fever.m=60;S.buf.aegis=2;S.buf.ap=.5;S.buf.rally=2;S.buf.rm=1.5;document.querySelectorAll('#board .gem').forEach((g,i)=>{if(S.pw[i])g.classList.add('pw'+S.pw[i])});G.show('battle');}")
      await pg.evaluate("()=>{const S=G.S;const f=document.getElementById('buffs');}")
      # trigger buff render
      await pg.evaluate("()=>G.updBuffs()");await pg.wait_for_timeout(100)
      await pg.evaluate("()=>{const e=new Event('x');}")
      await pg.evaluate("()=>{G.S.ch=[0,0,0,0,0]}")
      await pg.evaluate("()=>{const s=G.S;s.fever.m=60;}")
      # call updBuffs via resize->size? use special path: setSpeed noop; directly poke through trySwap invalid? simplest: dispatch visibility to call repaint+playerTurn not; so re-render buffs via G.show('battle') isn't enough; expose via timer: wait for natural playerTurn
      await pg.wait_for_timeout(300)
      ov=await pg.evaluate("({page:document.documentElement.scrollHeight-innerHeight,w:document.documentElement.scrollWidth-innerWidth,bar:Math.round(document.getElementById('hpbar').getBoundingClientRect().width)})")
      print(vw,ov,errs)
      await pg.screenshot(path=f'/home/claude/shots/pw_{vw}.png')
    await b.close()
asyncio.run(main())
