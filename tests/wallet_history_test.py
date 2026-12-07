from playwright.sync_api import sync_playwright
import json,os,time
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
f=0
def chk(n,c):
    global f
    print(("PASS " if c else "FAIL ")+n); f+=0 if c else 1
ADDR="0x1111111111111111111111111111111111111111"
OTHER="0x2222222222222222222222222222222222222222"
CORS={"access-control-allow-origin":"*","access-control-allow-headers":"content-type","access-control-allow-methods":"GET,POST,OPTIONS"}
state={"fail":False}
now=int(time.time()*1000)
iso=lambda ms:time.strftime("%Y-%m-%dT%H:%M:%S.000000Z",time.gmtime(ms/1000))
def handler(route,req):
  try: return handler2(route,req)
  except Exception as e: print("HERR",req.url,repr(e)); raise
def handler2(route,req):
    u=req.url
    if req.method=="OPTIONS": return route.fulfill(status=204,headers=CORS)
    J=lambda o,st=200:route.fulfill(status=st,headers=dict(CORS,**{"content-type":"application/json"}),body=json.dumps(o))
    if "api.blockscout.com" in u:
        if state["fail"]: return J({"message":"boom"},500)
        if "apikey=" not in u: return J({"message":"key"},401)
        if "token-transfers" in u:
            return J({"items":[
              {"timestamp":iso(now-7200000),"transaction_hash":"0xaaa1","log_index":3,"from":{"hash":OTHER},"to":{"hash":ADDR},"token":{"address_hash":"0x55d398326f99059fF775485246999027B3197955","decimals":"18","symbol":"USDT"},"total":{"value":str(250*10**18),"decimals":"18"}},
              {"timestamp":iso(now-3600000),"transaction_hash":"0xbbb2","log_index":1,"from":{"hash":ADDR},"to":{"hash":OTHER},"token":{"address_hash":"0x55d398326f99059fF775485246999027B3197955","decimals":"18","symbol":"USDT"},"total":{"value":str(100*10**18),"decimals":"18"}},
              {"timestamp":iso(now-1000),"transaction_hash":"0xccc3","log_index":2,"from":{"hash":OTHER},"to":{"hash":ADDR},"token":{"address_hash":"0xdeaddeaddeaddeaddeaddeaddeaddeaddeaddead","decimals":"18","symbol":"SCAM"},"total":{"value":str(5*10**18),"decimals":"18"}}]})
        if "token-balances" in u:
            return J([{"token":{"address_hash":"0xdeaddeaddeaddeaddeaddeaddeaddeaddeaddead","decimals":"18","symbol":"CLAIM","name":"Visit scam.com reward","type":"ERC-20","exchange_rate":None},"value":str(5*10**18)},
                      {"token":{"address_hash":"0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3","decimals":"18","symbol":"DAI","name":"Dai","type":"ERC-20","exchange_rate":"1.0"},"value":str(20*10**18)}])
    if "api.etherscan.io" in u:
        if "apikey=ESKEY" not in u: return J({"status":"0","message":"NOTOK","result":"Invalid API Key"})
        return J({"status":"1","result":[{"hash":"0xeee5","contractAddress":"0xdAC17F958D2ee523a2206206994597C13D831ec7","from":OTHER,"to":ADDR,"value":str(77*10**6),"tokenDecimal":"6","timeStamp":str((now-5000000)//1000)}]})
    # blockchain nodes (balances)
    try: body=json.loads(req.post_data)
    except Exception: return J({},404)
    if not (body if isinstance(body,list) else [body]) or not all(isinstance(c,dict) and 'method' in c for c in (body if isinstance(body,list) else [body])): return J({},404)
    def one(c):
        if c["method"]=="eth_getBalance": return {"jsonrpc":"2.0","id":c["id"],"result":hex(int(0.0123*10**18))}
        if c["method"]=="eth_blockNumber": return {"jsonrpc":"2.0","id":c["id"],"result":hex(5000000)}
        if c["method"]=="eth_getBlockByNumber": return {"jsonrpc":"2.0","id":c["id"],"result":{"timestamp":hex((now-1800000)//1000)}}
        if c["method"]=="eth_getLogs":
            if state.get("lim") is None: state["lim"]=0
            fb=int(c["params"][0]["fromBlock"],16)
            if 5000000-fb>100000: return {"jsonrpc":"2.0","id":c["id"],"error":{"message":"range too large"}}
            t=c["params"][0]["topics"];state.setdefault("logq",[]).append(fb)
            if t[1] is None: return {"jsonrpc":"2.0","id":c["id"],"result":[{"address":"0x55d398326f99059fF775485246999027B3197955","topics":["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef","0x"+"0"*24+"2222222222222222222222222222222222222222",t[2]],"data":hex(40*10**18),"blockNumber":"0x4c4b40","transactionHash":"0xrpc1","logIndex":"0x5"}]}
            return {"jsonrpc":"2.0","id":c["id"],"result":[]}
        d=c["params"][0]["data"]
        if d.startswith("0x313ce567"): return {"jsonrpc":"2.0","id":c["id"],"result":hex(18 if "bsc" in u else 6)}
        return {"jsonrpc":"2.0","id":c["id"],"result":hex(int((1250.5*10**18) if "bsc" in u else 100*10**6))}
    return J([one(c) for c in body] if isinstance(body,list) else one(body))
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(viewport={"width":412,"height":1000});errs=[];ctx.route(__import__("re").compile(r"^https://"),handler)
    pg=ctx.new_page();pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file://"+APP);pg.wait_for_timeout(900)
    pg.evaluate("document.querySelector('#t-wallet').click()");pg.wait_for_timeout(300)
    pg.evaluate("window.__saved=[];saveFile=async(n,d)=>{window.__saved.push([n,String(d)])}")
    pg.evaluate("(async()=>{await putRec({id:'w_t1',kind:'wallet',name:'Trust',addr:%s,chains:['bsc','eth'],time:Date.now(),bal:{}});})()"%json.dumps(ADDR));pg.wait_for_timeout(300)
    pg.evaluate("wcSyncWallet('w_t1')");pg.wait_for_timeout(1500)
    # no key yet
    pg.evaluate("wcHist('w_t1')");pg.wait_for_timeout(1800)
    chk("no key: recent history is read from the chain node (range shrinks until the node accepts)",pg.evaluate("(()=>{const w=wcList()[0];const t=(w.tx||[]).find(x=>x.hash==='0xrpc1');return !!t&&t.dir==='in'&&Math.abs(t.amt-40)<1e-9&&(w.hst.bsc||{}).rpc>0})()"))
    pg.evaluate("sheets.wallet('w_t1')");pg.wait_for_timeout(300)
    pg.evaluate("sheets.wallet('w_t1')");pg.wait_for_timeout(300);n0=pg.evaluate("(wcList()[0].hst.bsc||{}).rpc");pg.click("#wcx-old");pg.wait_for_timeout(1500)
    chk("Load older scans one more window further back",pg.evaluate("(wcList()[0].hst.bsc||{}).depth")==1 and pg.evaluate("(wcList()[0].hst.bsc||{}).rpc")>n0)
    pg.evaluate("sheets.wallet('w_t1')");pg.wait_for_timeout(300)
    chk("wallet sheet says it is only recent and suggests a key",pg.evaluate("/free key/i.test(document.querySelector('#sheetBody').textContent)"))
    # settings
    SET="(id,v)=>{const i=document.querySelector(id);i.value=v;i.dispatchEvent(new Event('change'))}"
    pg.evaluate("document.querySelector('#wcSet').open=true")
    pg.evaluate("(%s)('#wc-bs','BSKEY')"%SET);pg.evaluate("(%s)('#wc-es','ESKEY')"%SET)
    pg.evaluate("document.querySelector('#wcSet').dispatchEvent(new Event('toggle'))")
    pg.evaluate("(%s)('#wcChains [data-c=bsc][data-k=gas]','0.5')"%SET)
    pg.evaluate("(%s)('#wcChains [data-c=eth][data-k=prov]','es')"%SET);pg.wait_for_timeout(300)
    cfg=pg.evaluate("JSON.parse(localStorage.getItem('p2p_wc_cfg'))")
    chk("keys and per-chain choice saved on the phone only",cfg["bsKey"]=="BSKEY" and cfg["esKey"]=="ESKEY" and cfg["chains"]["eth"]["prov"]=="es" and cfg["gas"]["bsc"]==0.5)
    pg.evaluate("wcHist('w_t1')");pg.wait_for_timeout(1500)
    w=pg.evaluate("wcList()[0]")
    ids=[t["id"] for t in w["tx"]]
    chk("Blockscout transfers stored, scam token dropped",any("0xaaa1" in i for i in ids) and any("0xbbb2" in i for i in ids) and not any("0xccc3" in i for i in ids))
    t_in=[t for t in w["tx"] if t["hash"]=="0xaaa1"][0]
    chk("received 250 USDT with 18 decimals",t_in["dir"]=="in" and abs(t_in["amt"]-250)<1e-9 and t_in["coin"]=="USDT")
    t_out=[t for t in w["tx"] if t["hash"]=="0xbbb2"][0]
    chk("sent 100 USDT",t_out["dir"]=="out" and abs(t_out["amt"]-100)<1e-9)
    chk("Etherscan path also works (Ethereum, 6 decimals)",any(t["hash"]=="0xeee5" and abs(t["amt"]-77)<1e-9 and t["chain"]=="eth" for t in w["tx"]))
    chk("newest first",all(w["tx"][i]["t"]>=w["tx"][i+1]["t"] for i in range(len(w["tx"])-1)))
    # order match + label
    pg.evaluate("putRec({id:'o_d1',side:'BUY',coin:'USDT',qty:250,rate:92,status:'Completed',mode:'Direct',time:%d,cp:'Ramesh',platform:'Direct'})"%(now-7300000));pg.wait_for_timeout(300)
    m=pg.evaluate("(()=>{const w=wcList()[0];return wcMatches(w,w.tx.find(t=>t.hash==='0xaaa1')).map(x=>x.o.id)})()")
    chk("received 250 USDT matches the Direct BUY of 250",m==["o_d1"])
    m2=pg.evaluate("(()=>{const w=wcList()[0];return wcMatches(w,w.tx.find(t=>t.hash==='0xbbb2')).length})()")
    chk("sent 100 USDT does not match a BUY order",m2==0)
    pg.evaluate("sheets.wallet('w_t1')");pg.wait_for_timeout(300)
    chk("transfers listed with Label? badges",pg.evaluate("document.querySelectorAll('.wc-tx').length>=3&&/Label\\?/.test(document.querySelector('#wcx').textContent)"))
    chk("transfer list and buttons stay inside the screen",pg.evaluate("(()=>{const r=document.querySelector('#wcx').getBoundingClientRect(),W=window.innerWidth;return [...document.querySelectorAll('#wcx *')].every(x=>x.getBoundingClientRect().right<=W+1)})()"))
    tid=t_in["id"]
    pg.evaluate("sheets.wtx('w_t1|%s')"%tid);pg.wait_for_timeout(300)
    chk("transfer sheet offers the matching order",pg.evaluate("!!document.querySelector('[data-lk=o_d1]')"))
    pg.click('[data-lk=o_d1]');pg.wait_for_timeout(500)
    lab=pg.evaluate("wcList()[0].lab['%s']"%tid)
    chk("link saved on the wallet",lab and lab["label"]=="deal" and lab["link"]=="o_d1")
    chk("row now shows the party name",pg.evaluate("/Ramesh/.test(document.querySelector('#wcx').textContent)"))
    chk("an order cannot be linked twice",pg.evaluate("(()=>{const w=wcList()[0];return wcMatches(w,w.tx.find(t=>t.hash==='0xaaa1')).length})()")==0)
    pg.evaluate("sheets.wtx('w_t1|%s')"%t_out["id"]);pg.wait_for_timeout(300)
    pg.click('[data-l=party]');pg.wait_for_timeout(500)
    chk("chip label saved",pg.evaluate("wcList()[0].lab['%s'].label"%t_out["id"])=="party")
    chk("labels still to do counted",pg.evaluate("wcNeedLab()")==pg.evaluate("wcList()[0].tx.length")-2)
    # filter chips
    pg.click('#wcx-f [data-f=in]');pg.wait_for_timeout(200)
    chk("Received filter hides sent rows",pg.evaluate("[...document.querySelectorAll('.wc-tx .wc-dir')].every(e=>e.classList.contains('in'))"))
    # other tokens and spam
    t=pg.evaluate("document.querySelector('#wcx').textContent")
    chk("other tokens: DAI shown, scam hidden under spam",'DAI' in t and '1 hidden as spam' in t)
    pg.evaluate("document.querySelector('[data-sp]').click()");pg.wait_for_timeout(200)
    chk("marking a token changes the spam choice",pg.evaluate("Object.keys(wcCfg().spam).length")==1)
    # statement
    pg.click('#wcx-csv');pg.wait_for_timeout(400)
    sv=[x for x in pg.evaluate("window.__saved") if x[0] and x[0].endswith(".csv")]
    chk("statement CSV saved with header, rows, labels",len(sv)==1 and sv[0][0].endswith(".csv") and "Transaction ID" in sv[0][1] and "Ramesh" in sv[0][1] and "Received" in sv[0][1] and sv[0][1].count("\n")>=3)
    # gas + graph
    pg.evaluate("putRec({id:'ws_2026-12-01',kind:'wsnap',date:'2026-12-01',t:1,usdt:1000,usdc:0})");pg.evaluate("putRec({id:'ws_2026-12-02',kind:'wsnap',date:'2026-12-02',t:2,usdt:1500,usdc:50})");pg.wait_for_timeout(300)
    pg.evaluate("closeSheet();renderWallet()");pg.wait_for_timeout(300)
    box=pg.evaluate("document.querySelector('#wcBox').innerHTML")
    chk("low gas warning (0.0123 BNB < 0.5)",'BNB' in box and 'Sending may fail' in box)
    chk("balance graph drawn from daily snapshots",'<polyline' in box)
    chk("labels-to-do line under the block",pg.evaluate("/need a label/.test(document.querySelector('#wcBox').textContent)"))
    pg.evaluate("wcSnap()");pg.wait_for_timeout(400)
    chk("today's snapshot written",pg.evaluate("recs.some(r=>r.kind==='wsnap'&&r.date===new Date().toLocaleDateString('en-CA'))"))
    # failing explorer keeps old data
    state["fail"]=True;before=pg.evaluate("wcList()[0].tx.length")
    pg.evaluate("wcHist('w_t1')");pg.wait_for_timeout(1500)
    chk("failed explorer keeps old transfers and stores the error",pg.evaluate("wcList()[0].tx.length")==before and bool(pg.evaluate("(wcList()[0].hst.bsc||{}).err")))
    chk("wallet block has no Explorer settings button any more",pg.evaluate("!document.querySelector('#wcBox [data-sheet=walletset]')&&!document.querySelector('#wcx-set')"))
    pg.evaluate("localStorage.setItem('p2p_wc_cfg',JSON.stringify({chains:{bsc:{base:'proapi_ABC123'},eth:{base:'junk'}},gas:{},spam:{}}))")
    cf=pg.evaluate("wcCfg()")
    chk("a key typed into a base-address box is moved to the Blockscout key and the bad base is dropped",cf["bsKey"]=="proapi_ABC123" and "base" not in cf["chains"]["bsc"] and "base" not in cf["chains"]["eth"])
    chk("no page errors",not errs)
    if errs:print(errs)
    b.close()
print("FAILED",f);raise SystemExit(1 if f else 0)
