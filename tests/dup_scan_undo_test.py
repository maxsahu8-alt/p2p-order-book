import asyncio, json, os
d=os.path.dirname(os.path.abspath(__file__))
src=open(d+"/intake_same_id_test.py").read().split("\nasync def main")[0]
ns={"__file__":d+"/intake_same_id_test.py"};exec(compile(src,"s4","exec"),ns)
run=ns["run"];P2=ns["P2"];OA=ns["OA"]
from playwright.async_api import async_playwright
CNT="orders.filter(o=>String(o.exId||'').toLowerCase().startsWith('aaaa1111')).length"
SEED="""(()=>{const t=Date.now()-3600e3;
recs.push({id:'D1',side:'BUY',cp:'Raj',coin:'USDT',qty:100,rate:90,status:'Completed',time:t,exId:'zzzz9999yyyy8888xxxx7777',utr:'111122223333',splits:[{bank:'B1',amt:9000}],shots:['h1']});
recs.push({id:'D2',side:'BUY',cp:'Raj',coin:'USDT',qty:100,rate:90,status:'Completed',time:t+1000,exId:'zzzz9999yyyy8888xxxx7777',shots:['h2']});
recs.push({id:'E1',side:'SELL',cp:'Amit',coin:'USDT',qty:50,rate:91,status:'Completed',time:t-5e6,exId:'qqqq1111wwww2222eeee3333'});
splitRecs();render()})()"""
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    pg,e=await run(b,{},[]) if False else (None,None)
    ctx=await b.new_context(viewport={"width":390,"height":900});pg=await ctx.new_page();errs=[]
    pg.on("pageerror",lambda x:errs.append(str(x)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file://"+ns["APP"]);await pg.wait_for_timeout(900)
    await pg.evaluate(SEED)
    await pg.evaluate("document.getElementById('dupScanBtn').click()");await pg.wait_for_timeout(200)
    n=await pg.evaluate("document.querySelectorAll('#dupScanOut .dscard').length")
    chk("scan finds the one duplicate pair (not the unrelated order)",n==1)
    await pg.evaluate("document.querySelector('[data-ds=merge]').click()")
    chk("first tap only asks to confirm",await pg.evaluate("orders.some(o=>o.id==='D1')&&orders.some(o=>o.id==='D2')"))
    await pg.evaluate("document.querySelector('[data-ds=merge]').click()");await pg.wait_for_timeout(500)
    chk("merge keeps the fuller order and removes the other",await pg.evaluate("orders.some(o=>o.id==='D1')&&!orders.some(o=>o.id==='D2')"))
    chk("screenshots of both are kept on the survivor",await pg.evaluate("orders.find(o=>o.id==='D1').shots.length")==2)
    await pg.evaluate("document.querySelector('[data-ds=undo]').click()");await pg.wait_for_timeout(500)
    chk("undo merge brings both back",await pg.evaluate("orders.some(o=>o.id==='D1'&&o.shots.length===1)&&orders.some(o=>o.id==='D2')"))
    await pg.evaluate("document.querySelector('[data-ds=notdup]').click()");await pg.wait_for_timeout(200)
    chk("'Not a duplicate' hides the pair",await pg.evaluate("document.querySelectorAll('#dupScanOut .dscard').length")==0)
    chk("no page errors (scan)",not errs)
    # undo a Smart intake save
    pg,e=await run(b,{"p.png":P2("385952963514"),"a.png":OA},["p.png","a.png"])
    await pg.evaluate("ixS.groups[0].save=null;ixSave(ixS.groups[0],true).then(r=>{ixS.groups[0].save=r;ixDraw()})");await pg.wait_for_timeout(700)
    chk("saved: one order",await pg.evaluate(CNT)==1)
    chk("card shows UNDO THIS SAVE",await pg.evaluate("!!document.querySelector('[data-ix=undo]')"))
    await pg.evaluate("document.querySelector('[data-ix=undo]').click()");await pg.wait_for_timeout(700)
    chk("undo removes the new order",await pg.evaluate(CNT)==0)
    chk("card can be saved again after undo",await pg.evaluate("ixS.groups[0].saved===false&&!ixS.groups[0].save"))
    await pg.evaluate("ixSave(ixS.groups[0],true).then(r=>{ixS.groups[0].save=r;ixDraw()})");await pg.wait_for_timeout(700)
    chk("saving again after undo gives one order",await pg.evaluate(CNT)==1)
    chk("no page errors (undo)",not e)
  print("ALL OK" if ok else "FAILED")
asyncio.run(main())
