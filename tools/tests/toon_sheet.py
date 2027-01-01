import asyncio,sys
sys.path.insert(0,'/home/claude/tests')
from toon import GEMS,BRANN,WYRM,svg
from playwright.async_api import async_playwright
import base64
def uri(s):return 'data:image/svg+xml;base64,'+base64.b64encode(svg(s).encode()).decode()
G=[uri(g) for g in GEMS];B=uri(BRANN);W=uri(WYRM)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':412,'height':900},device_scale_factor=2.5)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    brann_old=await pg.evaluate("()=>{G.save.heroes.forEach(h=>h.own=1);G.preCard({mode:'tower',floor:1});return document.querySelector('.ph[data-h=\"0\"] img').src}")
    import random;random.seed(4)
    board=[[random.randrange(5) for c in range(7)] for r in range(3)]
    def grid(urls,old):
      cells=''.join(f'<div style="width:52px;height:52px;padding:3px;display:flex;align-items:center;justify-content:center;background:{"rgba(255,255,255,.04)" if (r+c)%2 else "rgba(0,0,0,.18)"}"><img src="{urls[t]}" style="width:{122 if old else 104}%;height:{122 if old else 104}%;max-width:none"></div>' for r,row in enumerate(board) for c,t in enumerate(row))
      return f'<div style="display:grid;grid-template-columns:repeat(7,52px);border-radius:12px;overflow:hidden;background:#1a0c14;border:1px solid #4a2636">{cells}</div>'
    old=[f'art/gem{t}.webp' for t in range(5)]
    html=f'''<div id="sheet" style="position:fixed;inset:0;z-index:999;background:#160a12;color:#f3e6d6;font:600 13px Inter,system-ui,sans-serif;padding:10px;overflow:hidden">
<h2 style="font:700 20px Georgia,serif;color:#ffcf6b;margin:0 0 6px">Style toon : échantillon</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center">
<div>Actuel</div><div style="color:#ffcf6b">Nouveau</div>
<div><img src="{brann_old}" style="width:150px;height:150px;border-radius:50%"></div><div><img src="{B}" style="width:150px;height:150px"></div>
<div style="background:#2a1420;border-radius:12px"><img src="art/wyrm.webp" style="width:160px;height:160px"></div><div style="background:#2a1420;border-radius:12px"><img src="{W}" style="width:160px;height:160px"></div>
<div>{''.join(f'<img src="{u}" style="width:34px;height:34px">' for u in old)}</div><div>{''.join(f'<img src="{u}" style="width:34px;height:34px">' for u in G)}</div>
</div>
<p style="margin:10px 0 4px">Actuel, à la taille réelle du plateau :</p>{grid(old,True)}
<p style="margin:10px 0 4px;color:#ffcf6b">Nouveau, à la taille réelle du plateau :</p>{grid(G,False)}
</div>'''
    await pg.evaluate("(h)=>{document.getElementById('ov').hidden=true;document.body.insertAdjacentHTML('beforeend',h)}",html)
    await pg.wait_for_timeout(700)
    await pg.screenshot(path='/home/claude/Style-toon-echantillon.png')
    await b.close()
asyncio.run(main())
