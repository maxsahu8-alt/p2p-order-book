import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
B=[{"id":"B1","kind":"bank","name":"Icici bank","type":"Bank","opening":200000,"time":now-60*864e5,"limits":{"UPI":100000}},
   {"id":"B2","kind":"bank","name":"Sbi bank","type":"Bank","opening":150000,"time":now-60*864e5,"limits":{"UPI":100000}}]
P=[{"id":"P1","kind":"party","name":"Vikram","time":now-50*864e5,"accounts":[{"id":"A1","holder":"Vikram S","upi":"vikram@okaxis","target":0}]}]
D=[{"id":"D1","kind":"pdue","party":"P1","amt":20000,"time":now-10*864e5}]
O=[]
# history: Raju is reliable (5 done), Shady cancels a lot
for i in range(5):
  O.append({"id":"R%d"%i,"side":"SELL","coin":"USDT","qty":100,"rate":93,"status":"Completed","time":now-(i+2)*864e5,"cp":"Raju","splits":[{"bank":"B1","amt":9300,"method":"UPI"}],"pay":"UPI"})
for i in range(4):
  O.append({"id":"S%d"%i,"side":"SELL","coin":"USDT","qty":100,"rate":93,"status":"Cancelled" if i<3 else "Completed","time":now-(i+2)*864e5-3600e3,"cp":"Shady","splits":[]})
# an open sell order waiting for payment
O.append({"id":"OPEN1","side":"SELL","coin":"USDT","qty":100,"rate":93,"status":"Pending","time":now-20*60e3,"cp":"Neha Sharma","splits":[],"pay":"UPI"})
O.append({"id":"OPEN2","side":"SELL","coin":"USDT","qty":100,"rate":93,"status":"Pending","time":now-15*60e3,"cp":"Karan","splits":[],"pay":"UPI"})
O.append({"id":"OPEN3","side":"SELL","coin":"USDT","qty":2000,"rate":93,"status":"Pending","time":now-10*60e3,"cp":"Newbie","splits":[],"pay":"UPI"})
recs=[{"id":"S","kind":"setting","stock":{}}]+B+P+D+O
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
    async def run(q):
      return await pg.evaluate("""(q)=>{const o=document.createElement('div');document.body.appendChild(o);let ok=false,acts=0;const ac=actionCard;actionCard=a=>{acts+=a.length;window.__acts=a};try{ok=laAnswer(q,o)}catch(e){}actionCard=ac;const t=o.textContent,btn=!!o.querySelector('.pxupi');o.remove();return {ok,t,acts,btn}}""",q)
    # ---- 3 risk
    k=await pg.evaluate("[pexRisk('Brand New',90000),pexRisk('Raju',9300),pexRisk('Shady',9300)]")
    chk("new person with a huge order is risky",k[0]["lvl"]>=2)
    chk("a reliable regular is low risk",k[1]["lvl"]<=1)
    chk("a person who cancels a lot is risky",k[2]["lvl"]>=2 and any("cancel" in x.lower() for x in k[2]["reasons"]))
    r=await run("Shady pe bharosa kar sakta hu kya");chk("risk question answered with reasons","cancel" in r["t"].lower())
    d=await pg.evaluate("ACT.add_order.d({side:'SELL',qty:1000,rate:93,counterparty:'Brand New',coin:'USDT'})")
    chk("entry card warns about a risky person","⚠" in d)
    chk("attention list flags a big open order from a new person",await pg.evaluate("brInsights().some(x=>/Newbie/.test(x.t))"))
    # ---- 4 patterns
    r=await run("kis time pe sabse zyada profit hota hai");chk("profit by hour answered",r["ok"] and "/order" in r["t"].lower())
    r=await run("kaun sa bank sabse zyada profit deta hai");chk("profit by bank answered",r["ok"] and "Icici" in r["t"])
    r=await run("kis party se sabse zyada profit hua");chk("profit by person answered",r["ok"] and "Raju" in r["t"])
    t=await pg.evaluate("pexRunTool('get_profit_patterns',{by:'hour'})");chk("AI tool for patterns exists","rows" in t)
    # ---- 1 agent
    r=await run("Vikram ko 5000 pay kar do")
    chk("agent prepares a pay card",r["acts"]==1)
    chk("agent card uses a bank with room",await pg.evaluate("window.__acts[0].type==='pay_party'&&window.__acts[0].banks[0].amount===5000"))
    chk("agent offers the UPI app button",r["btn"])
    chk("agent mentions it needs your confirm","confirm" in r["t"].lower())
    r=await run("Vikram ko 900000 pay kar do");chk("agent refuses when no bank has the money","nahi hai" in r["t"].lower() or "no bank" in r["t"].lower())
    r=await run("Vikram ko kitna dena hai");chk("normal question not hijacked","20,000" in r["t"])
    # ---- 2 payment match
    m=await pg.evaluate("[pexMatchPay({a:9300,s:'Rs.9300 credited from Neha Sharma',t:Date.now()}),pexMatchPay({a:9300,s:'Rs.9300 credited',t:Date.now()}),pexMatchPay({a:777,s:'x',t:Date.now()})]")
    chk("name in the alert picks the right order",m[0]["sure"] and m[0]["c"][0]["o"]["id"]=="OPEN1")
    chk("same amount with no name stays ambiguous (asks which)",len(m[1]["c"])==2 and not m[1]["sure"])
    chk("unknown amount matches nothing",len(m[2]["c"])==0)
    await pg.evaluate("""()=>{window.__q=[{a:9300,s:'Rs.9300 credited from Neha Sharma ref 123456789',t:Date.now(),p:'com.phonepe.app'}];window.P2PNative={payWatchGet:()=>'1',payWatchSet(){},payTake:()=>{const q=JSON.stringify(window.__q);window.__q=[];return q}}}""")
    await pg.evaluate("pexPayPoll()");await pg.wait_for_timeout(300)
    chk("a payment card shows up",await pg.locator("#pxPay").count()==1)
    await pg.locator("#pxPay button.ok").click();await pg.wait_for_timeout(600)
    st=await pg.evaluate("orders.find(o=>o.id==='OPEN1').status")
    chk("tapping Complete finishes the order",st=="Completed")
    st2=await pg.evaluate("orders.find(o=>o.id==='OPEN2').status");chk("the other open order is untouched",st2=="Pending")
    await pg.evaluate("window.__q=[{a:9300,s:'Rs.9300 credited from Neha Sharma ref 123456789',t:Math.floor(Date.now()/1000)*1000,p:'x'}]")
    seen=await pg.evaluate("(()=>{const e=window.__q[0];return 0})()")
    chk("no page errors",not errs)
    if errs:print(errs)
    await b.close()
  print("FAILS",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
