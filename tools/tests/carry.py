import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780},is_mobile=True,has_touch=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv=10);s.stages.forEach((x,i)=>{if(i<8)x.c=1});document.getElementById('ov').hidden=true;G.startTower(1)}")
    for auto in [1,0]:
      await pg.evaluate(f"()=>{{G.save.tower.auto={auto}}}")
      await pg.evaluate("()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'){clearInterval(i);r()}},20)})")
      await pg.evaluate("()=>{const S=G.S;S.pw[3]=1;S.pw[20]=3;S.fever.m=64;document.querySelectorAll('#board .gem').forEach((g,i)=>{if(S.pw[i])g.classList.add('pw'+S.pw[i])});}")
      await pg.evaluate("()=>{G.S.foes.forEach(f=>f.hp=1)}")
      r=await pg.evaluate("()=>BOT.run(null,{speed:.05})")
      # plant power gems + fever on the final board before moving on (simulates having earned them)
      endB=await pg.evaluate("JSON.stringify([G.S.board,G.S.pw,G.S.fever.m])")
      if auto: await pg.click('#cnow')
      else: await pg.click('#tnext')
      await pg.wait_for_timeout(600)
      nb=await pg.evaluate("JSON.stringify([G.S.board,G.S.pw,G.S.fever.m])")
      dom=await pg.evaluate("[document.querySelectorAll('#board .gem.pw1').length,document.querySelectorAll('#board .gem.pw3').length,document.querySelector('#buffs .fv b')?.style.transform]")
      print(f"auto={auto}: power gems at victory {await pg.evaluate('G.S.pw.filter(x=>x).length') if False else ''} floor now {await pg.evaluate('G.S.floor')} | board+power gems+fever carried: {endB==nb} | power gem visuals {dom}")
    # stage battles still start fresh
    await pg.evaluate("()=>{G.S.phase='over';document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(8))}");await pg.wait_for_timeout(300)
    print('new stage starts clean:',await pg.evaluate("G.S.pw.every(x=>!x)&&G.S.fever.m===0"),'| errors',errs)
    await b.close()
asyncio.run(main())
