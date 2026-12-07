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
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    await pg.evaluate("sheets.profile()");await pg.wait_for_timeout(300)
    chk("title says Profile",(await pg.locator(".pfw h3").inner_text())=="Profile")
    chk("three sections",await pg.locator(".pfw .pfsec").count()==3)
    chk("meter starts at 0%",(await pg.locator("#pf-meter b").inner_text())=="0%")
    await pg.fill("#pf-owner","Shiv Sahu");await pg.fill("#pf-phone","9876543210");await pg.wait_for_timeout(100)
    chk("meter grows as fields fill",(await pg.locator("#pf-meter b").inner_text())=="29%")
    chk("avatar shows initials",(await pg.locator("#pf-av").inner_text())=="SS")
    await pg.fill("#pf-upi","bad upi");await pg.locator("#sf button[type=submit]").click();await pg.wait_for_timeout(200)
    chk("bad UPI is rejected, sheet stays open",await pg.locator(".pfw").count()==1)
    await pg.fill("#pf-upi","shiv@okaxis");await pg.locator("#sf button[type=submit]").click();await pg.wait_for_timeout(400)
    chk("valid profile saves and sheet closes",await pg.locator(".pfw").count()==0 and await pg.evaluate("pref('owner')")=="Shiv Sahu" and await pg.evaluate("pref('myUpi')")=="shiv@okaxis")
    await pg.evaluate("sheets.profile()");await pg.wait_for_timeout(300)
    chk("saved values come back",(await pg.input_value("#pf-owner"))=="Shiv Sahu" and (await pg.locator("#pf-meter b").inner_text())=="43%")
    chk("no page errors",not errs)
    await b.close()
  print("FAILS",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
