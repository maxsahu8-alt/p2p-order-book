import asyncio, json, os
src=open(os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py").read().split("async def main")[0]
ns={"__file__":os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py"};exec(compile(src,"s2","exec"),ns)
scen=ns["scen"];SET=ns["SET"];FX=ns["FX"];now=ns["now"]
from playwright.async_api import async_playwright
BASE="Transaction Successful\n11:%s pm on 18 Dec 2026\nPaid to\nShaharukh Nisar Tadavi\nTransfer Details\nPhonePe Transaction ID\nT26121823%s\nDebited from\nXXXXXX2594 %s\nUTR: %s\nSend Again View History Split Expense Share Receipt\n"
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  O=open(FX+"order_buy_split.txt").read().replace("31,905.25","48,742.45").replace("98.17","98.52").replace("325 USDT","495 USDT").replace("Mohammed","").replace("MOHAMMED ILIYAZ HUSSAIN","Shaharukh Tadavi").replace("10/10/2026 01:13:09","18/12/2026 23:10:00")
  b1={"id":"B1","kind":"bank","name":"SBI","bankName":"SBI","accNo":"XXXXXX2594","type":"Bank","opening":100000,"time":now-30*864e5}
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for label,r2 in [("600 read right","600"),("rupee sign read as 7 (7600)","7600"),("rupee sign kept","₹600")]:
      A=BASE%("23","23487958349840","48142","204863660037");B=BASE%("27","27175999064140",r2,"385952963514")
      pg,e=await scen(b,[SET,b1],{"a.png":A,"b.png":B,"o.png":O},["a.png","b.png","o.png"])
      g=await pg.evaluate("ixS.groups.map(g=>({n:g.items.length,part:g.partSum,amts:g.pays.map(p=>p.pay&&p.pay.amount)}))")
      print(label,g)
      chk(label+": ONE transaction (order + 2 payments)",len(g)==1 and g[0]["n"]==3)
      chk(label+": parts are 48,142 and 600",len(g)==1 and sorted(g[0]["amts"])==[600,48142])
      chk(label+": no errors",not e)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
