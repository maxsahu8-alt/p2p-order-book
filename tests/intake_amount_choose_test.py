import asyncio, json, os
src=open(os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py").read().split("async def main")[0]
ns={"__file__":os.path.dirname(os.path.abspath(__file__))+"/intake_smart2_test.py"};exec(compile(src,"s2","exec"),ns)
scen=ns["scen"];SET=ns["SET"];FX=ns["FX"];now=ns["now"]
from playwright.async_api import async_playwright
TXT="Transaction Successful\n11:27 pm on 18 Dec 2026\nPaid to\nShaharukh Nisar Tadavi\nTransfer Details\nPhonePe Transaction ID\nT2612182327175999064140\nDebited from\nXXXXXX2594 %s\nUTR: 385952963514\nSend Again View History Split Expense Share Receipt\n"
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  b1={"id":"B1","kind":"bank","name":"SBI","bankName":"SBI","accNo":"XXXXXX2594","type":"Bank","opening":100000,"time":now-30*864e5}
  async with async_playwright() as p:
    b=await p.chromium.launch()
    pg,e=await scen(b,[SET,b1],{"a.png":TXT%"7600"},["a.png"])
    chk("7600 with no sign and no comma: asks",await pg.evaluate("!!document.querySelector('.ixamtchk')"))
    chk("offers 600 as the other reading",await pg.evaluate("[...document.querySelectorAll('.ixamtchk button')].some(x=>x.textContent.includes('600 is right')&&!x.textContent.includes('7,600'))"))
    await pg.evaluate("[...document.querySelectorAll('.ixamtchk button')].find(x=>x.textContent.startsWith('₹600')).click()");await pg.wait_for_timeout(1500)
    chk("after the tap the amount is 600",await pg.evaluate("ixS.items.filter(x=>x.pay).map(x=>x.pay.amount).join()")=="600")
    chk("and it does not ask again",await pg.evaluate("!document.querySelector('.ixamtchk')"))
    chk("copy button for the raw phone text exists",await pg.evaluate("!![...document.querySelectorAll('[data-ix=copyraw]')].length"))
    chk("no errors",not e)
    for lab,t in [("genuine 7,600 with comma",TXT%"7,600"),("genuine 48,142",TXT%"48,142"),("genuine ₹7,600 sign",TXT%"₹7,600")]:
      pg,e=await scen(b,[SET,b1],{"a.png":t},["a.png"])
      chk(lab+": no question",await pg.evaluate("!document.querySelector('.ixamtchk')"))
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
