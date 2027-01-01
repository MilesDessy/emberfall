import asyncio,json
from playwright.async_api import async_playwright
NAMES=['Fire','Water','Nature','Light','Dark']
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    # pure spawn check: 100k draws of the same random source the game uses
    for label,team in [('team with all 5 colors',[0,1,2,3,4])]:
      await pg.evaluate(f"()=>{{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>{{h.lv=10;h.own=1}});s.team={json.dumps(team)};document.getElementById('ov').hidden=true;window.__bc=[0,0,0,0,0];window.__n=0;clearInterval(window.__iv);let last=null;window.__iv=setInterval(()=>{{if(G.S&&G.S.phase==='player'&&G.S!==last||G.S&&G.S.phase==='player'&&G.S.turns!==window.__lt){{last=G.S;window.__lt=G.S.turns;G.S.board.forEach(t=>window.__bc[t]++);window.__n++;}}}},5);}}")
      for k in range(10):
        await pg.evaluate("()=>BOT.run(G.stageCfg(12))")
      bc=await pg.evaluate("window.__bc");n=sum(bc)
      print(f"{label:28}: "+'  '.join(f"{NAMES[i]} {bc[i]/n*100:.1f}%" for i in range(5))+f"  ({await pg.evaluate('window.__n')} turns sampled)")
    # fresh boards only
    return
    fb=await pg.evaluate("()=>{const c=[0,0,0,0,0];for(let k=0;k<1500;k++){G.startBattle(G.stageCfg(0));G.S.board.forEach(t=>c[t]++);G.S.phase='over';}document.getElementById('ov').hidden=true;return c}")
    n=sum(fb);print(f"{'brand-new boards (1500)':28}: "+'  '.join(f"{NAMES[i]} {fb[i]/n*100:.1f}%" for i in range(5)))
    await b.close()
asyncio.run(main())
