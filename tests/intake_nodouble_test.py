import asyncio, json, os
d=os.path.dirname(os.path.abspath(__file__))
src=open(d+"/intake_same_id_test.py").read().split("\nasync def main")[0]
ns={"__file__":d+"/intake_same_id_test.py"};exec(compile(src,"s3","exec"),ns)
run=ns["run"];P2=ns["P2"];OA=ns["OA"];ORD=ns["ORD"]
from playwright.async_api import async_playwright
CNT="orders.filter(o=>String(o.exId||'').toLowerCase().startsWith('aaaa1111')).length"
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # double tap: two saves at the same moment make one order
    pg,e=await run(b,{"p.png":P2("385952963514"),"a.png":OA},["p.png","a.png"])
    print(await pg.evaluate("ixS.groups.map(g=>g.cmp.overall+' '+g.risk.level+' dups='+g.dups.length).join(' | ')"))
    await pg.evaluate("Promise.all([ixSave(ixS.groups[0],true),ixSave(ixS.groups[0],true)])");await pg.wait_for_timeout(600)
    chk("double tap on Save makes one order",await pg.evaluate(CNT)==1)
    # the card was drawn before another save: saved flag lost, order exists -> no second order
    await pg.evaluate("ixS.groups[0].saved=false;ixS.groups[0].target=null");
    r=await pg.evaluate("ixSave(ixS.groups[0],false)");await pg.wait_for_timeout(400)
    print(r)
    chk("saving the same exchange order again does not create another",await pg.evaluate(CNT)==1)
    # forced save still attaches to the existing order, not a new one
    await pg.evaluate("ixS.groups[0].saved=false;ixS.groups[0].target=null;ixSave(ixS.groups[0],true)");await pg.wait_for_timeout(500)
    chk("even a forced save attaches instead of duplicating",await pg.evaluate(CNT)==1)
    # one character of the exchange order ID misread: warns about the saved order
    pg,e=await run(b,{"a.png":OA},["a.png"],orders_js="orders.push({id:'OS1',side:'BUY',cp:'Shaharukh Tadavi',qty:495,rate:98.47,coin:'USDT',time:Date.now()-3600e3,exId:'aaaa1111aaaa2222bbbb3334',status:'Completed'})")
    r=await pg.evaluate("ixS.groups.map(g=>g.dups.map(x=>x.msg).join(' | ')).join(' || ')");print(r)
    chk("ID differing by one character from a saved order with same amount is flagged",("one character" in r))
    chk("no page errors",not e)
  print("ALL OK" if ok else "FAILED")
asyncio.run(main())
