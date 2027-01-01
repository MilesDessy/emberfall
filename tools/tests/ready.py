import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780},is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.tipSkill=1;s.stages.forEach((x,i)=>{if(i<8)x.c=1});document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(8))}")
    await pg.wait_for_timeout(1500)
    info="()=>document.getElementById('info').textContent+' [hot='+document.getElementById('info').classList.contains('hot')+']'"
    wait="()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'){clearInterval(i);r()}},30)})"
    move="()=>{const m=BOT.best();return G.trySwap(m[0],m[1])}"
    # A: one hero ready, use it
    await pg.evaluate("()=>{G.S.ch[0]=100;G.S.phase='player';}");await pg.evaluate("()=>{G.S.ch[0]=99}");
    await pg.evaluate("()=>{G.S.ch[0]=100;document.querySelector('#team .hero')&&0}")
    await pg.evaluate(move);await pg.evaluate(wait)
    print('A1 ready shown      :',await pg.evaluate(info))
    await pg.evaluate("()=>G.special(0)");await pg.evaluate(wait)
    print('A2 right after use  :',await pg.evaluate(info))
    await pg.evaluate(move);await pg.evaluate(wait)
    print('A3 after next move  :',await pg.evaluate(info))
    # B: two heroes ready, use one -> other prompted after next move
    await pg.evaluate("()=>{G.S.ch[1]=100;G.S.ch[2]=100;}");await pg.evaluate(move);await pg.evaluate(wait)
    print('B1 two ready        :',await pg.evaluate(info))
    await pg.evaluate("()=>G.special(1)");await pg.evaluate(wait)
    print('B2 used one         :',await pg.evaluate(info))
    await pg.evaluate(move);await pg.evaluate(wait)
    print('B3 next move        :',await pg.evaluate(info),await pg.evaluate('G.S.ch'))
    await pg.evaluate("()=>G.special(2)");await pg.evaluate(wait)
    await pg.evaluate(move);await pg.evaluate(wait)
    print('B4 none ready       :',await pg.evaluate(info),await pg.evaluate('G.S.ch'))
    r=await pg.evaluate("()=>BOT.run(null,{speed:.05})");print('battle finished:',r['win'],'errors',errs)
    await b.close()
asyncio.run(main())
