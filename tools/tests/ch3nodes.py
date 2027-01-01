import asyncio,sys
from playwright.async_api import async_playwright
OUT=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':900},device_scale_factor=2,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    shots=[]
    for ch in [0,2]:
      await pg.evaluate(f"()=>{{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.nw4=1;s.stages.forEach(x=>{{x.c=1;x.s=3}});s.ch={ch};document.getElementById('ov').hidden=true;G.show('heroes');G.show('map');}}")
      await pg.wait_for_timeout(400);await pg.evaluate("document.getElementById('main').scrollTop=0");await pg.wait_for_timeout(200)
      await pg.screenshot(path=OUT.replace('.png',f'_ch{ch}_top.png'))
      # mini bosses
      await pg.evaluate("()=>{const n=[...document.querySelectorAll('.node.boss')];const m=n[n.length-2]||n[0];m.scrollIntoView({block:'center'})}");await pg.wait_for_timeout(200)
      await pg.screenshot(path=OUT.replace('.png',f'_ch{ch}_mini.png'))
    print(errs)
    await b.close()
asyncio.run(main())
