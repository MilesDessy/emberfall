import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.nw4=1;s.tipSkill=1;s.heroes.forEach(h=>{h.lv=12;h.ev=1;h.own=1});s.stages.forEach((x,i)=>{if(i<22){x.c=1;x.s=3}});s.ch=2;document.getElementById('ov').hidden=true;G.show('heroes');G.show('map');}")
    await pg.wait_for_timeout(500);await pg.evaluate("document.getElementById('main').scrollTop=0");await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/ch3_tabs.png')
    print('map overflow',await pg.evaluate("document.documentElement.scrollWidth-innerWidth"),'| tab text fits',await pg.evaluate("[...document.querySelectorAll('.chtabs button')].map(b=>b.scrollHeight<=b.clientHeight+1)"))
    await pg.evaluate("()=>{const c=G.stageCfg(30);G.startBattle(c)}");await pg.wait_for_timeout(1500)
    await pg.evaluate("()=>{const S=G.S;[3,10,17,24].forEach(i=>S.vine[i]=1);document.querySelectorAll('#board .gem').forEach((g,i)=>{if(S.vine[i])g.classList.add('vine')});S.poison={d:120,t:3};G.updBuffs()}")
    await pg.wait_for_timeout(300);await pg.screenshot(path='/home/claude/shots/ch3_battle.png')
    print('battle overflow',await pg.evaluate("document.documentElement.scrollHeight-innerHeight"),await pg.evaluate("document.documentElement.scrollWidth-innerWidth"),'errors',errs)
    await b.close()
asyncio.run(main())
