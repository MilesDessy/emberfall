import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(448,780),(360,640)]:
      pg=await (await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True)).new_page()
      await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
      await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.gold=1500;s.heroes.forEach((h,i)=>h.lv=[7,7,6,6,6,1,1,1,1][i]);s.heroes[0].lv=9;document.getElementById('ov').hidden=true;G.show('heroes')}")
      await pg.wait_for_timeout(300)
      btns=await pg.evaluate("[...document.querySelectorAll('[data-max]')].map(b=>b.dataset.max+': '+b.textContent)")
      print(vw,'max buttons:',btns)
      await pg.evaluate("document.querySelector('[data-max=\"1\"]').scrollIntoView({block:'center'})");await pg.wait_for_timeout(200)
      await pg.screenshot(path=f'/home/claude/shots/max_{vw}.png')
      before=await pg.evaluate("({g:G.save.gold,lv:G.save.heroes[1].lv})")
      await pg.click('[data-max="1"]');await pg.wait_for_timeout(300)
      after=await pg.evaluate("({g:G.save.gold,lv:G.save.heroes[1].lv,ls:JSON.parse(localStorage.getItem('emberfall-save-v1')).heroes[1].lv})")
      print(vw,'Mira before',before,'after',after,'| overflow',await pg.evaluate("document.documentElement.scrollWidth-innerWidth"),'errors',errs)
    await b.close()
asyncio.run(main())
