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
    await pg.goto("file://"+APP);await pg.wait_for_timeout(800)
    await pg.evaluate("voiceMode()");await pg.wait_for_timeout(600)
    chk("reactor canvas is in the voice screen",await pg.evaluate("!!document.querySelector('#vaBox .vajv')"))
    snap="(()=>{const c=document.querySelector('.vajv');return c.toDataURL().length+':'+c.toDataURL().slice(-40)})()"
    await pg.evaluate("document.querySelector('#vaBox').dataset.st='listen'");a=await pg.evaluate(snap);await pg.wait_for_timeout(400);b2=await pg.evaluate(snap)
    chk("Pex robot (visor with two LED eyes) is in the core",await pg.evaluate("document.querySelectorAll('#vaBox .rbt .re').length===2&&!!document.querySelector('#vaBox .rbt .vis')"))
    chk("it is drawn and moves",a!=b2 and int(a.split(':')[0])>2000)
    await pg.evaluate("document.querySelector('#vaBox').dataset.st='think'");await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('#vaBox').dataset.st='speak'");await pg.wait_for_timeout(300)
    chk("voice sheet stays compact",await pg.evaluate("document.querySelector('.vacard').getBoundingClientRect().height<330"))
    await pg.evaluate("VOICE.stop()");await pg.wait_for_timeout(700)
    chk("closing removes it and nothing errors",await pg.evaluate("!document.querySelector('#vaBox')") and not errs)
    if errs:print(errs)
    await b.close()
  print("FAILED",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
