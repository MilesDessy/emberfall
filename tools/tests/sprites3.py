import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':900,'height':520})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort());errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    srcs=[]
    for st in [30,20,25]:
      srcs+=await pg.evaluate(f"()=>{{G.preCard({{mode:'stage',stage:{st}}});return [...document.querySelectorAll('.preview img')].map(i=>i.src)}}")
    srcs=list(dict.fromkeys(srcs))
    await pg.evaluate("""(a)=>{document.getElementById('ov').hidden=true;const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99;background:#1c3020;display:flex;flex-wrap:wrap;gap:6px;padding:8px;align-items:center';d.innerHTML=a.map(s=>`<img style="width:210px;height:210px" src="${s}">`).join('');document.body.appendChild(d)}""",srcs)
    await pg.wait_for_timeout(800);await pg.screenshot(path='/home/claude/shots/sprites3.png');print(len(srcs),errs)
    await b.close()
asyncio.run(main())
