import asyncio,os,json
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
T=open(os.path.join(os.path.dirname(__file__),"fixtures","order_kucoin_awaiting.txt")).read()
C=open(os.path.join(os.path.dirname(__file__),"fixtures","order_cancel_real.txt")).read()
async def main():
  f=0
  def chk(n,c):
    nonlocal f
    print(("PASS " if c else "FAIL ")+n);f+=0 if c else 1
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page();errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    r=await pg.evaluate("(t)=>{const o=ixOrdFrom(t,80);return {st:o.status,fiat:o.fiat,mapped:ixStatusOf(o.status)}}",T)
    print(r);chk("awaiting-payment screen is Pending, not Cancelled",r["mapped"]=="Pending")
    chk("amount still read",r["fiat"]==5000)
    r=await pg.evaluate("(t)=>ixStatusOf(ixOrdFrom(t,80).status)",C);chk("a really cancelled order is still Cancelled",r=="Cancelled")
    chk("no page errors",not errs)
    await b.close()
  print("FAILS",f)
asyncio.run(main())
