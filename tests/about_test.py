import asyncio
from playwright.async_api import async_playwright
APP="/home/claude/p2p-tracker.html";F=[]
def chk(n,ok):
    print(("PASS " if ok else "FAIL ")+n)
    if not ok:F.append(n)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":844})
        errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
        await pg.goto("file://"+APP);await pg.wait_for_timeout(1500)
        chk("every changelog entry is [version, date, [lines]]",await pg.evaluate("APP_LOG.every(e=>typeof e[0]==='string'&&typeof e[1]==='string'&&Array.isArray(e[2]))"))
        await pg.evaluate("sheets.about()");await pg.wait_for_timeout(500)
        chk("About opens",await pg.evaluate("!document.getElementById('sheetBg').hidden&&document.getElementById('sheetBg').innerText.includes('Your P2P business')"))
        await pg.evaluate("closeSheet()")
        await pg.evaluate("goPage('settings')");await pg.wait_for_timeout(300)
        chk("no page errors",not errs)
        await b.close()
    print("ALL OK" if not F else "FAILS %d"%len(F))
asyncio.run(main())
