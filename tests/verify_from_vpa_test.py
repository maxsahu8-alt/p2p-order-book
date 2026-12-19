import asyncio
from playwright.async_api import async_playwright
F=[]
def chk(n,ok):
    print(("PASS " if ok else "FAIL ")+n)
    if not ok:F.append(n)
JS="""(bank,fromLabel)=>{
 banks.push({id:'BX',kind:'bank',name:'SBI',bankName:'SBI',accNo:'XXXXXX2594',type:'Bank',opening:1});
 const X={pay:{amount:48142,utr:'204863660037',status:'SUCCESS',dir:'out',bank:bank,fromLabel:fromLabel,fromLast4:'2594',receiver:'Shaharukh Nisar Tadavi',vpa:'xxxxxx3963@ptsbi',date:'2026-12-18',time:'23:23',method:'UPI'},
 flags:[],ord:{id:'6b25686b457ce300012da822',fiat:48142,side:'BUY',seller:'Shaharukh Nisar Tadavi',status:'COMPLETED',when:'2026-12-18 22:37'}};
 const r=verCompare(X,{side:'BUY'});const f=r.fields.find(x=>x.k==='acct');return f.label+' | '+f.pay}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page()
        await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
        await pg.goto("file:///home/claude/p2p-tracker.html");await pg.wait_for_timeout(1300)
        for lab,bank,fl in [("seller UPI id as bank","3963@ptsbi",None),("seller UPI id as label",None,"3963@ptsbi"),("clean label","SBI","SBI")]:
            t=await pg.evaluate(JS,[bank,fl]) if False else await pg.evaluate("a=>("+JS+")(a[0],a[1])",[bank,fl])
            print(lab,t[:300])
            chk(lab+": From side never shows a UPI id",("From (you): " in t) and "From (you): 3963@ptsbi" not in t and "From (you): 3963" not in t)
        await b.close()
    print("ALL OK" if not F else "FAILS %d"%len(F))
asyncio.run(main())
