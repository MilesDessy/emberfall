import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(360,640),(448,780)]:
      pg=await (await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page()
      await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
      await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;document.getElementById('ov').hidden=true;const c=G.stageCfg(13);c.waves=[['wraith','troll','shard']];G.startBattle(c)}")
      await pg.wait_for_timeout(1500)
      await pg.click('.foe[data-i="1"]');await pg.wait_for_timeout(200)
      print(vw,'tap info:',await pg.evaluate("document.getElementById('info').textContent"))
      print(vw,'name rows overflow:',await pg.evaluate("[...document.querySelectorAll('.foe .nm')].map(n=>n.scrollWidth-n.clientWidth)"),'| page overflow',await pg.evaluate("document.documentElement.scrollHeight-innerHeight"),await pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
      await pg.screenshot(path=f'/home/claude/shots/el_battle_{vw}.png')
      await pg.click('#elh');await pg.wait_for_timeout(400)
      await pg.screenshot(path=f'/home/claude/shots/el_chart_{vw}.png')
      await pg.wait_for_timeout(1500)
      t1=await pg.evaluate("document.getElementById('timer').firstElementChild.style.transform")
      await pg.wait_for_timeout(1500)
      t2=await pg.evaluate("document.getElementById('timer').firstElementChild.style.transform")
      print(vw,'timer paused while chart open:',t1==t2,t1)
      await pg.click('#ok');await pg.wait_for_timeout(500)
      print(vw,'timer running again:',await pg.evaluate("document.getElementById('timer').firstElementChild.style.transform")!=t2,'errors',errs)
    await b.close()
asyncio.run(main())
