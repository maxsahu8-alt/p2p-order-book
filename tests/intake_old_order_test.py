import sys,asyncio,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from intake_same_id_test import *
FULL="orders.push({id:'OS1',side:'BUY',coin:'USDT',qty:495,rate:98.47,time:new Date('2026-12-18T23:12').getTime(),cp:'Shaharukh Tadavi',%s status:'Completed',splits:[{bank:'B1',amt:48742.45}]})"
Q="JSON.stringify(ixS.groups.map(g=>g.dups.map(d=>d.k+(d.same?'*':''))))"
async def m():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    pg,e=await run(b,{"a.png":OA},["a.png"],orders_js=FULL%"exId:'aaaa1111aaaa2222bbbb3333',")
    chk("saved exchange order seen again alone: marked already saved",'"saved*"' in await pg.evaluate(Q))
    r=await pg.evaluate("ixSave(ixS.groups[0]).then(x=>x.state)");chk("and it is not saved again",r=="skipped")
    pg,e=await run(b,{"a.png":OA},["a.png"],orders_js=FULL%"")
    chk("old order saved without exchange ID: same amount/qty/rate/time flagged",'"ord"' in await pg.evaluate(Q))
    pg,e=await run(b,{"a.png":OA},["a.png"],orders_js="")
    chk("control: nothing saved: no duplicate flag",await pg.evaluate(Q)=='[[]]')
    pg,e=await run(b,{"b.png":OB},["b.png"],orders_js=FULL%"exId:'aaaa1111aaaa2222bbbb3333',")
    chk("a different order is not flagged",'"saved' not in await pg.evaluate(Q))
    chk("no errors",not e)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(m())
