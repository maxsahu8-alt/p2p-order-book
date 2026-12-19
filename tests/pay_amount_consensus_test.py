import asyncio
from playwright.async_api import async_playwright
def R(top,deb):return "Paid to\nst Shaharukh Nisar Tadavi %s\nee0e0e3963@ptsbi\nTransfer Details\nDebited from\n(@) XXXXXX2594 %s\nUTR: 385952963514\nSend Again\n"%(top,deb)
CASES=[("top has no sign, row has 2 stuck","600","2600",600),("top 7 stuck, row clean","7600","600",600),("both misread (7 and 2)","7600","2600",600),
 ("big amount, row has 2 stuck","48,142","248,142",48142),("decimals","48,142.50","248,142.50",48142.5),
 ("genuine 2,600 both places","2,600","2,600",2600),("genuine ₹7,600 both places","₹7,600","₹7,600",7600),("genuine 7,600 both places no sign","7,600","7,600",7600),
 ("different real amounts left alone","5,000","7,000",None)]
async def main():
    F=[]
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page()
        await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
        await pg.goto("file:///home/claude/p2p-tracker.html");await pg.wait_for_timeout(1200)
        for n,t,d,want in CASES:
            v=await pg.evaluate("t=>payAmtConsensus(t.split(/\\n+/).map(x=>x.trim()).filter(Boolean))",R(t,d))
            ok=(v==want) if want is not None else v is None
            if t==d and want is not None: ok=v is None
            print(("PASS " if ok else "FAIL ")+n,v)
            if not ok:F.append(n)
        await b.close()
    print("ALL OK" if not F else "FAILS %d"%len(F))
asyncio.run(main())
