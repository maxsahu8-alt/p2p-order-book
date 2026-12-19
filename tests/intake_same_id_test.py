import asyncio, json, os, re
src=open(os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py").read().split("async def main")[0]
ns={"__file__":os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py"};exec(compile(src,"s2","exec"),ns)
SET=ns["SET"];FX=ns["FX"];now=ns["now"];APP=ns["APP"]
from playwright.async_api import async_playwright
PAY="Transaction Successful\n11:27 pm on %s\nPaid to\n%s\nSent to > PaytM - XXXXXX3963@ptsbi\nTransfer Details\nPhonePe Transaction ID\n%s\nDebited from\nXXXXXX2594 %s\nUTR: %s\nSend Again View History Split Expense Share Receipt\n"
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

TX="T2612182327175999064140"
def P2(utr,tx=TX,amt="₹48,742",name="Shaharukh Nisar Tadavi"):
    return PAY%("18 Dec 2026",name,tx,amt,utr)
OA=ORD("Shaharukh Tadavi","AAAA1111aaaa2222bbbb3333");OB=ORD("Rahul Verma","BBBB4444cccc5555dddd6666")
SAVED="orders.push({id:'OS1',side:'BUY',cp:'Shaharukh Tadavi',exId:'aaaa1111aaaa2222bbbb3333',utr:%s,txnId:%s,status:'Completed'})"
PAIRED="ixS.groups.some(g=>g.pays.length&&g.order&&String(g.X.ord.id).toLowerCase().startsWith('%s'))"
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # same amount order B arrives, but the payment's UTR is already recorded for order A
    pg,e=await run(b,{"p.png":P2("385952963514"),"b.png":OB},["p.png","b.png"],orders_js=SAVED%(json.dumps("385952963514"),json.dumps("")))
    chk("same UTR already saved for order A: it is not paired with order B",not await pg.evaluate(PAIRED%"bbbb4444"))
    pg,e=await run(b,{"p.png":P2("999988887777"),"b.png":OB},["p.png","b.png"],orders_js=SAVED%(json.dumps("385952963514"),json.dumps(TX)))
    chk("same transaction ID already saved for order A (UTR different): not paired with B",not await pg.evaluate(PAIRED%"bbbb4444"))
    pg,e=await run(b,{"p.png":P2("385952963514"),"b.png":OB},["p.png","b.png"],orders_js=SAVED%(json.dumps("111122223333"),json.dumps("TXXXX00000000000000000")))
    chk("control: nothing saved for this UTR: payment and B are paired",await pg.evaluate(PAIRED%"bbbb4444"))
    # the payment really is order A's (already saved for A): with A and B in the batch it goes to A
    pg,e=await run(b,{"p.png":P2("385952963514"),"a.png":OA,"b.png":OB},["p.png","a.png","b.png"],orders_js=SAVED%(json.dumps("385952963514"),json.dumps(TX)))
    chk("UTR saved for order A: the payment goes to A, not B",await pg.evaluate(PAIRED%"aaaa1111") and not await pg.evaluate(PAIRED%"bbbb4444"))
    # the warning when only the payment is added
    pg,e=await run(b,{"p.png":P2("999988887777")},["p.png"],orders_js=SAVED%(json.dumps("385952963514"),json.dumps(TX)))
    r=await pg.evaluate("ixS.groups.map(g=>g.risk.reasons.join(' | ')).join(' || ')")
    print(r)
    chk("a transaction ID that was already used raises 'Duplicate transaction ID'",("Duplicate transaction ID" in r))
    # the same payment twice in one batch, UTR misread differently the second time
    pg,e=await run(b,{"p.png":P2("385952963514"),"q.png":P2("385952963517")},["p.png","q.png"])
    chk("same transaction ID in two screenshots counts once",await pg.evaluate("ixS.groups.length")==1)
    chk("no errors",not e)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
if __name__=="__main__":asyncio.run(main())
