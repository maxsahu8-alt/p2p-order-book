import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
B=[{"id":"B1","kind":"bank","name":"Icici bank","upi":"x@icici","accNo":"XXXX0021","type":"Bank","opening":200000,"time":now-30*864e5,"limits":{"UPI":100000}},
{"id":"B9","kind":"bank","name":"Ghar cash","type":"Cash","opening":12000,"time":now-30*864e5}]
O=[]
for i,n in enumerate(["Raju","Amit","Raju","Neha"]):
  O.append({"id":"O%d"%i,"side":"SELL" if i%2==0 else "BUY","coin":"USDT","qty":100,"rate":93.0+(0.5 if i%2 else 0),"status":"Completed","time":now-(i+1)*3600e3,"cp":n,"splits":[{"bank":"B1","amt":9300,"method":"UPI"}],"pay":"UPI"})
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
      return await pg.evaluate("""(q)=>{const o=document.createElement('div');document.body.appendChild(o);let ok=false;try{ok=laAnswer(q,o)}catch(e){}const t=o.textContent,rows=o.querySelectorAll('.pxr').length;o.remove();return {ok,t,rows}}""",q)
    r=await run("rate 93 pe 2 lakh me kitna usdt");chk("2 lakh at 93 = 2150.54 USDT","2,150.54" in r["t"])
    r=await run("1000 usdt kitne rupaye");chk("1000 USDT converted with your sell rate","93,000" in r["t"].replace(" ","") or "93,0" in r["t"])
    r=await run("50000 rupaye me kitna usdt");chk("rupees to USDT","USDT" in r["t"] and "537" in r["t"])
    r=await run("sabse zyada order kisne diya");chk("most orders = Raju with 2",r["t"].find("Raju")>0 and "Raju: 2" in r["t"])
    r=await run("last 3 orders");chk("last 3 orders shown as 3 rows",r["rows"]==3)
    r=await run("cash kitna hai");chk("cash balance from the Cash account","12,000" in r["t"])
    r=await run("buy rate sell rate difference");chk("spread","Spread" in r["t"] or "Farak" in r["t"])
    r=await run("aaj kitne cancel hue");chk("cancel count answer","cancel" in r["t"].lower())
    r=await run("tu kya kya kar sakta hai");chk("capabilities list","profit" in r["t"])
    r=await run("aaj ka profit");chk("old answers untouched","profit" in r["t"].lower())
    r=await run("Raju ko 500 usdt 93 pe becha");chk("an entry command is not hijacked","taiyaar" in r["t"].lower() or "ready" in r["t"].lower())
    for q,w,nw in [("what is today's profit","Today","Aaj"),("what is my total balance","Balance","Kul"),("how many orders were cancelled today","cancelled","cancel,"),("show last 3 orders","Latest","Aakhri"),("how much usdt do I have left","USDT","bacha")]:
      r=await run(q);chk("English question gets an English answer: "+q,w in r["t"] and nw not in r["t"])
    for q,w in [("aaj ka profit","Aaj"),("aaj kitne cancel hue","Aaj"),("mera balance kitna hai","Kul")]:
      r=await run(q);chk("Hinglish question gets a Hinglish answer: "+q,w in r["t"])
    chk("no page errors",not errs)
    if errs:print(errs)
    await b.close()
  print("FAILED",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
