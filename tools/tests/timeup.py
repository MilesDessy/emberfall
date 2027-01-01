import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780},is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(2))}")
    await pg.wait_for_timeout(1200)
    cd0=await pg.evaluate("G.S.foes.map(f=>f.cd)")
    await pg.wait_for_timeout(7500)
    low=await pg.evaluate("document.getElementById('timer').classList.contains('low')")
    await pg.wait_for_timeout(3500)
    print('low-time warning at ~7.5s:',low,'| enemy cooldowns',cd0,'->',await pg.evaluate("G.S.foes.map(f=>f.cd)"),'(ticked = time-up worked)')
    r=await pg.evaluate("()=>BOT.run(null,{speed:.05})");print('battle finishes:',r['win'],'errors',errs)
    await b.close()
asyncio.run(main())
