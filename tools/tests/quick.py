import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv=9);document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(9))}")
    await pg.wait_for_timeout(1200)
    r=await pg.evaluate("()=>BOT.run(null,{speed:.05})")
    print('battle',r['win'],r['hp'],'| hp bar transform',await pg.evaluate("document.querySelector('#hpbar b').style.transform"),'| errors',errs)
    await b.close()
asyncio.run(main())
