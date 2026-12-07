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
    sz=lambda:pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.vaorb'),'::after').width)")
    await pg.evaluate("document.querySelector('#vaBox').dataset.st='idle'");await pg.wait_for_timeout(900);d=await sz()
    chk("idle is a small dot",d<40)
    await pg.evaluate("document.querySelector('#vaBox').dataset.st='think'");await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('#vaBox').dataset.st='speak'");await pg.wait_for_timeout(1000)
    chk("speaking grows into a big orb",await sz()>120)
    chk("voice screen is full screen",await pg.evaluate("document.querySelector('.vacard').getBoundingClientRect().height>innerHeight*.9"))
    await pg.evaluate("VOICE.stop()");await pg.wait_for_timeout(700)
    chk("closing removes it and nothing errors",await pg.evaluate("!document.querySelector('#vaBox')") and not errs)
    if errs:print(errs)
    await b.close()
  print("FAILED",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
