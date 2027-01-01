import asyncio,sys,base64
sys.path.insert(0,'/home/claude/tests')
from toon import WYRM,WYRM2,svg
from playwright.async_api import async_playwright
def uri(s):return 'data:image/svg+xml;base64,'+base64.b64encode(svg(s).encode()).decode()
W1,W2=uri(WYRM),uri(WYRM2)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':760},device_scale_factor=2.5)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    html=f'''<div style="position:fixed;inset:0;z-index:999;background:#160a12;color:#f3e6d6;font:600 13px Inter,system-ui,sans-serif;padding:10px">
<h2 style="font:700 20px Georgia,serif;color:#ffcf6b;margin:0 0 8px">Ashen Wyrm : vue de profil</h2>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;text-align:center;font-size:12px">
<div>Actuel</div><div>Toon de face</div><div style="color:#ffcf6b">Toon de profil</div>
<img src="art/wyrm.webp" style="width:120px;height:120px;margin:auto"><img src="{W1}" style="width:120px;height:120px;margin:auto"><img src="{W2}" style="width:120px;height:120px;margin:auto">
</div>
<p style="margin:14px 0 4px;color:#ffcf6b">En combat (profil) :</p>
<div style="position:relative;height:250px;border-radius:14px;overflow:hidden;background:url(art/bg.jpg) center/cover">
<img src="{W2}" style="position:absolute;left:50%;top:6px;transform:translateX(-50%);width:196px;height:196px">
<div style="position:absolute;left:0;right:0;bottom:22px;text-align:center;font-weight:800;text-shadow:0 1px 3px #000">● Ashen Wyrm</div>
<div style="position:absolute;left:25%;right:25%;bottom:12px;height:7px;border-radius:4px;background:#d8263a"></div></div>
<p style="margin:14px 0 4px;color:#ffcf6b">Sur la carte (profil) :</p>
<div style="display:flex;gap:16px;align-items:center">
<div style="width:96px;height:96px;border-radius:50%;background:radial-gradient(circle at 50% 35%,#3a1a26,#1a0a10);box-shadow:0 0 0 2px #160a12,0 0 0 4px #e6ae42;display:flex;align-items:center;justify-content:center"><img src="{W2}" style="width:86%;height:86%"></div>
<div style="width:64px;height:64px"><img src="{W2}" style="width:64px;height:64px"></div><div style="font-size:12px;color:#c8b8c0">Petite taille (icône)</div></div>
</div>'''
    await pg.evaluate("(h)=>{document.getElementById('ov').hidden=true;document.body.insertAdjacentHTML('beforeend',h)}",html)
    await pg.wait_for_timeout(600)
    await pg.screenshot(path='/home/claude/Wyrm-profil-echantillon.png')
    await b.close()
asyncio.run(main())
