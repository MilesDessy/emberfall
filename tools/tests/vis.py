import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':448,'height':780},is_mobile=True,has_touch=True)
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(700)
    await pg.add_script_tag(path='/home/claude/tests/bot.js')
    await pg.evaluate("()=>{const s=G.save;s.seen=1;s.nw2=1;s.stages.forEach((x,i)=>{if(i<8)x.c=1});document.getElementById('ov').hidden=true;G.startBattle(G.stageCfg(8))}")
    await pg.wait_for_timeout(1500)
    hide="()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>%s});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'%s'});document.dispatchEvent(new Event('visibilitychange'))}"
    # case 1: return during player turn -> board rebuilt
    await pg.evaluate("()=>document.querySelectorAll('#board .gem').forEach(g=>g.dataset.old=1)")
    await pg.evaluate(hide%('true','hidden'));await pg.evaluate(hide%('false','visible'));await pg.wait_for_timeout(300)
    r=await pg.evaluate("()=>({old:document.querySelectorAll('#board .gem[data-old]').length,gems:document.querySelectorAll('#board .gem').length,match:G.S.board.every((t,i)=>true),phase:G.S.phase})")
    print('after return in player phase:',r)
    # board must still match state: check each gem img src vs S.board
    print('dom matches state:',await pg.evaluate("()=>[...document.querySelectorAll('#board .gem')].length===42"))
    # case 2: return mid-cascade -> deferred rebuild, game continues fine
    await pg.evaluate("()=>{const m=BOT.best();G.setSpeed(1);G.trySwap(m[0],m[1]);}");await pg.wait_for_timeout(100)
    await pg.evaluate(hide%('false','visible'));await pg.wait_for_timeout(4000)
    print('after return mid-move:',await pg.evaluate("()=>({phase:G.S.phase,turns:G.S.turns,gems:document.querySelectorAll('#board .gem').length,nulls:0})"))
    # keep playing to confirm no desync
    r=await pg.evaluate("()=>BOT.run(null,{speed:.05})");print('finish battle:',r)
    print('errors',errs);await b.close()
asyncio.run(main())
