import asyncio,sys
from playwright.async_api import async_playwright
CASES=[("tower f10 lich","G.startBattle(G.towerCfg(10,{start:10}))"),("tower f15 adds+wyrm","G.startBattle(G.towerCfg(15,{start:15}))"),("ch1 wyrm only","(()=>{const c=G.stageCfg(7);c.waves=[['wyrm']];G.startBattle(c)})()"),("normal 3 foes","G.startBattle(G.towerCfg(12,{start:12}))")]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in [(448,780),(448,720),(412,915),(390,640)]:
      ctx=await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=3,is_mobile=True,has_touch=True)
      await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
      pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
      await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.tipSkill=1;s.stages.forEach((x,i)=>{if(i<8)x.c=1});document.getElementById('ov').hidden=true}")
      out=[]
      for name,js in CASES:
        await pg.evaluate(js);await pg.wait_for_timeout(1300)
        r=await pg.evaluate("()=>{const st=document.getElementById('stage').getBoundingClientRect(),bd=document.getElementById('board').getBoundingClientRect(),sp=document.querySelector('.foe .spr').getBoundingClientRect(),cd=document.querySelector('.foe .cd').getBoundingClientRect();return {over:document.documentElement.scrollHeight-innerHeight,boardBottom:Math.round(bd.bottom),stageH:Math.round(st.height),sprTop:Math.round(sp.top-st.top),cdTop:Math.round(cd.top-st.top),spr:Math.round(sp.width)}}")
        out.append((name,r))
        if vw==448 and vh==780 and name.startswith('tower f10'): await pg.screenshot(path='/home/claude/shots/fit_f10.png')
        await pg.evaluate("()=>{G.S.phase='over';document.getElementById('ov').hidden=true}")
      print(vw,vh);[print('  ',o) for o in out]
      print('  errors',errs);await ctx.close()
    await b.close()
asyncio.run(main())
