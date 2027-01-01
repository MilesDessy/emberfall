import json,asyncio
from playwright.async_api import async_playwright
V1={"gold":406,"heroes":[{"ev":0,"lv":7},{"ev":0,"lv":7},{"ev":0,"lv":6},{"ev":0,"lv":6},{"ev":0,"lv":6}],"seen":1,"shards":18,"stages":[{"c":1,"s":3},{"c":1,"s":3},{"c":1,"s":3},{"c":2,"s":3},{"c":1,"s":3},{"c":2,"s":3},{"c":1,"s":3},{"c":2,"s":3}],"t":1798504835216,"tipSkill":1,"v":1}
MOCK="""window.__sets=[];window.claude={use:async k=>k==='db'?{doc:p=>({get:async()=>({exists:true,data:()=>JSON.parse(JSON.stringify(%s)),metadata:{fromCache:false}}),set:async d=>{window.__sets.push(d)}})}:{id:async()=>'u_test'}};""" % json.dumps(V1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':448,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script(MOCK)
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1500)
    print('remote-loaded save:',await pg.evaluate("({v:G.save.v,gold:G.save.gold,ch:G.save.ch,lv:G.save.heroes.map(h=>h.lv).join(','),nh:G.save.heroes.length,ns:G.save.stages.length})"))
    print('card:',(await pg.evaluate("document.getElementById('ov').hidden?'(none)':document.getElementById('card').innerText"))[:80])
    await pg.screenshot(path='/home/claude/shots/news.png')
    await pg.click('#ok');await pg.wait_for_timeout(500)
    print('pushed after OK:',await pg.evaluate("window.__sets.length?({v:window.__sets.at(-1).v,nw2:window.__sets.at(-1).nw2,team:window.__sets.at(-1).team}):null"))
    print('map chapter title:',await pg.evaluate("document.querySelector('.chap h2').textContent"))
    # real touch swipe in a ch2 stage via UI
    await pg.click('.node.next');await pg.wait_for_timeout(400)
    await pg.click('.ph[data-h="4"]');await pg.wait_for_timeout(100)
    print('fight disabled with 4:',await pg.evaluate("document.getElementById('fight').disabled"))
    await pg.click('.ph[data-h="4"]');await pg.click('#fight');await pg.wait_for_timeout(1500)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    mv=await pg.evaluate("BOT.best()")
    box=await pg.evaluate(f"(()=>{{const r=document.getElementById('board').getBoundingClientRect(),c=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell'));const p=i=>[r.left+5+(i%7+.5)*c,r.top+5+((i/7|0)+.5)*c];return [p({mv[0]}),p({mv[1]})]}})()")
    t0=await pg.evaluate("G.S.turns")
    (x1,y1),(x2,y2)=box
    await pg.mouse.move(x1,y1);await pg.mouse.down();await pg.mouse.move((x1+x2)/2,(y1+y2)/2,steps=3);await pg.mouse.move(x2,y2,steps=3);await pg.mouse.up()
    await pg.wait_for_timeout(2500)
    print('swipe registered, turns',t0,'->',await pg.evaluate("G.S.turns"))
    # retreat
    await pg.evaluate("()=>new Promise(r=>{const i=setInterval(()=>{if(G.S.phase==='player'){clearInterval(i);r()}},50)})")
    await pg.click('#retreat');await pg.wait_for_timeout(200);await pg.click('#leave');await pg.wait_for_timeout(400)
    print('after retreat screen home visible:',await pg.evaluate("!document.getElementById('home').hidden"))
    # tower flow through UI
    await pg.click('#nav [data-s="tower"]');await pg.wait_for_timeout(300)
    await pg.click('[data-f="1"]');await pg.wait_for_timeout(300);await pg.click('#fight');await pg.wait_for_timeout(1200)
    r=await pg.evaluate("BOT.run(null,{speed:.05})");print('floor1',r)
    print('tower card:',(await pg.evaluate("document.getElementById('card').innerText")).replace('\n',' | ')[:200])
    await pg.click('#tnext');await pg.wait_for_timeout(1500)
    print('floor now',await pg.evaluate("G.S.floor"),'hp',await pg.evaluate("G.S.hp+'/'+G.S.maxHp"),'wave label',await pg.evaluate("document.getElementById('wave').textContent"))
    await pg.screenshot(path='/home/claude/shots/tower_battle.png')
    print('errors',errs)
    await b.close()
asyncio.run(main())
