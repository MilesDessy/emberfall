import asyncio,sys,base64
sys.path.insert(0,'/home/claude/tests')
from toon import BRANN2,BRANN4 as BRANN3,svg
from playwright.async_api import async_playwright
def uri(s):return 'data:image/svg+xml;base64,'+base64.b64encode(svg(s).encode()).decode()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':560},device_scale_factor=2.5)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    B1,B2=uri(BRANN2),uri(BRANN3)
    await pg.set_content(f'''<body style="margin:0;background:#160a12;color:#f3e6d6;font:600 13px Inter,system-ui,sans-serif;padding:10px">
<h2 style="font:700 19px Georgia,serif;color:#ffcf6b;margin:0 0 8px">Brann semi-peint : face / trois-quarts</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;text-align:center">
<div>Face</div><div style="color:#ffcf6b">Trois-quarts</div>
<img src="{B1}" style="width:180px;height:180px;margin:auto"><img src="{B2}" style="width:180px;height:180px;margin:auto"></div>
<p style="margin:14px 0 6px;color:#ffcf6b">Taille réelle dans l'équipe (face / trois-quarts) :</p>
<div style="display:flex;gap:14px;align-items:center"><img src="{B1}" style="width:62px;height:62px"><img src="{B2}" style="width:62px;height:62px"></div>
<p style="margin:14px 0 6px;color:#ffcf6b">Avec le Wyrm trois-quarts (même angle) :</p>
</body>''')
    from toon import WYRM6
    await pg.evaluate("(w)=>{const d=document.createElement('div');d.style='display:flex;gap:10px;align-items:center';d.innerHTML='<img src=\"'+w[0]+'\" style=\"width:120px;height:120px\"><img src=\"'+w[1]+'\" style=\"width:120px;height:120px\">';document.body.appendChild(d)}",[B2,uri(WYRM6)])
    await pg.wait_for_timeout(500)
    await pg.screenshot(path='/home/claude/Brann-trois-quarts.png',full_page=True)
    await b.close()
asyncio.run(main())
