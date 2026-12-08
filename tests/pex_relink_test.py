import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
recs=[{"id":"S","kind":"setting","stock":{}},{"id":"B1","kind":"bank","name":"Sbi bank","type":"Bank","opening":100000,"accNo":"XXXX2594","time":now-60*864e5}]
async def main():
  f=0
  def chk(n,c):
    nonlocal f
    print(("PASS " if c else "FAIL ")+n);f+=0 if c else 1
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":900});errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.add_init_script("if(!localStorage.getItem('p2p_orders_v1'))localStorage.setItem('p2p_orders_v1',%s)"%json.dumps(json.dumps(recs)))
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    await pg.evaluate("""()=>{window.__q=[];window.P2PNative={payWatchGet:()=>'1',payWatchSet(){},payTake:()=>{const q=JSON.stringify(window.__q);window.__q=[];return q}}}""")
    await pg.evaluate("()=>{window.__q=[{a:5000,s:'₹5,000 received from PAVAN KUMAR TUNGALA',t:Date.now()-60000,p:'x'}];pexPayPoll()}");await pg.wait_for_timeout(300)
    chk("no order: card says nothing to complete",await pg.evaluate("!document.querySelector('#pxPay [data-o]')"))
    await pg.evaluate("document.getElementById('pxPay')&&document.getElementById('pxPay').remove()")
    await pg.evaluate("()=>{pexRelink()}");await pg.wait_for_timeout(200)
    chk("still no order: nothing offered",await pg.evaluate("!document.getElementById('pxPay')"))
    # order added later (now is after the alert)
    await pg.evaluate("""async()=>{await putRec({id:'LATE1',side:'SELL',coin:'USDT',qty:54.0540541,rate:92.5,status:'Pending',time:Date.now(),cp:'Pavan Kumar',splits:[],pay:'UPI'})}""");await pg.wait_for_timeout(300)
    await pg.evaluate("()=>{pexRelink()}");await pg.wait_for_timeout(300)
    chk("order added later: Complete button offered",await pg.evaluate("!!document.querySelector('#pxPay [data-o=\"LATE1\"]')"))
    await pg.evaluate("document.getElementById('pxPay')&&document.getElementById('pxPay').remove()")
    await pg.evaluate("()=>{pexRelink()}");await pg.wait_for_timeout(200)
    chk("offered only once",await pg.evaluate("!document.getElementById('pxPay')"))
    await pg.evaluate("()=>{pexRelink()}");await pg.wait_for_timeout(100)
    chk("no page errors",not errs)
    await b.close()
  print("FAILS",f)
asyncio.run(main())
