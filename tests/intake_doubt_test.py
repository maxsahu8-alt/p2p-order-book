# a cancelled-looking order gets a "double-check" note with a one-tap fix; calm checks fold away
import asyncio, json, time, os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
FX=os.path.dirname(os.path.abspath(__file__))+"/fixtures/"
T={"a.png":open(FX+"order_kucoin_awaiting.txt").read().replace("Awaiting Payment from the Other Party","Order Cancelled"),"o.png":open(FX+"order_kucoin_buy_10731.txt").read(),"p.png":open(FX+"pay_gpay_to_header_10731.txt").read()}
now=int(time.time()*1000)
RECS=[{"id":"B1","kind":"bank","name":"Axis","bankName":"Axis Bank","accNo":"917020037417410","type":"Bank","opening":100000,"time":now-30*864e5}]
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":900});errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.add_init_script("localStorage.setItem('p2p_orders_v1',%s)"%json.dumps(json.dumps(RECS)))
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    await pg.evaluate("setPref('owner','Shiv Sahu');setPref('ixAuto','0')")
    await pg.evaluate("window.__T=%s"%json.dumps(T))
    await pg.evaluate("void(()=>{ixOcr=async(it)=>({text:window.__T[it.file.name]||'',conf:92,engine:'ML Kit',status:'ok'});assetsApi={upload:async()=>({id:'a'+Math.random()})}})()")
    await pg.evaluate("goPage('intake')");await pg.wait_for_timeout(300)
    mk=lambda n,k:{"name":n,"mimeType":"image/png","buffer":bytes([k]*40)}
    await pg.set_input_files("#i2-file",[mk("o.png",1),mk("p.png",2)]);await pg.wait_for_timeout(3500)
    chk("a calm verified deal folds its checks into one line","All checks passed" in await pg.inner_text(".ixcalm>summary"))
    chk("a calm deal has no double-check note",await pg.evaluate("!document.querySelector('.ixdoubt')"))
    chk("numbers and details sit in the one fold, closed",await pg.evaluate("!!document.querySelector('.ixcalm .ixnum')&&!document.querySelector('.ixcalm').open"))
    chk("there is only one fold in the result card",await pg.evaluate("document.querySelectorAll('.vres details').length===1"))
    await pg.click("#i2-clear");await pg.wait_for_timeout(300)
    await pg.set_input_files("#i2-file",[mk("a.png",3)]);await pg.wait_for_timeout(3500)
    chk("order that reads as cancelled shows double-check note",await pg.evaluate("!!document.querySelector('.ixdoubt')"))
    await pg.click('[data-ix="notcancel"]');await pg.wait_for_timeout(500)
    chk("one tap marks it ongoing and the note goes",await pg.evaluate("!document.querySelector('.ixdoubt')&&ixS.groups[0].cancelOnly===false&&ixStatusOf(ixS.groups[0].X.ord.status)==='Pending'"))
    await pg.click('[data-ix="recheck"]');await pg.wait_for_timeout(1500)
    chk("the correction survives a recheck",await pg.evaluate("ixS.groups[0].cancelOnly===false"))
    chk("no page errors",not errs)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
