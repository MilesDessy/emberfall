import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv=1);document.getElementById('ov').hidden=true;G.setSpeed(.05);G.startBattle(G.stageCfg(15))}")
    await pg.wait_for_timeout(300)
    wait="()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'){clearInterval(i);r()}},20)})"
    await pg.evaluate(wait)
    for label,pre in [('normal move','0'),('bonus move','1')]:
      before=await pg.evaluate("G.S.foes.map(f=>f.cd)");hp0=await pg.evaluate("G.S.hp")
      await pg.evaluate(f"()=>{{G.S.bonus={pre};const m=BOT.best();return G.trySwap(m[0],m[1])}}");await pg.evaluate(wait)
      after=await pg.evaluate("G.S.foes.map(f=>f.cd)")
      print(f'{label:12}: enemy cooldowns {before} -> {after}')
    print('errors',errs);await b.close()
asyncio.run(main())
