import asyncio,json,sys
from playwright.async_api import async_playwright
async def one(b,lv,ev,stages,reps):
  pg=await (await b.new_context(viewport={'width':448,'height':780})).new_page()
  await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
  await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
  await pg.add_script_tag(path='/home/claude/tests/bot.js')
  await pg.evaluate(f"()=>{{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.nw4=1;s.tipSkill=1;s.heroes.forEach(h=>{{h.lv={lv};h.ev={ev};h.own=1}});s.team=[0,1,2,3,4];document.getElementById('ov').hidden=true;}}")
  out=[]
  for st in stages:
    w=0;hp=0
    for k in range(reps):
      r=await pg.evaluate(f"()=>BOT.run(G.stageCfg({st}),{{speed:.02}})");w+=r['win'];hp+=r['hp']
    out.append(f"{st:>2}:{w}/{reps}({hp//reps}%)")
  await pg.close();return ' '.join(out)
async def main():
  stages=[int(x) for x in sys.argv[1].split(',')];reps=int(sys.argv[2])
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for lv,ev in [(int(a.split(':')[0]),int(a.split(':')[1])) for a in sys.argv[3].split(',')]:
      print(f"lv{lv}{' ult' if ev else ''}: ",await one(b,lv,ev,stages,reps),flush=True)
    await b.close()
asyncio.run(main())
