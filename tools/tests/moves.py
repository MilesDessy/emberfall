import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    wait="()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'||G.S.phase==='over'){clearInterval(i);r()}},20)})"
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.nw4=1;s.nw5=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv=8);document.getElementById('ov').hidden=true;const c=G.stageCfg(24);c.waves=[['knight']];G.startBattle(c)}")
    await pg.wait_for_timeout(1500);await pg.evaluate(wait)
    r=await pg.evaluate("""async()=>{const S=G.S,f=S.foes[0];f.pi=1;f.cd=1;const m=BOT.best();await G.trySwap(m[0],m[1]);
      await new Promise(r=>{const i=setInterval(()=>{if(S.phase==='player'){clearInterval(i);r()}},20)});
      const label=document.querySelector('.foe .rage').textContent,gd=f.gd,hp0=f.hp;
      return {guardTurns:gd,label,info:document.getElementById('info').textContent}}""")
    print('Ice Guard:',r)
    await pg.screenshot(path='/home/claude/shots/knight_guard.png')
    await pg.evaluate("()=>{G.S.phase='over';document.getElementById('ov').hidden=true;const c=G.stageCfg(9);c.waves=[['witch']];G.startBattle(c)}")
    await pg.wait_for_timeout(1500);await pg.evaluate(wait)
    r=await pg.evaluate("""async()=>{const S=G.S,f=S.foes[0];f.hp=Math.round(f.max*.6);const before=f.hp;f.pi=1;f.cd=1;const m=BOT.best();const h0=S.hp;await G.trySwap(m[0],m[1]);
      await new Promise(r=>{const i=setInterval(()=>{if(S.phase==='player'){clearInterval(i);r()}},20)});
      return {witchHealedAfterDrain:f.hp>before-1000,teamHurt:S.hp<h0}}""")
    print('Life Drain:',r,'errors',errs)
    await b.close()
asyncio.run(main())
