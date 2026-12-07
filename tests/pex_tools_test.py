import asyncio,json,time,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
now=int(time.time()*1000)
B=[{"id":"B1","kind":"bank","name":"Icici bank","upi":"x@icici","accNo":"XXXX0021","type":"Bank","opening":1000,"time":now-30*864e5,"limits":{"UPI":100000}}]
O=[]
for i,n in enumerate(["Raju","Amit","Raju","Neha"]):
  O.append({"id":"O%d"%i,"side":"SELL" if i%2==0 else "BUY","coin":"USDT","qty":100,"rate":93.0+(0.5 if i%2 else 0),"status":"Completed","time":now-(i+1)*3600e3,"cp":n,"splits":[{"bank":"B1","amt":9300,"method":"UPI"}],"pay":"UPI"})
# three night cancellations this week
d=time.localtime();import datetime
for k in range(3):
  t=datetime.datetime.now().replace(hour=2,minute=10,second=0,microsecond=0)-datetime.timedelta(days=k+1)
  O.append({"id":"N%d"%k,"side":"SELL","coin":"USDT","qty":50,"rate":93,"status":"Cancelled","time":int(t.timestamp()*1000),"cp":"Night%d"%k,"splits":[]})
recs=[{"id":"S","kind":"setting","stock":{}}]+B+O
CFG=json.dumps({"prov":"braingemini","key":"K","model":"gemini-flash-latest"})
async def main():
  f=0
  def chk(n,c):
    nonlocal f
    print(("PASS " if c else "FAIL ")+n);f+=0 if c else 1
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":900});errs=[];reqs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    state={"n":0,"mode":"ok"}
    async def gem(route):
      body=json.loads(route.request.post_data);reqs.append(body);state["n"]+=1
      if state["mode"]=="ok":
        if state["n"]%2==1:
          resp={"candidates":[{"content":{"parts":[{"functionCall":{"name":"get_profit","args":{"period":"all"}}}]}}]}
        else:
          fr=[p for c in body["contents"] for p in c["parts"] if "functionResponse" in p]
          pr=fr[-1]["functionResponse"]["response"]["result"]["profit_inr"]
          resp={"candidates":[{"content":{"parts":[{"text":"Total profit ₹%s hai."%format(int(pr),",")}]}}]}
      else:
        resp={"candidates":[{"content":{"parts":[{"functionCall":{"name":"get_profit","args":{"period":"all"}}}]}}]} if state["n"]%2==1 else {"candidates":[{"content":{"parts":[{"text":"Profit ₹9,99,999 hai."}]}}]}
      await route.fulfill(status=200,content_type="application/json",body=json.dumps(resp))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.route("https://generativelanguage.googleapis.com/**",gem)
    await pg.add_init_script("if(!localStorage.getItem('p2p_orders_v1')){localStorage.setItem('p2p_orders_v1',%s);localStorage.setItem('p2p_ai_cfg_v1',%s)}"%(json.dumps(json.dumps(recs)),json.dumps(CFG)))
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    # tools
    t=await pg.evaluate("[pexRunTool('get_profit',{period:'all'}),pexRunTool('get_bank_balances',{}),pexRunTool('get_cancellations_by_hour',{days:30}),pexRunTool('nope',{})]")
    chk("get_profit returns orders count",t[0]["orders"]==7)
    chk("bank balances has Icici",t[1]["banks"][0]["name"]=="Icici bank")
    chk("night cancels counted",t[2]["night_cancelled_12am_to_7am"]==3)
    chk("unknown tool is an error not a crash","error" in t[3])
    # tool engine end-to-end through ask()
    chk("tools allowed for gemini question",await pg.evaluate("pexToolsOK('is hafte ka total profit aur kharcha kitna hai')"))
    chk("tools NOT used for an entry command",not await pg.evaluate("pexToolsOK('500 usdt 93 pe becha Ravi ko')"))
    r=await pg.evaluate("""async()=>{const o=document.createElement('div');document.body.appendChild(o);const ok=await pexToolAsk('mera total profit batao',o);const t=o.textContent;o.remove();return{ok,t}}""")
    chk("tool loop answered with a real number",r["ok"] and "Total profit" in r["t"])
    chk("tool call was sent with function declarations",any("tools" in x for x in reqs) and "functionDeclarations" in json.dumps(reqs[0]))
    chk("function result was sent back to the model",any("functionResponse" in json.dumps(x) for x in reqs))
    chk("verified number gets no warning","Number check" not in r["t"] and "data me nahi" not in r["t"])
    state["mode"]="bad"
    r=await pg.evaluate("""async()=>{const o=document.createElement('div');document.body.appendChild(o);const ok=await pexToolAsk('mera total profit batao',o);const t=o.textContent;o.remove();return{ok,t}}""")
    chk("made-up number is flagged",r["ok"] and ("nahi mila" in r["t"] or "not in your data" in r["t"]))
    # offline rules
    async def run(q):
      return await pg.evaluate("""(q)=>{const o=document.createElement('div');document.body.appendChild(o);let ok=false;try{ok=laAnswer(q,o)}catch(e){}const t=o.textContent;o.remove();return {ok,t}}""",q)
    r=await run("Raju ka total volume kitna");chk("one person's volume, not everyone's","Raju" in r["t"] and "18,600" in r["t"])
    r=await run("aur Amit ka");chk("follow-up 'aur Amit ka' switches the person","Amit" in r["t"])
    r=await run("aaj ka profit");r=await run("aur kal ka");chk("follow-up 'aur kal ka' keeps the topic","Kal" in r["t"] and "profit" in r["t"].lower())
    r=await run("is mahine ka kharcha kitna");chk("expenses answered as expenses","Kharcha" in r["t"] and "profit" not in r["t"].lower().split("pex")[0])
    r=await run("pichle 7 din ka avg sell rate");chk("avg rate answered, no entry prepared","Average" in r["t"] and "taiyaar" not in r["t"])
    r=await run("raat me kitne cancel hote hain");chk("night cancel stats","raat" in r["t"].lower() and "3" in r["t"])
    r=await run("500 usdt 93 pe becha Raju ko");chk("entry command still prepared","taiyaar" in r["t"].lower() or "ready" in r["t"].lower())
    # self check warning: negative bank
    await pg.evaluate("""()=>{allBanks.forEach(b=>b.opening=-50000)}""")
    r=await run("mera balance kitna hai");chk("negative bank gets a warning","minus" in r["t"].lower() or "negative" in r["t"].lower())
    # proactive
    ins=await pg.evaluate("brInsights().map(x=>x.t)")
    chk("proactive note about night cancellations","raat" in " ".join(ins).lower() or "night" in " ".join(ins).lower())
    # wrong answer memory
    await pg.evaluate("pexMarkWrong('kuch ajeeb sawal')")
    chk("a wrong answer is remembered",await pg.evaluate("pexWrong('Kuch ajeeb   sawal?')"))
    # advice (only suggestions)
    r=await run("salah do");chk("advice lists suggestions, spread warning present","sujhav" in r["t"].lower() and "sell" in r["t"].lower())
    chk("advice also feeds the attention list",await pg.evaluate("pexAdvice().length>0"))
    # one rule between question and entry: questions never prepare an entry
    QS=["pichle 7 din ka avg sell rate","kal ka avg buy rate kya raha","sabse zyada becha kisko","kitna usdt kharida is hafte","7 din me kitna sell hua","aaj kitna buy kiya","sell rate kya chal raha hai","93 pe kitna profit hota hai","top 3 buyer kaun hai","Raju ne kitna becha","buy ka average kitna","kal 5000 ka sell kitna tha"]
    bad=[]
    for q in QS:
      r=await pg.evaluate("""(q)=>{const o=document.createElement('div');document.body.appendChild(o);let acts=0;const ac=actionCard;actionCard=()=>{acts++};let ok=false;try{ok=laAnswer(q,o)}catch(e){}actionCard=ac;const t=o.textContent;o.remove();return {ok,t,acts}}""",q)
      if r["acts"] or "taiyaar" in r["t"].lower(): bad.append(q)
    chk("question-shaped sentences never prepare an entry: "+str(bad),not bad)
    for q in ["500 usdt 93 pe becha Raju ko","Amit se 200 usdt 94 pe kharida"]:
      r=await run(q);chk("real entry still works: "+q,"taiyaar" in r["t"].lower() or "ready" in r["t"].lower() or r["ok"])
    lv=await pg.evaluate("(()=>{P2PVoiceLevel('10');const hi=VOICE.lv;P2PVoiceLevel('-2');const lo=VOICE.lv;P2PVoiceLevel('abc');return [hi,lo,Date.now()-VOICE.lvT<500]})()")
    chk("mic level from the phone maps 0..1",lv[0]==1 and lv[1]==0 and lv[2])
    chk("no page errors",not errs)
    if errs:print(errs)
    await b.close()
  print("FAILS",f);raise SystemExit(1 if f else 0)
asyncio.run(main())
