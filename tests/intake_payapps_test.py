# payment screens from CRED, Amazon Pay, MobiKwik, YONO SBI, HDFC PayZapp and Kotak (typical wording, not real screenshots)
import asyncio, json
from playwright.async_api import async_playwright
S={
"cred":"""Payment successful
₹5,000
Paid to PAVAN KUMAR TUNGALA
UPI ID pavan@okaxis
Paid from HDFC Bank •• 4321
UPI transaction ID 434567890123
12 Dec 2026, 02:15 PM
CRED UPI""",
"amazon":"""Payment Successful
Amazon Pay UPI
₹ 5,000.00
Paid to PAVAN KUMAR TUNGALA
pavan@okicici
UPI Ref No: 434567890124
Paid from: State Bank of India - XX9876
Dec 12, 2026 at 2:16 PM""",
"mobikwik":"""Money Sent Successfully
Rs. 5000
To: PAVAN KUMAR TUNGALA
UPI Ref ID: 434567890125
Bank: ICICI Bank
12-12-2026 14:17
MobiKwik""",
"yono":"""YONO SBI
Transaction Successful
Amount ₹5,000.00
Beneficiary Name PAVAN KUMAR TUNGALA
Beneficiary A/c XXXXXX3210
Mode IMPS
Reference No 434567890126
Debit Account XXXXXX9876
Date 12/12/2026 14:18:22""",
"hdfc":"""HDFC Bank PayZapp
Payment of Rs.5,000.00 successful
Paid to PAVAN KUMAR TUNGALA
UPI Ref. No. 434567890127
From a/c ending 4321
12 Dec 2026 02:19 PM""",
"kotak":"""Kotak Mobile Banking
Funds transferred successfully
₹5,000.00
To PAVAN KUMAR TUNGALA
Reference number: 434567890128
Debited from XX5566
12/12/2026 14:20""",
}

EXP={"cred":"CRED","amazon":"Amazon Pay","mobikwik":"MobiKwik","yono":"SBI","hdfc":"PayZapp","kotak":"Kotak"}
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page();errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file:///home/claude/p2p-tracker.html");await pg.wait_for_timeout(800)
    for k,t in S.items():
      r=await pg.evaluate("(t)=>{const p=payParse(t);return{amount:p.amount,utr:p.utr,status:p.status,rec:p.receiver,snd:p.sender,app:ixApp(t)}}",t)
      chk(k+": amount, UTR, status, receiver",r["amount"]==5000 and len(r["utr"])==12 and r["status"]=="Success" and r["rec"]=="PAVAN KUMAR TUNGALA")
      chk(k+": app name is "+EXP[k],r["app"]==EXP[k])
      chk(k+": an account is never taken as the sender",r["snd"] not in("ending","account"))
    chk("no page errors",not errs)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
