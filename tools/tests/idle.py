import asyncio,json,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8123/index.html'
async def frames(b,pg,secs=4):
  await b.start_tracing(page=pg,categories=['disabled-by-default-devtools.timeline.frame','devtools.timeline','cc','viz'])
  await pg.wait_for_timeout(secs*1000)
  ev=json.loads(await b.stop_tracing())['traceEvents']
  draw=sum(1 for e in ev if e.get('name') in ('DrawFrame',) )
  sub=sum(1 for e in ev if e.get('name')=='Graphics.Pipeline' and e.get('ph')=='b')
  main=sum(e.get('dur',0) for e in ev if e.get('name') in ('FunctionCall','FireAnimationFrame','UpdateLayoutTree','Paint','Layout','PrePaint','Layerize'))/1000
  return round(max(draw,sub)/secs,1),round(main/secs,1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':448,'height':780},device_scale_factor=2.625,is_mobile=True)).new_page()
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    await pg.goto(URL);await pg.wait_for_timeout(1500)
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.nw3=1;s.tipSkill=1;document.getElementById('ov').hidden=true;G.show('map')}")
    await pg.wait_for_timeout(6000)
    print('map idle          : frames/s, main-thread ms/s =',await frames(b,pg))
    await pg.evaluate("()=>G.startBattle(G.stageCfg(3))");await pg.wait_for_timeout(16000)
    print('battle, your turn : frames/s, main-thread ms/s =',await frames(b,pg))
    await pg.evaluate("()=>{G.S.ch[0]=100;}");await pg.evaluate("()=>{const t=document.querySelector('#team .hero');t.classList.add('ready')}")
    await pg.wait_for_timeout(5000)
    print('battle, hero ready (after 8 s): frames/s, main ms/s =',await frames(b,pg))
    await pg.evaluate("()=>{document.getElementById('retreat').click()}");await pg.wait_for_timeout(500)
    print('battle, paused    : frames/s, main-thread ms/s =',await frames(b,pg))
    await b.close()
asyncio.run(main())
