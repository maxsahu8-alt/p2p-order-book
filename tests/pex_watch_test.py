import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
B=[{"id":"B1","kind":"bank","name":"Sbi bank","type":"Bank","opening":100000,"accNo":"XXXX2594","time":now-60*864e5},
   {"id":"B2","kind":"bank","name":"Hdfc bank","type":"Bank","opening":100000,"accNo":"XXXX1234","time":now-60*864e5}]
def op(i,cp,qty,rate=93,mins=20):
  return {"id":i,"side":"SELL","coin":"USDT","qty":qty,"rate":rate,"status":"Pending","time":now-mins*60e3,"cp":cp,"splits":[],"pay":"UPI"}
O=[op("OPEN1","Neha Sharma",100),op("OPEN2","Karan",100),op("OPEN3","Meena Devi",215.0537634),op("Z1","Zed Zee",10,80),op("Z2","Zed Zee",10,80)]
recs=[{"id":"S","kind":"setting","stock":{}}]+B+O
FMT=[
 ("SBI sms","Dear UPI user A/C X2594 credited by Rs.9300.00 on 07Dec25 trf from NEHA SHARMA Refno 123456789012",9300,"NEHA SHARMA","Sbi bank"),
 ("HDFC sms","Rs. 9300.00 credited to a/c XX1234 on 07-12-25 by a/c linked to VPA neha@okaxis (UPI Ref No 123456789012).",9300,"","Hdfc bank"),
 ("ICICI sms","ICICI Bank Acct XX021 credited with Rs 9,300.00 on 07-Dec-25 from NEHA SHARMA. UPI:123456789012",9300,"NEHA SHARMA",None),
 ("Axis sms","INR 9300.00 credited to A/c no. XX1234 on 07-12-25 07:20:11 IST. Info- UPI/P2A/123456789012/NEHA SHARMA",9300,"NEHA SHARMA","Hdfc bank"),
 ("Kotak sms","Received Rs.9,300.00 in your Kotak Bank AC X1234 from neha@ybl on 07-12-25.UPI Ref:1234",9300,"","Hdfc bank"),
 ("PhonePe","Received ₹9,300 from Neha Sharma",9300,"Neha Sharma",None),
 ("GPay","Neha Sharma paid you ₹9,300",9300,"Neha Sharma",None),
 ("Paytm","₹9,300 received from Neha Sharma",9300,"Neha Sharma",None),
 ("BHIM","Received INR 1.00 in your State Bank Of India account(XX2594) from Neha Sharma on 07-12-25",1,"Neha Sharma","Sbi bank"),
]
NEG=["Rs.500 debited from a/c XX2594 on 07-12-25","₹1 has been sent to 9522881143@upi","Your OTP is 123456 do not share","Money transfer successful ₹1 has been sent to abc@upi"]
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
    # ---- 6 formats
    for name,t,a,snd,bank in FMT:
      r=await pg.evaluate("(t)=>{const x=pexParseAlert(t);return x?{a:x.a,snd:pexSenderOf(t),bank:(pexBankOf(t)||{}).name||null}:null}",t)
      chk("format "+name,r is not None and r["a"]==a and r["snd"]==snd and r["bank"]==bank)
    for t in NEG:
      r=await pg.evaluate("(t)=>pexParseAlert(t)",t);chk("ignored: "+t[:40],r is None)
    await pg.evaluate("""()=>{window.__q=[];window.P2PNative={payWatchGet:()=>'1',payWatchSet(){},payTake:()=>{const q=JSON.stringify(window.__q);window.__q=[];return q}}}""")
    cnt=[0]
    async def alert(txt,amt,t=None):
      cnt[0]+=1
      await pg.evaluate("([txt,amt,n])=>{window.__q=[{a:amt,s:txt,t:Date.now()+n*2000,p:'x'}];pexPayPoll()}",[txt,amt,cnt[0]]);await pg.wait_for_timeout(250)
    # ---- 1 bank gets assigned, 5 alias learning
    await alert("Received INR 9300.00 in your State Bank Of India account(XX2594) from Neha Sharma",9300)
    chk("card names the bank",await pg.locator("#pxPay").count()==1 and "Sbi bank" in await pg.locator("#pxPay").inner_text())
    await pg.locator("#pxPay button.ok").click();await pg.wait_for_timeout(700)
    o=await pg.evaluate("orders.find(o=>o.id==='OPEN1')")
    chk("order completed",o["status"]=="Completed")
    chk("bank from the alert is assigned to the order",len(o.get("splits",[]))==1 and o["splits"][0]["bank"]=="B1")
    # ---- 3 third-party
    await alert("Received ₹9,300 from Rahul Verma",9300)
    txt=await pg.locator("#pxPay").inner_text()
    chk("third-party warning shows",("third-party" in txt.lower() or "alag" in txt.lower()) and "Karan" in txt)
    chk("button says complete anyway",await pg.locator("#pxPay button.warn").count()==1)
    await pg.locator("#pxPay button.warn").click();await pg.wait_for_timeout(600)
    # alias learned: same sender is accepted for Karan next time
    await pg.evaluate("orders.push({id:'K2',side:'SELL',coin:'USDT',qty:55,rate:100,status:'Pending',time:Date.now()-60000,cp:'Karan',splits:[]})")
    m=await pg.evaluate("pexMatchPay({a:5500,s:'Received ₹5,500 from Rahul Verma',t:Date.now()})")
    chk("learned: that sender is now known for Karan, no warning",len(m["c"])==1 and m["c"][0]["hit"] and not m["c"][0]["third"])
    # ---- 2 partial payment
    await alert("Received ₹5,000 from Meena Devi",5000)
    chk("partial card offered",await pg.locator("#pxPay button[data-part]").count()==1)
    await pg.locator("#pxPay button[data-part]").click();await pg.wait_for_timeout(400)
    left=await pg.evaluate("(()=>{const o=orders.find(x=>x.id==='OPEN3');return Math.round(orderTotal(o)-JSON.parse(localStorage.getItem('p2p_pxpart'))['OPEN3'].reduce((a,b)=>a+b,0))})()")
    chk("15,000 left after 5,000",left==15000)
    await alert("Received ₹15,000 from Meena Devi",15000)
    chk("rest of the money matches the same order",await pg.locator("#pxPay button.ok").count()==1 and "Meena" in await pg.locator("#pxPay").inner_text())
    await pg.locator("#pxPay button.ok").click();await pg.wait_for_timeout(500)
    chk("order completes after the rest arrives",await pg.evaluate("orders.find(o=>o.id==='OPEN3').status")=="Completed")
    # ---- 5 dismissals teach it to stop asking when unsure
    for i in range(2):
      await alert("Received ₹800 from Zed Zee",800);
      if await pg.locator("#pxPay button[data-x]").count():await pg.locator("#pxPay button[data-x]").click()
    await pg.evaluate("document.getElementById('pxPay')&&document.getElementById('pxPay').remove()")
    await alert("Received ₹800 from Zed Zee",800)
    chk("after two 'Not now' the same unsure sender stops asking",await pg.locator("#pxPay").count()==0)
    # ---- 7 paid but still open
    await pg.evaluate("localStorage.setItem('p2p_pxpaid',JSON.stringify({Z1:Date.now()-11*60000}))")
    chk("paid-but-open order is found after 10 minutes",await pg.evaluate("pexPaidWaiting().length")==1)
    chk("attention list nudges to release the coin",await pg.evaluate("brInsights().some(x=>/Release|release/.test(x.t))"))
    chk("no page errors",not errs)
    if errs:print(errs)
    await b.close()
  print("FAILS",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
