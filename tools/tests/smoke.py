import json,sys,asyncio
from playwright.async_api import async_playwright
V1={"gold":406,"heroes":[{"ev":0,"lv":7},{"ev":0,"lv":7},{"ev":0,"lv":6},{"ev":0,"lv":6},{"ev":0,"lv":6}],"seen":1,"shards":18,"stages":[{"c":1,"s":3},{"c":1,"s":3},{"c":1,"s":3},{"c":2,"s":3},{"c":1,"s":3},{"c":2,"s":3},{"c":1,"s":3},{"c":2,"s":3}],"t":1798504835216,"tipSkill":1,"v":1}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':412,'height':915},device_scale_factor=2.625,is_mobile=True,has_touch=True)
    pg=await ctx.new_page()
    errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None)
    await pg.add_init_script(f"localStorage.setItem('emberfall-save-v1',JSON.stringify({json.dumps(V1)}))")
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1500)
    s=await pg.evaluate("JSON.stringify(G.save)");print('migrated:',s)
    await pg.screenshot(path='/home/claude/shots/map1.png')
    await pg.click('[data-ch="1"]');await pg.wait_for_timeout(500)
    await pg.screenshot(path='/home/claude/shots/map2.png')
    await pg.click('.node.next');await pg.wait_for_timeout(600)
    await pg.screenshot(path='/home/claude/shots/pre.png',full_page=False)
    await pg.click('#fight');await pg.wait_for_timeout(2500)
    await pg.screenshot(path='/home/claude/shots/battle2.png')
    print('errors',errs)
    await b.close()
asyncio.run(main())
