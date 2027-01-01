import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':360,'height':640},is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    print('fresh save: card',(await pg.evaluate("document.getElementById('card').innerText")).split('\n')[0],'| stages',await pg.evaluate("G.save.stages.length"),'| layout',await pg.evaluate("G.save.sl"),'| next node',await pg.evaluate("document.querySelector('.node.next .lbl').textContent"))
    await pg.click('#go')
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.tipSkill=1;s.heroes.forEach(h=>h.lv=10);s.stages.forEach((x,i)=>{if(i<15)x.c=1})}")
    r=await pg.evaluate("()=>BOT.run(G.stageCfg(27),{speed:.03})");print('new ch2 stage 13 battle:',r['win'],r['hp'])
    print('victory card:',(await pg.evaluate("document.getElementById('card').innerText")).replace('\n',' | ')[:140])
    await pg.evaluate("()=>{document.getElementById('ov').hidden=true}")
    r=await pg.evaluate("()=>BOT.run(G.towerCfg(15,{start:15}),{speed:.03})");print('tower floor 15 (Treant):',r['win'],r['hp'])
    print('errors',errs)
    await b.close()
asyncio.run(main())
