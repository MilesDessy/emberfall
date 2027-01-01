import json,sys,asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':412,'height':915},device_scale_factor=2,is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("""()=>{const s=G.save;s.seen=1;s.tipSkill=1;s.gold=2000;s.shards=30;s.heroes.forEach((h,i)=>{h.lv=8;});s.stages.forEach((x,i)=>{if(i<8){x.c=1;x.s=3;}});G.persist();document.getElementById('ov').hidden=true;G.show('heroes');}""")
    await pg.wait_for_timeout(600)
    await pg.evaluate("document.getElementById('main').scrollTop=99999");await pg.wait_for_timeout(300)
    await pg.screenshot(path='/home/claude/shots/heroes_locked.png')
    # recruit all
    for i in [5,6]:
      await pg.click(f'[data-rec="{i}"]');await pg.wait_for_timeout(400)
      if i==5: await pg.screenshot(path='/home/claude/shots/recruit.png')
      await pg.click('#ok')
    await pg.evaluate("()=>{G.save.heroes.forEach(h=>h.own=1);G.show('heroes')}")
    await pg.evaluate("document.getElementById('main').scrollTop=99999");await pg.wait_for_timeout(500)
    await pg.screenshot(path='/home/claude/shots/heroes_all.png')
    await pg.click('#nav [data-s="tower"]');await pg.wait_for_timeout(400)
    await pg.screenshot(path='/home/claude/shots/tower.png')
    await pg.click('[data-f="1"]');await pg.wait_for_timeout(500)
    await pg.click('#psug');await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/tower_pre.png')
    # lich battle visuals
    await pg.evaluate("()=>{document.getElementById('ov').hidden=true;G.save.team=[5,6,7,8,2];const c=G.stageCfg(15);c.waves=[['lich']];G.startBattle(c);}")
    await pg.wait_for_timeout(1500)
    await pg.evaluate("()=>{const S=G.S;S.ch=[100,100,100,100,100];S.foes[0].pi=1;S.foes[0].cd=1;}")
    await pg.evaluate("()=>G.special(2)");await pg.wait_for_timeout(1600)
    await pg.evaluate("()=>G.special(0)");await pg.wait_for_timeout(1600)
    # make a move to trigger enemy freeze
    await pg.evaluate("()=>{const m=BOT.best();return G.trySwap(m[0],m[1])}");await pg.wait_for_timeout(3500)
    await pg.screenshot(path='/home/claude/shots/lich_freeze.png')
    print(await pg.evaluate("()=>({ice:G.S.ice.filter(x=>x).length,buf:G.S.buf,info:document.getElementById('info').textContent,hp:G.S.hp})"))
    await pg.evaluate("()=>G.special(1)");await pg.wait_for_timeout(3000)
    await pg.evaluate("()=>G.special(3)");await pg.wait_for_timeout(1500)
    print(await pg.evaluate("()=>({ice:G.S.ice.filter(x=>x).length,foes:G.S.foes.map(f=>f.hp+'/'+f.max),phase:G.S.phase})"))
    await pg.screenshot(path='/home/claude/shots/lich2.png')
    print('errors',errs)
    await b.close()
asyncio.run(main())
