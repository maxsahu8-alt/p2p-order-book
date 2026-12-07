import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
B=[{"id":"B1","kind":"bank","name":"Sbi bank","type":"Bank","opening":100000,"accNo":"XXXX2594","time":now-60*864e5}]
O=[{"id":"OPEN1","side":"SELL","coin":"USDT","qty":100,"rate":93,"status":"Pending","time":now-20*60e3,"cp":"Neha Sharma","splits":[],"pay":"UPI"}]
recs=[{"id":"S","kind":"setting","stock":{}}]+B+O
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
    await pg.evaluate("""()=>{window.__q=[];window.__rel=[];window.__clr=0;window.P2PNative={payWatchGet:()=>'1',payWatchSet(){},payTake:()=>{const q=JSON.stringify(window.__q);window.__q=[];return q},payRel:()=>JSON.stringify(window.__rel),payClear(){window.__clr++},
      naGet:()=>JSON.stringify(window.__na),naOpenBattery(){window.__bat=1},naOpenAccess(){window.__acc=1}};window.__na={access:true,listening:true,battery:true,notif:true}}""")
    async def run(q):
      return await pg.evaluate("""(q)=>{const o=document.createElement('div');document.body.appendChild(o);let ok=false;try{ok=laAnswer(q,o)}catch(e){}const t=o.textContent,btn=o.querySelectorAll('button.pxupi').length;o.remove();return {ok,t,btn}}""",q)
    # ---- 1 fake payment
    t0=now-9*60e3
    await pg.evaluate("(t)=>{window.__rel=[t];pexRelTick()}",t0)
    st=await pg.evaluate("pexRelState().map(x=>x.st)")
    chk("buyer paid 9 min ago, no money: alarm",st==["alarm"])
    chk("a red warning card is shown",await pg.locator("#pxAlarm").count()==1 and "release" in (await pg.locator("#pxAlarm").inner_text()).lower())
    chk("the card names the open order",("Neha" in await pg.locator("#pxAlarm").inner_text()))
    await pg.locator("#pxAlarm button").click()
    ins=await pg.evaluate("brInsights().map(x=>x.t)");chk("attention list repeats the warning",any("release" in x.lower() for x in ins))
    r=await run("buyer ka paisa aaya kya check");chk("question gets a clear 'do not release'",("NAHI" in r["t"] or "NO money" in r["t"]) and ("release" in r["t"].lower()))
    # money arrives later
    await pg.evaluate("(t)=>{window.__q=[{a:9300,s:'Received INR 9300.00 in your State Bank Of India account(XX2594) from Neha Sharma',t:t+9*60e3,p:'x'}];pexPayPoll()}",t0)
    await pg.wait_for_timeout(300)
    st=await pg.evaluate("pexRelState().map(x=>x.st)");chk("after the money arrives the warning clears",st==["ok"])
    # ---- 2 undo
    await pg.locator("#pxPay button.ok").click();await pg.wait_for_timeout(700)
    chk("order completed via the card",await pg.evaluate("orders.find(o=>o.id==='OPEN1').status")=="Completed")
    chk("undo bar appears",await pg.locator("#pxUndo").count()==1)
    chk("bank was assigned",await pg.evaluate("orders.find(o=>o.id==='OPEN1').splits.length")==1)
    await pg.locator("#pxUndo button").click();await pg.wait_for_timeout(700)
    o=await pg.evaluate("orders.find(o=>o.id==='OPEN1')")
    chk("undo puts the order back to Pending",o["status"]=="Pending")
    chk("undo removes the bank Pex assigned",len(o.get("splits",[]))==0)
    chk("undo unlinks the payment alert",await pg.evaluate("JSON.parse(localStorage.getItem('p2p_pxlog')).every(x=>!x.oid)"))
    r=await run("undo");chk("nothing left to undo is said plainly","Nothing" in r["t"] or "kuch nahi" in r["t"])
    # ---- 3 health
    r=await run("payment watch theek chal raha hai");chk("healthy status",r["ok"] and ("healthy" in r["t"] or "theek lag" in r["t"]))
    await pg.evaluate("window.__na={access:true,listening:true,battery:false,notif:true}")
    r=await run("payment watch theek chal raha hai");chk("battery problem is reported with a fix button","Battery" in r["t"] and r["btn"]>=1)
    ins=await pg.evaluate("brInsights().map(x=>x.t)");chk("attention list shows the battery problem",any("Battery" in x or "battery" in x for x in ins))
    await pg.evaluate("window.__na={access:false,listening:false,battery:true,notif:true}")
    r=await run("payment watch theek chal raha hai");chk("missing notification access is reported","access" in r["t"].lower())
    # ---- 5 privacy screen
    await pg.evaluate("sheets.paylog()");await pg.wait_for_timeout(300)
    body=await pg.locator("#sheetBody").inner_text()
    chk("privacy screen lists what was seen","Neha" in body and "9,300" in body)
    chk("privacy screen says where data stays","phone" in body.lower())
    await pg.locator("#pl-clr").click();await pg.locator("#pl-clr").click();await pg.wait_for_timeout(500)
    chk("delete everything clears the log",await pg.evaluate("(JSON.parse(localStorage.getItem('p2p_pxlog')||'[]')).length")==0)
    chk("delete everything also clears the phone side",await pg.evaluate("window.__clr")>=1)
    chk("no page errors",not errs)
    if errs:print(errs)
    await b.close()
  print("FAILS",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
