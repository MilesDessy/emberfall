import asyncio,sys
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(360,640),(448,780)]:
      pg=await (await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True)).new_page()
      await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
      await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.stages.forEach(x=>{x.c=1;x.s=3});s.ch=1;document.getElementById('ov').hidden=true;G.show('heroes');G.show('map');document.getElementById('main').scrollTop=0}")
      await pg.wait_for_timeout(400)
      await pg.evaluate("document.getElementById('main').scrollTop=0");await pg.wait_for_timeout(200)
      await pg.screenshot(path=f'/home/claude/shots/map_top_{vw}.png')
      # measure overlaps between boss node label/stars and node 7
      r=await pg.evaluate("""()=>{const n=[...document.querySelectorAll('.node')];const R=e=>e.getBoundingClientRect();
        const boss=n.find(x=>x.classList.contains('boss')),prev=n[n.length-2];
        const parts=el=>['.disc','.lbl','.stars'].map(s=>R(el.querySelector(s)));
        const bp=parts(boss),pp=parts(prev);let ov=0;
        for(const a of bp)for(const c of pp){const x=Math.max(0,Math.min(a.right,c.right)-Math.max(a.left,c.left)),y=Math.max(0,Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top));ov+=x*y;}
        return {bossBottom:Math.round(bp[2].bottom),prevTop:Math.round(pp[0].top),gap:Math.round(pp[0].top-bp[2].bottom),overlapPx:Math.round(ov)}}""")
      print(vw,r)
    await b.close()
asyncio.run(main())
