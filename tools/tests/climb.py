import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(448,780),(360,640)]:
      pg=await (await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page()
      await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
      await pg.add_script_tag(path='/home/claude/tests/bot.js')
      await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.tipSkill=1;s.heroes.forEach(h=>h.lv=10);s.stages.forEach((x,i)=>{if(i<8)x.c=1});G.persist();document.getElementById('ov').hidden=true;G.show('tower')}")
      print(vw,'toggle:',await pg.evaluate("document.querySelector('[data-auto]').innerText.replace(/\\n/g,' | ')"),'| overflow',await pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
      await pg.click('[data-f="1"]');await pg.click('#fight');await pg.wait_for_timeout(1200)
      print(vw,'button label:',await pg.evaluate("document.getElementById('retreat').textContent"))
      st=lambda: pg.evaluate("()=>({floor:G.S.floor,phase:G.S.phase,clr:!document.getElementById('clr').hidden,card:document.getElementById('ov').hidden?'':document.getElementById('card').innerText.split('\\n')[0]})")
      # 1) win floor 1 -> overlay, auto advance after ~3s (real time)
      await pg.evaluate("()=>BOT.run(null,{speed:.05})");await pg.evaluate("G.setSpeed(1)")
      await pg.wait_for_timeout(300);print('after win      :',await st(),'|',await pg.evaluate("document.getElementById('clr').innerText.replace(/\\n/g,' | ')"))
      await pg.screenshot(path=f'/home/claude/shots/clr_{vw}.png')
      await pg.wait_for_timeout(3200);print('after 3.5s     :',await st())
      # 2) win floor 2 -> skip
      await pg.evaluate("()=>BOT.run(null,{speed:.05})");await pg.evaluate("G.setSpeed(1)");await pg.wait_for_timeout(200)
      await pg.click('#cnow');await pg.wait_for_timeout(300);print('skip           :',await st())
      # 3) win floor 3 -> pause in gap -> card, wait 4s (no auto), then climb
      await pg.evaluate("()=>BOT.run(null,{speed:.05})");await pg.evaluate("G.setSpeed(1)");await pg.wait_for_timeout(200)
      await pg.click('#retreat');await pg.wait_for_timeout(4000);print('paused in gap  :',await st())
      await pg.click('#stay');await pg.wait_for_timeout(1500);print('climb from pause:',await st())
      # 4) pause mid-floor -> resume -> pause -> leave
      await pg.evaluate("()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'){clearInterval(i);r()}},30)})")
      await pg.click('#retreat');await pg.wait_for_timeout(200);print('pause mid-floor:',await st())
      await pg.click('#stay');await pg.wait_for_timeout(200);print('resume         :',await st())
      await pg.click('#retreat');await pg.click('#leave');await pg.wait_for_timeout(300)
      print('left tower     : home visible',await pg.evaluate("!document.getElementById('home').hidden"),'best',await pg.evaluate("G.save.tower.best"))
      # 5) auto off -> card path
      await pg.click('[data-auto]');print('auto now',await pg.evaluate("G.save.tower.auto"))
      await pg.click('[data-f="1"]');await pg.click('#fight');await pg.wait_for_timeout(1200)
      await pg.evaluate("()=>BOT.run(null,{speed:.05})");await pg.wait_for_timeout(3500);print('auto off win   :',await st())
      await pg.click('#tnext');await pg.wait_for_timeout(1300);print('card next      :',await st())
      # 6) normal stage still says Retreat
      await pg.evaluate("()=>{G.S.phase='over';document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(0))}");await pg.wait_for_timeout(300)
      print('stage label    :',await pg.evaluate("document.getElementById('retreat').textContent"),'errors',errs)
    await b.close()
asyncio.run(main())
