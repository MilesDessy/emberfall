import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.nw4=1;s.stages.forEach((x,i)=>{if(i<8){x.c=1;x.s=3}});s.ch=0;document.getElementById('ov').hidden=true;G.show('heroes');G.show('map');}")
    await pg.wait_for_timeout(400);await pg.evaluate("document.getElementById('main').scrollTop=0");await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/tabs360.png',clip={'x':0,'y':0,'width':360,'height':400})
    print('overflow',await pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
    await b.close()
asyncio.run(main())
