import json,sys,asyncio
from playwright.async_api import async_playwright
async def main():
  stages=[int(x) for x in sys.argv[1].split(',')]; lv=int(sys.argv[2]); team=json.loads(sys.argv[3]) if len(sys.argv)>3 else [0,1,2,3,4]; reps=int(sys.argv[4]) if len(sys.argv)>4 else 3
  ev=int(sys.argv[5]) if len(sys.argv)>5 else 0
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':412,'height':915})
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate(f"""()=>{{const s=G.save;s.seen=1;s.tipSkill=1;s.heroes.forEach(h=>{{h.lv={lv};h.own=1;h.ev={ev};}});s.team={json.dumps(team)};document.getElementById('ov').hidden=true;}}""")
    for st in stages:
      res=[]
      for k in range(reps):
        cfg=f"G.stageCfg({st})" if st>=0 else f"G.towerCfg({-st})"
        r=await pg.evaluate(f"()=>BOT.run({cfg})");res.append(r)
      print(st,'lv',lv,'ev',ev,team,[(x['win'],x['hp'],x['wave'],x['moves'],x['specials']) for x in res],flush=True)
    print('errors',errs)
    await b.close()
asyncio.run(main())
