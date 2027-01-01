import asyncio,json
from playwright.async_api import async_playwright
V={"v":2,"gold":1240,"shards":14,"heroes":[{"ev":0,"lv":9},{"ev":0,"lv":9},{"ev":0,"lv":8},{"ev":0,"lv":8},{"ev":0,"lv":8},{"lv":1,"ev":0,"own":0},{"lv":1,"ev":0,"own":0},{"lv":1,"ev":0,"own":0},{"lv":1,"ev":0,"own":0}],"stages":[{"c":1,"s":3}]*8+[{"c":2,"s":3},{"c":1,"s":2},{"c":1,"s":3},{"c":0,"s":0}]+[{"c":0,"s":0}]*4,"team":[0,1,2,3,4],"tower":{"best":12,"ms":10,"runs":3,"auto":1},"ch":1,"t":1,"seen":1,"nw2":1,"nw3":1,"tipSkill":1}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(360,640),(448,780)]:
      pg=await (await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page()
      await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.add_init_script(f"localStorage.setItem('emberfall-save-v1',JSON.stringify({json.dumps(V)}))")
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1000)
      await pg.click('#shardv');await pg.wait_for_timeout(300)
      print(vw,'SHARDS:',(await pg.evaluate("document.getElementById('card').innerText")).replace('\n',' | '))
      await pg.screenshot(path=f'/home/claude/shots/hint_sh_{vw}.png')
      await pg.click('#ok');await pg.click('#goldv');await pg.wait_for_timeout(300)
      print(vw,'GOLD:',(await pg.evaluate("document.getElementById('card').innerText")).replace('\n',' | ')[:160])
      await pg.click('#ok')
      await pg.evaluate("()=>{G.startBattle(G.stageCfg(9))}");await pg.wait_for_timeout(1800)
      await pg.screenshot(path=f'/home/claude/shots/colors_{vw}.png')
      print(vw,'gem srcs are recolored blobs:',await pg.evaluate("[...new Set([...document.querySelectorAll('#board img')].map(i=>i.src.slice(0,5)))]"),'overflow',await pg.evaluate("document.documentElement.scrollHeight-innerHeight"),'errors',errs)
    await b.close()
asyncio.run(main())
