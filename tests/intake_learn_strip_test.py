import asyncio, json, os
src=open(os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py").read().split("async def main")[0]
ns={"__file__":os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py"};exec(compile(src,"s2","exec"),ns)
SET=ns["SET"];FX=ns["FX"];now=ns["now"];APP=ns["APP"]
from playwright.async_api import async_playwright
PAY="Transaction Successful\n11:27 pm on 18 Dec 2026\nPaid to\nShaharukh Nisar Tadavi\nTransfer Details\nPhonePe Transaction ID\nT2612182327175999064140\nDebited from\nXXXXXX2594 %s\nUTR: 385952963514\nSend Again View History Split Expense Share Receipt\n"
def ORD(total,qty,rate):
    return open(FX+"order_buy_split.txt").read().replace("31,905.25",total).replace("98.17",rate).replace("325 USDT",qty+" USDT").replace("MOHAMMED ILIYAZ HUSSAIN","Shaharukh Tadavi").replace("10/10/2026 01:13:09","18/12/2026 23:10:00")
async def run(b,texts,names,init="",strip=None):
  ctx=await b.new_context(viewport={"width":390,"height":900});pg=await ctx.new_page();errs=[]
  pg.on("pageerror",lambda e:errs.append(str(e)))
  await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
  recs=[SET,{"id":"B1","kind":"bank","name":"SBI","bankName":"SBI","accNo":"XXXXXX2594","type":"Bank","opening":100000,"time":now-30*864e5}]
  await pg.add_init_script(f"if(!localStorage.getItem('p2p_orders_v1'))localStorage.setItem('p2p_orders_v1',{json.dumps(json.dumps(recs))});"+init)
  await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
  await pg.evaluate("window.__T=%s"%json.dumps(texts))
  st="" if strip is None else "createImageBitmap=async()=>({width:720,height:1560});ixZoomCrop=async()=>new Blob(['x']);ixZoomReadBlob=async()=>%s;"%json.dumps(strip)
  await pg.evaluate("void(()=>{ixOcr=async(it)=>({text:window.__T[it.file.name]||'',conf:92,engine:'Tesseract',status:'ok'});assetsApi={upload:async()=>({id:'a'+Math.random()})};"+st+"})()")
  await pg.evaluate("goPage('intake')");await pg.wait_for_timeout(300)
  mk=lambda n,k:{"name":n,"mimeType":"image/png","buffer":bytes([k]*40)}
  await pg.set_input_files("#i2-file",[mk(n,i+1) for i,n in enumerate(names)]);await pg.wait_for_timeout(3000)
  return pg,errs
AMT="ixS.items.filter(x=>x.pay).map(x=>x.pay.amount).join()"
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # B: the enlarged strip reads the rupee sign as its own symbol
    pg,e=await run(b,{"a.png":PAY%"7600"},["a.png"],strip="Shaharukh Tadavi ~600")
    chk("B strip says ~600: amount becomes 600",await pg.evaluate(AMT)=="600")
    chk("B no question asked",await pg.evaluate("!document.querySelector('.ixamtchk')"))
    pg,e=await run(b,{"a.png":PAY%"7600"},["a.png"],strip="Shaharukh Tadavi ₹7,600")
    chk("B strip confirms ₹7,600: stays 7600",await pg.evaluate(AMT)=="7600")
    chk("B and does not ask",await pg.evaluate("!document.querySelector('.ixamtchk')"))
    pg,e=await run(b,{"a.png":PAY%"7600"},["a.png"],strip="")
    chk("B strip unreadable: still asks",await pg.evaluate("!!document.querySelector('.ixamtchk')"))
    chk("B no errors",not e)
    # A: learning. Two taps on 'cut' for PhonePe, then it applies by itself and can be undone
    pg,e=await run(b,{"a.png":PAY%"7600"},["a.png"])
    await pg.evaluate("[...document.querySelectorAll('.ixamtchk button')].find(x=>x.textContent.startsWith('₹600')).click()");await pg.wait_for_timeout(1200)
    L=json.loads(await pg.evaluate("localStorage.getItem('p2p_amtlearn')||'{}'"))
    chk("A first tap is remembered for PhonePe",L.get("PhonePe",{}).get("cut")==1)
    pg,e=await run(b,{"a.png":PAY%"7600"},["a.png"],init="localStorage.setItem('p2p_amtlearn','{\"PhonePe\":{\"cut\":2,\"kept\":0}}');")
    chk("A after 2 earlier choices the amount is taken as 600",await pg.evaluate(AMT)=="600")
    chk("A the card says it did that and offers to undo",await pg.evaluate("[...document.querySelectorAll('.ixamtchk')].some(x=>x.textContent.includes('chose this 2 times')&&x.textContent.includes('No, ₹7,600 is right'))"))
    await pg.evaluate("[...document.querySelectorAll('.ixamtchk button')].find(x=>x.textContent.startsWith('No')).click()");await pg.wait_for_timeout(1200)
    chk("A undo gives 7600 back",await pg.evaluate(AMT)=="7600")
    L=json.loads(await pg.evaluate("localStorage.getItem('p2p_amtlearn')"))
    chk("A and counts it as a 'kept'",L["PhonePe"]["kept"]==1)
    chk("A no errors",not e)
    # C: the difference is explained
    pg,e=await run(b,{"p.png":PAY%"₹48,742","o.png":ORD("48,762.45","495","98.52")},["p.png","o.png"])
    t=await pg.evaluate("(document.querySelector('.ixdiff')||{textContent:'NONE'}).textContent")
    print(t[:300])
    chk("C short payment is explained with both numbers",("less than the order" in t) and "₹48,742" in t and "₹48,762.45" in t)
    pg,e=await run(b,{"p.png":PAY%"₹49,500","o.png":ORD("50,000.00","507","98.52")},["p.png","o.png"])
    t=await pg.evaluate("(document.querySelector('.ixdiff')||{textContent:'NONE'}).textContent")
    chk("C 1% gap points to TDS",("TDS" in t))
    pg,e=await run(b,{"p.png":PAY%"₹48,742.45","o.png":ORD("48,742.45","495","98.46")},["p.png","o.png"])
    chk("C exact match: no explanation box",await pg.evaluate("!document.querySelector('.ixdiff')"))
    # A2: a UPI id you already saved for this person counts as the name match
    pg=await b.new_page();await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    JS="""k=>{if(k)orders.push({id:'OV1',side:'BUY',cp:'Shaharukh Nisar Tadavi',vpa:'xxxxxx3963@ptsbi',status:'Completed'});
      const X={pay:{amount:600,utr:'385952963514',status:'SUCCESS',dir:'out',receiver:'S Tadavi',vpa:'xxxxxx3963@ptsbi',date:'2026-12-18',time:'23:27',method:'UPI'},flags:[],ord:{id:'6b25686b457ce300012da822',fiat:600,side:'BUY',seller:'Shaharukh Nisar Tadavi',status:'COMPLETED',when:'2026-12-18 23:10'}};
      return verCompare(X,{side:'BUY'}).fields.find(f=>f.k==='seller').res}"""
    r0=await pg.evaluate(JS,False)
    r1=await pg.evaluate(JS,True)
    print("seller field without / with saved UPI id:",r0,r1)
    chk("A2 without a saved id the short name is not a full match",r0!="MATCH")
    chk("A2 with the UPI id saved for him it matches",r1=="MATCH")
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
