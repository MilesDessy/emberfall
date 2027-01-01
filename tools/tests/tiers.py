import asyncio,json,sys
from playwright.async_api import async_playwright
async def main():
  stages=[int(x) for x in sys.argv[1].split(',')];reps=int(sys.argv[2]);lv=int(sys.argv[3]) if len(sys.argv)>3 else 8
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate(f"()=>{{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv={lv});document.getElementById('ov').hidden=true;window.__cl=[];window.__res=[];}}");await pg.evaluate(sys.argv[4] if len(sys.argv)>4 else '0')
    for st in stages:
      for k in range(reps):
        r=await pg.evaluate(f"()=>BOT.run(G.stageCfg({st}))");await pg.evaluate(f"()=>window.__res.push({json.dumps(r)})")
    cl=await pg.evaluate("window.__cl");res=await pg.evaluate("window.__res")
    n=len(cl);ge=lambda t:sum(1 for c in cl if c>=t)/n*100
    print(f"moves {n} | combo>=2 {ge(2):.0f}% | >=3 {ge(3):.0f}% | >=4 {ge(4):.0f}% | >=5 {ge(5):.0f}% | >=6 {ge(6):.0f}% | >=7 {ge(7):.0f}% | >=8 {ge(8):.0f}% | max {max(cl)}")
    print('wins',sum(1 for r in res if r['win']),'/',len(res),'avg hp',round(sum(r['hp'] for r in res)/len(res)),'avg moves',round(sum(r['moves'] for r in res)/len(res),1),'errors',errs[:3])
    await b.close()
asyncio.run(main())
