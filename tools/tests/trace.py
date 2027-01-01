import asyncio,json,sys
from playwright.async_api import async_playwright
async def run(url,label,moves=18):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':448,'height':780},device_scale_factor=2.625,is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    cdp=await ctx.new_cdp_session(pg);await cdp.send('Emulation.setCPUThrottlingRate',{'rate':6})
    await pg.goto(url);await pg.wait_for_timeout(2500)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>{h.lv=10;h.own=1});s.team=[0,1,2,3,6];document.getElementById('ov').hidden=true;G.startBattle(G.towerCfg(14,{start:14}))}")
    await pg.wait_for_timeout(2500)
    await b.start_tracing(page=pg,categories=['devtools.timeline','disabled-by-default-devtools.timeline.frame','blink','cc','gpu','viz'])
    await pg.evaluate("()=>{window.__fr=[];let l=performance.now();const f=t=>{window.__fr.push(t-l);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)}")
    await pg.evaluate(f"""async()=>{{let n=0;while(n<{moves}&&G.S.phase!=='over'){{if(G.S.phase!=='player'){{await new Promise(r=>setTimeout(r,30));continue;}}const r=G.S.ch.findIndex(c=>c>=100);if(r>=0){{await G.special(r);continue;}}const m=BOT.best();n++;await G.trySwap(m[0],m[1]);}}}}""")
    tr=await b.stop_tracing()
    ev=json.loads(tr)['traceEvents'];tot={}
    for e in ev:
      n=e.get('name');d=e.get('dur',0)/1000
      if n in('Paint','RasterTask','UpdateLayerTree','Layout','RecalculateStyles','PaintImage','Decode Image','ImageDecodeTask','GPUTask','Commit','PrePaint','Layerize'):tot[n]=tot.get(n,0)+d
    fr=sorted((await pg.evaluate("window.__fr"))[3:]);k=len(fr)
    print(f"{label}: frames {k} p95 {fr[int(k*.95)]:.1f} p99 {fr[int(k*.99)]:.1f} >34ms {sum(1 for x in fr if x>34)} | "+' '.join(f"{a}={v:.0f}ms" for a,v in sorted(tot.items(),key=lambda x:-x[1])[:7]),'errors',errs[:2])
    await b.close()
async def main():
  for k in range(2):
    await run('http://localhost:8125/index.html','BEFORE combo update')
    await run('http://localhost:8123/index.html','AFTER FIX          ')
asyncio.run(main())
