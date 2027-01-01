import json,sys,asyncio
from playwright.async_api import async_playwright
async def run(url,label,cfg,team,newv):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':412,'height':915},device_scale_factor=2.625,is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    cdp=await ctx.new_cdp_session(pg)
    await cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
    await pg.add_init_script("""window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push(e.duration))).observe({type:'longtask',buffered:true});""")
    t0=await pg.evaluate("Date.now()")
    await pg.goto(url);await pg.wait_for_timeout(3000)
    load=await pg.evaluate("()=>({lt:window.__lt.slice(),dcl:performance.timing.domContentLoadedEventEnd-performance.timing.navigationStart})")
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate(f"""()=>{{window.__lt=[];const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>{{h.lv=9;if('own' in h)h.own=1;}});if(s.team)s.team={team};document.getElementById('ov').hidden=true;
      window.__fr=[];let last=performance.now();const f=t=>{{window.__fr.push(t-last);last=t;window.__raf=requestAnimationFrame(f)}};requestAnimationFrame(f);}}""")
    await pg.evaluate(f"""async()=>{{ {cfg}; await new Promise(r=>setTimeout(r,1500)); let n=0; while(n<14&&G.S.phase!=='over'){{ if(G.S.phase!=='player'){{await new Promise(r=>setTimeout(r,30));continue;}} const r=G.S.ch.findIndex(c=>c>=100); if(r>=0){{await G.special(r);continue;}} const m=BOT.best(); n++; await G.trySwap(m[0],m[1]); }} }}""")
    fr=await pg.evaluate("window.__fr");lt=await pg.evaluate("window.__lt")
    fr=sorted(fr[5:]);n=len(fr)
    print(label,'startup longtasks(ms):',[round(x) for x in load['lt']],'| battle frames',n,'median %.1f p95 %.1f p99 %.1f max %.0f'%(fr[n//2],fr[int(n*.95)],fr[int(n*.99)],fr[-1]),'| >50ms frames',sum(1 for x in fr if x>50),'| longtasks',len(lt),'max',round(max(lt) if lt else 0),'| errors',errs)
    await b.close()
async def main():
  await run('http://localhost:8123/index.html','NEW ch1 boss     ',"G.startBattle(G.stageCfg(7))",'[0,1,2,3,4]',1)
  await run('http://localhost:8123/index.html','NEW ch2 boss     ',"G.startBattle(G.stageCfg(15))",'[5,6,7,8,2]',1)
asyncio.run(main())
