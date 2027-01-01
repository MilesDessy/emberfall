import json,sys,asyncio
from playwright.async_api import async_playwright
async def main():
  lv=int(sys.argv[1]);ev=int(sys.argv[2]);team=json.loads(sys.argv[3])
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':412,'height':915})
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate(f"""()=>{{const s=G.save;s.seen=1;s.tipSkill=1;s.stages.forEach((x,i)=>{{if(i<8)x.c=1}});s.heroes.forEach(h=>{{h.lv={lv};h.own=1;h.ev={ev};}});s.team={json.dumps(team)};document.getElementById('ov').hidden=true;G.startTower(1);}}""")
    floors=[]
    while True:
      r=await pg.evaluate("()=>BOT.run(null)")
      floors.append((await pg.evaluate("G.S.floor"),r['hp'],r['win']))
      if not r['win']:break
      await pg.click('#tnext')
      if len(floors)>60:break
    print('lv',lv,'ev',ev,'reached',floors[-1][0],'best',await pg.evaluate("G.save.tower"),'gold',await pg.evaluate("G.save.gold"))
    print([f[1] for f in floors])
    print(await pg.evaluate("document.getElementById('card').innerText"))
    print('errors',errs)
    await b.close()
asyncio.run(main())
