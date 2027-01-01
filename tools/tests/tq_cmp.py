import asyncio,sys,base64
sys.path.insert(0,'/home/claude/tests')
from toon import WYRM3,WYRM6 as WYRM4,svg
from playwright.async_api import async_playwright
def uri(s):return 'data:image/svg+xml;base64,'+base64.b64encode(svg(s).encode()).decode()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':820},device_scale_factor=2.5)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    W1,W2=uri(WYRM3),uri(WYRM4)
    html=f'''<div style="position:fixed;inset:0;z-index:999;background:#160a12;color:#f3e6d6;font:600 13px Inter,system-ui,sans-serif;padding:10px">
<h2 style="font:700 19px Georgia,serif;color:#ffcf6b;margin:0 0 8px">Wyrm semi-peint : profil / trois-quarts</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;text-align:center">
<div>Profil</div><div style="color:#ffcf6b">Trois-quarts</div>
<img src="{W1}" style="width:180px;height:180px;margin:auto"><img src="{W2}" style="width:180px;height:180px;margin:auto"></div>
<p style="margin:10px 0 4px;color:#ffcf6b">Trois-quarts en combat :</p>
<div style="position:relative;height:232px;border-radius:14px;overflow:hidden;background:url(art/bg.jpg) center/cover">
<img src="{W2}" style="position:absolute;left:50%;top:4px;transform:translateX(-50%);width:190px;height:190px">
<div style="position:absolute;left:0;right:0;bottom:20px;text-align:center;font-weight:800;font-size:14px;text-shadow:0 1px 3px #000">● Ashen Wyrm</div>
<div style="position:absolute;left:25%;right:25%;bottom:10px;height:7px;border-radius:4px;background:#d8263a"></div></div>
<p style="margin:10px 0 4px;color:#ffcf6b">Taille réelle sur la carte (profil / trois-quarts) :</p>
<div style="display:flex;gap:14px;align-items:center"><img src="{W1}" style="width:60px;height:60px"><img src="{W2}" style="width:60px;height:60px"></div>
</div>'''
    await pg.evaluate("(h)=>{document.getElementById('ov').hidden=true;document.body.insertAdjacentHTML('beforeend',h)}",html)
    await pg.wait_for_timeout(700)
    await pg.screenshot(path='/home/claude/Wyrm-trois-quarts.png')
    await b.close()
asyncio.run(main())
