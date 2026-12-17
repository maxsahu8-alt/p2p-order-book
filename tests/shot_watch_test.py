import asyncio,sys
from playwright.async_api import async_playwright
APP="/home/claude/p2p-tracker.html";F=[]
def chk(n,ok):
    print(("PASS " if ok else "FAIL ")+n)
    if not ok:F.append(n)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await (await b.new_context(viewport={"width":390,"height":800})).new_page()
        errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
        await pg.add_init_script("""window.__calls=[];window.__st='off';window.__pull=[];window.P2PNative={pullGallery(h){window.__pull.push(h)},shotState(){return window.__st},setShotWatch(on){window.__calls.push(on);window.__st=on?'perm':'off'}}""")
        await pg.goto("file://"+APP);await pg.wait_for_timeout(1800)
        await pg.evaluate("goPage('settings')");await pg.wait_for_timeout(400)
        chk("row is switched on inside the Android app",await pg.evaluate("document.getElementById('st-shot-row').hidden===false"))
        await pg.evaluate("document.getElementById('st-shot').click()");await pg.wait_for_timeout(900)
        chk("turning on calls the phone side",await pg.evaluate("JSON.stringify(window.__calls)")=="[true]")
        chk("shows the allow-photo hint",await pg.evaluate("document.getElementById('st-shot-sub').textContent.includes('Allow photo access')"))
        await pg.evaluate("window.P2PShotState('on')")
        chk("on state text",await pg.evaluate("document.getElementById('st-shot-sub').textContent.startsWith('On.')"))
        chk("gallery button shows in the app",await pg.evaluate("document.getElementById('i2-gal').hidden===false"))
        await pg.evaluate("goPage('intake')");await pg.evaluate("document.getElementById('i2-gal').click()")
        chk("button asks the phone for the last 24 hours",await pg.evaluate("JSON.stringify(window.__pull)")=="[24]")
        pg2=await (await b.new_context()).new_page()
        await pg2.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
        await pg2.goto("file://"+APP);await pg2.wait_for_timeout(1800)
        chk("hidden outside the Android app",await pg2.evaluate("(()=>{const r=document.getElementById('st-shot-row');return r.hidden||getComputedStyle(r).display==='none'})()"))
        chk("no page errors",not errs)
        await b.close()
    print("ALL OK" if not F else "FAILS %d"%len(F))
asyncio.run(main())
