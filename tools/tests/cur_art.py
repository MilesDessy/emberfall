import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':700,'height':260})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    src=await pg.evaluate("()=>{G.save.heroes.forEach(h=>h.own=1);G.preCard({mode:'tower',floor:1});return document.querySelector('.ph[data-h=\"0\"] img').src}")
    await pg.evaluate("""(s)=>{document.getElementById('ov').hidden=true;const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99;background:#2a1420;display:flex;gap:8px;padding:8px;align-items:center';
      d.innerHTML=`<img style="width:240px;height:240px;border-radius:50%" src="${s}"><img style="width:240px;height:240px" src="art/wyrm.webp">`+[0,1,2,3,4].map(t=>`<img style="width:40px" src="art/gem${t}.webp">`).join('');document.body.appendChild(d)}""",src)
    await pg.wait_for_timeout(500);await pg.screenshot(path='/home/claude/shots/cur_art.png')
    await b.close()
asyncio.run(main())
