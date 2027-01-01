import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':900,'height':640})).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    await pg.evaluate("""()=>{document.getElementById('ov').hidden=true;const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99;background:#222;display:flex;flex-wrap:wrap;gap:8px;padding:8px';
    const imgs=[...[5,6,7,8].map(i=>{const s=document.createElement('div');s.innerHTML=document.querySelector('#main')&&'';return i})];
    const H=G.HEROES;let h='';
    for(const i of [5,6,7,8]){h+=`<img style="width:210px;height:210px" src="${[...document.querySelectorAll('img')].length?'':''}">`}
    d.innerHTML='';document.body.appendChild(d);window._d=d;}""")
    # use heroSVG via preCard trick: render tower card then copy srcs
    srcs=await pg.evaluate("""()=>{G.save.heroes.forEach(h=>h.own=1);G.preCard({mode:'tower',floor:1});return [...document.querySelectorAll('.ph img')].map(i=>i.src)}""")
    spr=await pg.evaluate("""()=>{G.preCard({mode:'stage',stage:15});return [...document.querySelectorAll('.preview img')].map(i=>i.src)}""")
    await pg.evaluate("""([a,b])=>{document.getElementById('ov').hidden=true;window._d.innerHTML=a.slice(5).map(s=>`<img style="width:210px;height:210px;border-radius:50%" src="${s}">`).join('')+b.map(s=>`<img style="width:200px;height:200px" src="${s}">`).join('')}""",[srcs,spr])
    await pg.wait_for_timeout(800)
    await pg.screenshot(path='/home/claude/shots/portraits.png')
    await b.close()
asyncio.run(main())
