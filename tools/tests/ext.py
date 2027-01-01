import asyncio,json
from playwright.async_api import async_playwright
old=[{"c":2,"s":3}]*8+[{"c":1,"s":3}]*7+[{"c":1,"s":2}]+[{"c":1,"s":3}]*6+[{"c":0,"s":0}]*9
V={"v":2,"gold":5775,"shards":9,"heroes":[{"ev":1,"lv":12}]*5+[{"lv":8,"ev":0,"own":1},{"lv":1,"ev":0,"own":0},{"lv":10,"ev":0,"own":1},{"lv":1,"ev":0,"own":0}],"stages":old,"team":[0,1,2,3,4],"tower":{"best":20,"ms":20,"runs":9,"auto":1},"chest":{"dry":2},"ch":0,"t":9,"seen":1,"nw2":1,"nw3":1,"nw4":1,"tipSkill":1}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':900},device_scale_factor=2,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('emberfall-save-v1',JSON.stringify({json.dumps(V)}))}}")
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(1200)
    st=await pg.evaluate("G.save.stages.map(x=>x.c?x.s:'-')")
    print('ch1:',st[:15]);print('ch2:',st[15:30]);print('ch3:',st[30:45])
    print('sl',await pg.evaluate("G.save.sl"),'| card:',(await pg.evaluate("document.getElementById('card').innerText")).split('\n')[0],'| tower open',await pg.evaluate("G.save.stages[14].c>0"))
    await pg.click('#ok');await pg.wait_for_timeout(300)
    print('next node ch1:',await pg.evaluate("document.querySelector('.node.next .lbl')?.textContent"),'| ch1 locked nodes:',await pg.evaluate("[...document.querySelectorAll('.node.lock .lbl')].map(x=>x.textContent).join(', ')"))
    await pg.evaluate("document.getElementById('main').scrollTop=0");await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/ext_map_top.png')
    await pg.evaluate("document.querySelector('.node.next').scrollIntoView({block:'center'})");await pg.wait_for_timeout(200)
    await pg.screenshot(path='/home/claude/shots/ext_map_mid.png')
    srcs=[]
    for i in [4,9,19,24]:
      srcs+=await pg.evaluate(f"()=>{{G.preCard({{mode:'stage',stage:{i}}});return [...document.querySelectorAll('.preview img')].map(i=>i.src).slice(-1)}}")
    await pg.evaluate("""(a)=>{document.getElementById('ov').hidden=true;const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99;background:#2a1420;display:flex;flex-wrap:wrap;gap:4px;padding:6px;align-content:flex-start';d.innerHTML=a.map(s=>`<img style="width:196px;height:196px" src="${s}">`).join('');document.body.appendChild(d)}""",srcs)
    await pg.wait_for_timeout(600);await pg.screenshot(path='/home/claude/shots/ext_minis.png',clip={'x':0,'y':0,'width':412,'height':412})
    print('errors',errs)
    await b.close()
asyncio.run(main())
