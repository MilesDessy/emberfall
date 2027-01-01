import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':448,'height':780},is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.stages.forEach((x,i)=>{if(i<8)x.c=1});document.getElementById('ov').hidden=true;G.startBattle(G.towerCfg(10,{start:10}))}")
    await pg.wait_for_timeout(1200)
    print(await pg.evaluate("()=>{const st=document.getElementById('stage'),e=document.querySelector('.foe.boss .spr');return {bs:st.style.getPropertyValue('--bs'),fs:st.style.getPropertyValue('--fs'),cs:getComputedStyle(e).width}}"))
    await b.close()
asyncio.run(main())
