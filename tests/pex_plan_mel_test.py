import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
B=[{"id":"B1","kind":"bank","name":"Sbi bank","type":"Bank","opening":200000,"accNo":"XXXX2594","time":now-60*864e5,"limits":{"UPI":100000}},
   {"id":"B2","kind":"bank","name":"Hdfc bank","type":"Bank","opening":150000,"accNo":"XXXX1234","time":now-60*864e5,"limits":{"UPI":100000}}]
O=[]
for i in range(3):   # 60,000 paid out of Sbi by UPI in the last 5 hours
  O.append({"id":"BUY%d"%i,"side":"BUY","coin":"USDT","qty":215.0537634,"rate":93,"status":"Completed","time":now-(i+1)*3600e3-600e3,"cp":"Seller%d"%i,"splits":[{"bank":"B1","amt":20000,"method":"UPI"}],"pay":"UPI"})
O.append({"id":"SELL1","side":"SELL","coin":"USDT","qty":100,"rate":93,"status":"Completed","time":now-4000e3,"cp":"Neha","splits":[{"bank":"B2","amt":9300,"method":"UPI"}],"pay":"UPI"})
O.append({"id":"SELL2","side":"SELL","coin":"USDT","qty":50,"rate":100,"status":"Completed","time":now-1800e3,"cp":"Raju","splits":[{"bank":"B2","amt":5000,"method":"UPI"}],"pay":"UPI"})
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
    async def run(q):
      return await pg.evaluate("""(q)=>{const o=document.createElement('div');document.body.appendChild(o);let ok=false;try{ok=laAnswer(q,o)}catch(e){}const t=o.textContent;o.remove();return {ok,t}}""",q)
    # ---- 2 plan
    P=await pg.evaluate("pexPlan().map(x=>({n:x.name,left:x.left,eta:x.eta,risk:x.risk}))")
    sbi=[x for x in P if x["n"]=="Sbi bank"][0]
    chk("Sbi has 40,000 of pay-out room left",sbi["left"]==40000)
    chk("at this pace Sbi's limit ends within ~12 hours",sbi["eta"] is not None and sbi["eta"]-now<12*3600e3)
    r=await run("aaj ka bank plan");chk("plan answer lists both banks","Sbi" in r["t"] and "Hdfc" in r["t"])
    r=await run("30000 ka buy order kis bank se karu");chk("a 30,000 buy goes to Hdfc, not Sbi","Hdfc bank se" in r["t"] or "Hdfc bank" in r["t"].split("pay karo")[0][-40:] )
    r=await run("sell ke liye kaun sa bank");chk("sell recommendation present","SELL" in r["t"])
    r=await run("kaun sa bank safe hai");chk("old freeze-risk answer is not hijacked","plan" not in r["t"].lower() or r["ok"])
    ins=await pg.evaluate("brInsights().map(x=>x.t)");chk("attention list warns the Sbi limit will run out",any("Sbi" in x and ("limit" in x.lower()) for x in ins))
    t=await pg.evaluate("pexRunTool('get_bank_plan',{})");chk("AI tool get_bank_plan exists",len(t["banks"])==2)
    # ---- 4 mel
    appAt=await pg.evaluate("(()=>{const {bal,mv}=balances();const t=Date.now()-3600e3;return bal.B2-mv.filter(x=>x.bank==='B2'&&x.time>t).reduce((s,x)=>s+x.amt,0)})()")
    log=[{"k":"1|9300","t":now-3900e3,"a":9300,"snd":"Neha","bk":"B2","bal":None,"oid":"SELL1","d":0},
         {"k":"2|700","t":now-3600e3,"a":700,"snd":"Stranger","bk":"B2","bal":appAt,"oid":"","d":0}]
    await pg.evaluate("(l)=>localStorage.setItem('p2p_pxlog',JSON.stringify(l))",log)
    r=await run("aaj ka mel")
    chk("mel shows alerts and sells",r["ok"] and "9" in r["t"] and "Sell" in r["t"])
    chk("unmatched money is listed","Stranger" in r["t"] and "match" in r["t"].lower())
    chk("Complete sell with no payment alert is flagged","Raju" in r["t"] and ("alert" in r["t"].lower()))
    chk("balance that matches the bank is confirmed","Hdfc bank" in r["t"] and "✓" in r["t"])
    log[1]["bal"]=appAt-500
    await pg.evaluate("(l)=>localStorage.setItem('p2p_pxlog',JSON.stringify(l))",log)
    r=await run("aaj ka mel");chk("balance mismatch of 500 is flagged","500" in r["t"] and "Hdfc" in r["t"] and ("entry" in r["t"].lower()))
    t=await pg.evaluate("pexRunTool('get_daily_mel',{days_ago:0})");chk("AI tool get_daily_mel exists","mismatches" in t)
    chk("no page errors",not errs)
    if errs:print(errs)
    await b.close()
  print("FAILS",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
