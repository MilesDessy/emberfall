import asyncio,sys
from playwright.async_api import async_playwright
OUT=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780},device_scale_factor=3,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.tipSkill=1;document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(0))}")
    await pg.wait_for_timeout(1500)
    # pick a diagonal pair in the middle that is NOT a valid match, so gems swap and swap back (slow it down)
    await pg.add_style_tag(content=".gem{transition:transform 3s linear!important}")
    pair=await pg.evaluate("()=>{const B=G.S.board;for(const a of [16,17,23,24,15]){for(const d of [8,6]){const b=a+d;const x=B.slice();[x[a],x[b]]=[x[b],x[a]];if(!G.findMatches(x).cells.size&&x[a]!==x[b])return [a,b];}}return [16,24];}")
    await pg.evaluate(f"()=>{{G.S.phase='player';const a={pair[0]},b={pair[1]};const B=G.S.board;[B[a],B[b]]=[B[b],B[a]];const g=[...document.querySelectorAll('#board .gem')];}}")
    # directly move the two DOM gems diagonally to mimic swap animation without game logic
    await pg.evaluate(f"""()=>{{const c=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell'));const g=[...document.querySelectorAll('#board .gem')];
      const P=i=>`translate(${{(i%7)*c}}px,${{(i/7|0)*c}}px)`;const a={pair[0]},b={pair[1]};
      // find dom nodes by their current transform
      const A=g[a],Bn=g[b];window.__A=A;window.__B=Bn;
      A.style.transform=P(b);Bn.style.transform=P(a);window.__lbl=[A.querySelector('img').src.slice(-10),Bn.querySelector('img').src.slice(-10)];}}""")
    box=await pg.evaluate(f"(()=>{{const r=document.getElementById('board').getBoundingClientRect(),c=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell'));const a={pair[0]};return {{x:r.left+4+(a%7-1)*c,y:r.top+4+((a/7|0)-1)*c,width:c*4,height:c*4}}}})()")
    import time
    for k in range(6):
      await pg.screenshot(path=OUT.replace('.png',f'_{k}.png'),clip=box)
      await pg.wait_for_timeout(450)
    print('pair',pair,await pg.evaluate('window.__lbl'))
    await b.close()
asyncio.run(main())
