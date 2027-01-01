import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':412,'height':915})
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8123/index.html');await pg.wait_for_timeout(900)
    print('intro:',(await pg.evaluate("document.getElementById('card').innerText"))[:30])
    await pg.click('#go')
    print('ch2 tab disabled:',await pg.evaluate("document.querySelector('[data-ch=\"1\"]').disabled"))
    await pg.click('#nav [data-s="tower"]');print('tower:',await pg.evaluate("document.querySelector('.tw h3').textContent"))
    await pg.click('#nav [data-s="heroes"]');print('heroes head:',await pg.evaluate("document.querySelector('.hhead h2').textContent"),'recruit btns disabled:',await pg.evaluate("[...document.querySelectorAll('[data-rec]')].map(b=>b.disabled).join(',')"))
    await pg.reload();await pg.wait_for_timeout(700);print('after reload overlay hidden:',await pg.evaluate("document.getElementById('ov').hidden"),'save v',await pg.evaluate("G.save.v"))
    print('errors',errs);await b.close()
asyncio.run(main())
