import asyncio
from playwright.async_api import async_playwright
APP="/home/claude/p2p-tracker.html";FX="/home/claude/p2p-order-book/tests/fixtures/";F=[]
def chk(n,ok):
    print(("PASS " if ok else "FAIL ")+n)
    if not ok:F.append(n)
async def main():
    names=[("o.png","order_kucoin_buy_10731.txt"),("p.png","pay_gpay_to_header_10731.txt"),("o2.png","order_kucoin_buy_10731.txt"),("p2.png","pay_gpay_to_header_10731.txt")]
    T={n:open(FX+f).read() for n,f in names}
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await (await b.new_context(viewport={"width":390,"height":800})).new_page()
        errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
        await pg.goto("file://"+APP);await pg.wait_for_timeout(1500)
        await pg.evaluate("T=>{window.__T=T}",T);await pg.evaluate("void(()=>{ixOcr=async(it)=>({text:window.__T[it.file.name]||'',conf:92,engine:'ML Kit',status:'ok'});assetsApi={upload:async()=>({id:'a'+Math.random()})}})()")
        await pg.evaluate("goPage('intake')")
        mk=lambda n,k:{"name":n,"mimeType":"image/png","buffer":bytes([k]*40)}
        await pg.set_input_files("#i2-file",[mk(n,i+1) for i,(n,_) in enumerate(names)]);await pg.wait_for_timeout(3500)
        chk("same order + payment twice make ONE deal",await pg.evaluate("ixS.groups.length")==1)
        chk("merge is counted",await pg.evaluate("ixS.dedup")==2)
        print(await pg.evaluate("(document.querySelector('.ixrl')||{textContent:'NONE'}).textContent"));chk('report line says merged',await pg.evaluate("document.body.textContent.includes('repeated screenshots merged')"))
        chk("no page errors",not errs)
        await b.close()
    print("ALL OK" if not F else "FAILS %d"%len(F))
asyncio.run(main())
