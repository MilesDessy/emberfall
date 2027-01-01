import asyncio,json
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':448,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    # 1) play a bit and capture the snapshot the runtime would keep
    pg=await ctx.new_page()
    await pg.add_init_script("window.claude={hot:{snapshot(fn){window.__snap=fn},ready(start){window.__start=start;start(window.__hotData||{})}}};")
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.stages.forEach((x,i)=>{if(i<8)x.c=1});G.persist();document.getElementById('ov').hidden=true;G.startBattle(G.towerCfg(10,{start:10}))}")
    await pg.wait_for_timeout(2000)
    snap=await pg.evaluate("JSON.stringify(window.__snap())")
    await pg.close()
    # 2) reopen with that snapshot
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("window.__hotData="+snap+";window.claude={hot:{snapshot(fn){window.__snap=fn},ready(start){start(window.__hotData)}}};")
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1500)
    info=await pg.evaluate("()=>{const g=[...document.querySelectorAll('#board .gem')];const im=g.map(x=>x.querySelector('img'));return {gems:g.length,cls:[...new Set(g.map(x=>x.className))],imgOk:im.filter(i=>i.complete&&i.naturalWidth).length,op:[...new Set(im.map(i=>getComputedStyle(i).opacity))],cell:getComputedStyle(document.documentElement).getPropertyValue('--cell'),boardW:document.getElementById('board').style.width,first:g[0]&&g[0].style.transform,phase:G.S.phase}}")
    print(info,errs)
    await pg.screenshot(path='/home/claude/shots/restore.png')
    await b.close()
asyncio.run(main())
