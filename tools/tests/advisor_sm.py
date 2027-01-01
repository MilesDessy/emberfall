import json,asyncio
from playwright.async_api import async_playwright
V1={"gold":406,"heroes":[{"ev":0,"lv":7},{"ev":0,"lv":7},{"ev":0,"lv":6},{"ev":0,"lv":6},{"ev":0,"lv":6}],"seen":1,"shards":18,"stages":[{"c":1,"s":3}]*8,"t":1798504835216,"tipSkill":1,"v":1,"nw2":1}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('emberfall-save-v1',JSON.stringify({json.dumps(V1)}))}}")
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1000)
    await pg.click('#nav [data-s="heroes"]');await pg.wait_for_timeout(400)
    await pg.screenshot(path='/home/claude/shots/sm_adv_heroes.png')
    print('advice (your save):',await pg.evaluate("document.querySelector('.advp p').textContent"),'|',await pg.evaluate("document.querySelector('.advp .need').textContent"))
    print('badge on:',await pg.evaluate("document.querySelector('.hc.rec h3').textContent"))
    # picker for ch2 stage 1 and boss
    for st in [8,15]:
      await pg.evaluate(f"G.preCard({{mode:'stage',stage:{st}}})");await pg.wait_for_timeout(300)
      print('stage',st,'summary:',await pg.evaluate("document.getElementById('tsum').innerText.replace(/\\n/g,' | ')"))
    await pg.screenshot(path='/home/claude/shots/sm_adv_pick.png')
    await pg.evaluate("document.getElementById('ov').scrollTop=9999");await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/sm_adv_pick2.png')
    await pg.click('.ph[data-h="2"]');await pg.wait_for_timeout(100)
    print('with 4 picked:',await pg.evaluate("document.getElementById('tsum').innerText.replace(/\\n/g,' | ')"))
    # other states
    for label,js in [("fresh save (ch1)","()=>{const s=G.migrate({v:2,gold:0,shards:0,heroes:[],stages:[],seen:1});G.save=s;}"),
                     ("all cleared (tower)","()=>{G.save.stages.forEach(x=>x.c=1)}"),
                     ("Aurelia recruited","()=>{G.save.heroes[7].own=1}"),
                     ("all recruited","()=>{G.save.heroes.forEach(h=>h.own=1)}")]:
      await pg.evaluate(js);await pg.evaluate("document.getElementById('ov').hidden=true;G.show('heroes')")
      print(label,'->',await pg.evaluate("(document.querySelector('.advp p')||{textContent:'(no advice panel)'}).textContent"))
    print('errors',errs);await b.close()
asyncio.run(main())
