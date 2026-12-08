import asyncio,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
async def main():
  f=0
  def chk(n,c):
    nonlocal f
    print(("PASS " if c else "FAIL ")+n);f+=0 if c else 1
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":844});errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file://"+APP);await pg.wait_for_timeout(1000)
    await pg.evaluate("settingsFold()")
    st=lambda n:"(()=>{const g=[...document.querySelectorAll('#p-settings .sgroup')].find(x=>x.querySelector('h3').firstChild.textContent.trim()==='%s');return g.classList.contains('cl')})()"%n
    chk("Business starts open",not await pg.evaluate(st("Business")))
    chk("Security starts folded",await pg.evaluate(st("Security")))
    await pg.evaluate("document.getElementById('p-settings').closest('section,div')&&0")
    await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup>h3')].find(h=>h.firstChild.textContent.trim()==='Security').click()")
    chk("click opens Security",not await pg.evaluate(st("Security")))
    chk("saved in storage","Security" in await pg.evaluate("localStorage.getItem('p2p_setopen')"))
    await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup>h3')].find(h=>h.firstChild.textContent.trim()==='Security').click()")
    chk("click again folds it",await pg.evaluate(st("Security")))
    await pg.reload();await pg.wait_for_timeout(1000)
    chk("choice survives reload (Security folded again)",await pg.evaluate(st("Security")))
    chk("no page errors",not errs)
    await b.close()
  print("FAILS",f)
asyncio.run(main())
