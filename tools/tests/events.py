import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("""()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv=9);document.getElementById('ov').hidden=true;
      window.__ev={banners:{},beams:0,pwMade:0,cdSkip:0,cdOk:0};
      new MutationObserver(()=>{const t=document.getElementById('banner').textContent;window.__ev.banners[t]=(window.__ev.banners[t]||0)+1;}).observe(document.getElementById('banner'),{childList:true,characterData:true,subtree:true});
      new MutationObserver(m=>m.forEach(r=>r.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('beam'))window.__ev.beams++;}))).observe(document.getElementById('board'),{childList:true});
      setInterval(()=>{if(G.S)window.__ev.pwMade=Math.max(window.__ev.pwMade,G.S.pw.filter(x=>x).length)},50);
    }""")
    # bonus-move check: wrap trySwap to compare enemy cooldowns before/after when a bonus move happens
    await pg.evaluate("""()=>{const o=G.trySwap;G.trySwap=async(a,b)=>{const cd=JSON.stringify(G.S.foes.map(f=>f.cd)),w=G.S.wave;await o(a,b);if(G.S.bonusSeen){}};}""")
    for st in [8,10,12,15]:
      for k in range(3):
        await pg.evaluate(f"()=>BOT.run(G.stageCfg({st}))")
    ev=await pg.evaluate("window.__ev")
    keep={k:v for k,v in ev['banners'].items() if k in ('FEVER!','Bonus move!','Shockwave!')}
    print('events over 12 battles:',keep,'| line/col blasts:',ev['beams'],'| max power gems on board at once:',ev['pwMade'],'| errors',errs)
    await b.close()
asyncio.run(main())
