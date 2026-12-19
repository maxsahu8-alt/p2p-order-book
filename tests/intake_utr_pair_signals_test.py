import asyncio, json, os, re
src=open(os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py").read().split("async def main")[0]
ns={"__file__":os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py"};exec(compile(src,"s2","exec"),ns)
SET=ns["SET"];FX=ns["FX"];now=ns["now"];APP=ns["APP"]
from playwright.async_api import async_playwright
PAY="Transaction Successful\n11:27 pm on %s\nPaid to\n%s\nSent to > PaytM - XXXXXX3963@ptsbi\nTransfer Details\nPhonePe Transaction ID\nT2612182327175999064140\nDebited from\nXXXXXX2594 %s\nUTR: %s\nSend Again View History Split Expense Share Receipt\n"
def ORD(name,idn,total="48,742.45",qty="495",rate="98.47"):
    t=open(FX+"order_buy_split.txt").read().replace("31,905.25",total).replace("98.17",rate).replace("325 USDT",qty+" USDT").replace("MOHAMMED ILIYAZ HUSSAIN",name).replace("6ac943cde50cd5000167e o\n73e",idn).replace("10/10/2026 01:13:09","18/12/2026 23:10:00")
    return t
async def run(b,texts,names,lines=None,strip=None,mtime=None,orders_js=""):
  ctx=await b.new_context(viewport={"width":390,"height":900});pg=await ctx.new_page();errs=[]
  pg.on("pageerror",lambda e:errs.append(str(e)))
  await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
  recs=[SET,{"id":"B1","kind":"bank","name":"SBI","bankName":"SBI","accNo":"XXXXXX2594","type":"Bank","opening":100000,"time":now-30*864e5}]
  await pg.add_init_script(f"if(!localStorage.getItem('p2p_orders_v1'))localStorage.setItem('p2p_orders_v1',{json.dumps(json.dumps(recs))});")
  await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
  await pg.evaluate("window.__T=%s;window.__L=%s"%(json.dumps(texts),json.dumps(lines or {})))
  st="" if strip is None else "createImageBitmap=async()=>({width:720,height:1560});ixZoomCrop=async()=>new Blob(['x']);ixZoomReadBlob=async()=>%s;"%json.dumps(strip)
  await pg.evaluate("void(()=>{ixOcr=async(it)=>({text:window.__T[it.file.name]||'',lines:window.__L[it.file.name]||null,conf:92,engine:'Tesseract',status:'ok'});assetsApi={upload:async()=>({id:'a'+Math.random()})};"+st+"})()")
  if orders_js:await pg.evaluate(orders_js)
  await pg.evaluate("goPage('intake')");await pg.wait_for_timeout(300)
  if mtime is None:
    mk=lambda n,k:{"name":n,"mimeType":"image/png","buffer":bytes([k]*40)}
    await pg.set_input_files("#i2-file",[mk(n,i+1) for i,n in enumerate(names)])
  else:
    await pg.evaluate("""a=>{const dt=new DataTransfer();a[0].forEach((n,i)=>dt.items.add(new File([new Uint8Array(40).fill(i+1)],n,{type:'image/png',lastModified:a[1]})));const inp=document.getElementById('i2-file');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}))}""",[names,mtime])
  await pg.wait_for_timeout(3000)
  return pg,errs
UTR="ixS.items.filter(x=>x.pay).map(x=>x.pay.utr).join()"
RISK="(ixS.groups[0]?ixS.groups[0].risk.reasons.join(' | '):'none')"
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  D="18 Dec 2026"
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # 4: UTR read again
    ln=lambda u:{"a.png":[["Debited from",0.1,0.40,0.5,0.43],["UTR: "+u,0.1,0.45,0.9,0.49]]}
    pg,e=await run(b,{"a.png":PAY%(D,"Shaharukh Nisar Tadavi","₹600","38595296351")},["a.png"],lines=ln("38595296351"),strip="UTR: 385952963514")
    chk("4 a lost digit is restored from the enlarged reading",await pg.evaluate(UTR)=="385952963514")
    pg,e=await run(b,{"a.png":PAY%(D,"Shaharukh Nisar Tadavi","₹600","385952963514")},["a.png"],lines=ln("385952963514"),strip="UTR: 385952963541")
    chk("4 two different 12-digit readings are flagged, not replaced",await pg.evaluate(UTR)=="385952963514" and "read two ways" in await pg.evaluate(RISK))
    pg,e=await run(b,{"a.png":PAY%(D,"Shaharukh Nisar Tadavi","₹600","385952963514")},["a.png"],lines=ln("385952963514"),strip="UTR: 385952963514")
    chk("4 agreeing readings change nothing",await pg.evaluate(UTR)=="385952963514" and "read two ways" not in await pg.evaluate(RISK))
    # 6: two orders, same amount; the UPI id decides
    OA=ORD("Shaharukh Tadavi","AAAA1111aaaa2222bbbb3333");OB=ORD("Rahul Verma","BBBB4444cccc5555dddd6666")
    for who,exp in [("Shaharukh Tadavi","AAAA1111"),("Rahul Verma","BBBB4444")]:
        pg,e=await run(b,{"p.png":PAY%(D,"Sundar K","₹48,742","385952963514"),"a.png":OA,"b.png":OB},["p.png","a.png","b.png"],orders_js="orders.push({id:'OV1',side:'BUY',cp:%s,vpa:'xxxxxx3963@ptsbi',status:'Completed'})"%json.dumps(who))
        r=await pg.evaluate("ixS.groups.filter(g=>g.pays.length).map(g=>String(g.X.ord.id||'')).join()")
        print("saved UPI id belongs to",who,"->",r)
        chk("6 payment goes to the order of "+who,exp.lower() in r.lower())
    # 7: signals
    pg,e=await run(b,{"p.png":PAY%(D,"Shaharukh Nisar Tadavi","₹600","385952963514")},["p.png"],mtime=int(__import__("datetime").datetime(2026,12,18,10,0).timestamp()*1000))
    chk("7 file older than the payment is flagged",("older than the payment" in await pg.evaluate(RISK)))
    pg,e=await run(b,{"p.png":PAY%(D,"Shaharukh Nisar Tadavi","₹600","385952963514")},["p.png"],mtime=int(__import__("datetime").datetime(2026,12,19,9,0).timestamp()*1000))
    chk("7 a normal file age is not flagged",("older than the payment" not in await pg.evaluate(RISK)))
    pg,e=await run(b,{"p.png":PAY%("18 Dec 2031","Shaharukh Nisar Tadavi","₹600","385952963514")},["p.png"])
    chk("7 a payment time in the future is flagged",("in the future" in await pg.evaluate(RISK)))
    pg,e=await run(b,{"p.png":PAY%(D,"Shaharukh Nisar Tadavi","₹1,50,000","385952963514")},["p.png"])
    chk("7 UPI above 1 lakh is flagged",("₹1,00,000" in await pg.evaluate(RISK)))
    # 8: why verified
    pg,e=await run(b,{"o.png":open(FX+"order_kucoin_buy_10731.txt").read(),"p.png":open(FX+"pay_gpay_to_header_10731.txt").read()},["o.png","p.png"])
    w=await pg.evaluate("(document.querySelector('.ixwhyv')||{textContent:'NONE'}).textContent")
    print(w)
    chk("8 a 'because' line is shown",("because" in w or "Matches so far" in w) and "amount matches the order" in w and "UTR" in w)
    chk("8 no errors",not e)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
