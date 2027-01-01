import asyncio,sys,base64
sys.path.insert(0,'/home/claude/tests')
from toon import BRANN,WYRM2,BRANN2,WYRM3,svg
from playwright.async_api import async_playwright
def uri(s):return 'data:image/svg+xml;base64,'+base64.b64encode(svg(s).encode()).decode()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':820},device_scale_factor=2.5)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(800)
    bo=await pg.evaluate("()=>{G.save.heroes.forEach(h=>h.own=1);G.preCard({mode:'tower',floor:1});return document.querySelector('.ph[data-h=\"0\"] img').src}")
    B1,W1,B2,W2=uri(BRANN),uri(WYRM2),uri(BRANN2),uri(WYRM3)
    html=f'''<div style="position:fixed;inset:0;z-index:999;background:#160a12;color:#f3e6d6;font:600 12px Inter,system-ui,sans-serif;padding:10px">
<h2 style="font:700 19px Georgia,serif;color:#ffcf6b;margin:0 0 8px">Comparaison des styles</h2>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;align-items:center">
<div>Actuel</div><div>Toon</div><div style="color:#ffcf6b">Dark fantasy semi-peint</div>
<img src="{bo}" style="width:118px;height:118px;border-radius:50%;margin:auto"><img src="{B1}" style="width:118px;height:118px;margin:auto"><img src="{B2}" style="width:118px;height:118px;margin:auto">
<img src="art/wyrm.webp" style="width:118px;height:118px;margin:auto"><img src="{W1}" style="width:118px;height:118px;margin:auto"><img src="{W2}" style="width:118px;height:118px;margin:auto">
</div>
<p style="margin:12px 0 4px;color:#ffcf6b">Semi-peint en combat :</p>
<div style="position:relative;height:232px;border-radius:14px;overflow:hidden;background:url(art/bg.jpg) center/cover">
<img src="{W2}" style="position:absolute;left:50%;top:4px;transform:translateX(-50%);width:190px;height:190px">
<div style="position:absolute;left:0;right:0;bottom:20px;text-align:center;font-weight:800;font-size:14px;text-shadow:0 1px 3px #000">● Ashen Wyrm</div>
<div style="position:absolute;left:25%;right:25%;bottom:10px;height:7px;border-radius:4px;background:#d8263a"></div></div>
<p style="margin:12px 0 4px;color:#ffcf6b">Taille réelle dans l'équipe (toon / semi-peint) :</p>
<div style="display:flex;gap:10px;align-items:center"><img src="{B1}" style="width:62px;height:62px"><img src="{B2}" style="width:62px;height:62px"><span style="color:#c8b8c0">et sur la carte :</span><img src="{W1}" style="width:60px;height:60px"><img src="{W2}" style="width:60px;height:60px"></div>
</div>'''
    await pg.evaluate("(h)=>{document.getElementById('ov').hidden=true;document.body.insertAdjacentHTML('beforeend',h)}",html)
    await pg.wait_for_timeout(700)
    await pg.screenshot(path='/home/claude/Comparaison-styles.png')
    await b.close()
asyncio.run(main())
