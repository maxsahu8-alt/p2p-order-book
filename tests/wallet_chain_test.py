from playwright.sync_api import sync_playwright
import json,os
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
f=0
def chk(n,c):
    global f
    print(("PASS " if c else "FAIL ")+n); f+=0 if c else 1
ADDR="0x1111111111111111111111111111111111111111"
hits=[]
# fake blockchain nodes: bsc USDT has 18 decimals, others 6. bsc-rpc.publicnode.com is down on purpose (tests the fallback node)
def node(route,req):
    u=req.url
    cors={"access-control-allow-origin":"*","access-control-allow-headers":"content-type","access-control-allow-methods":"POST,OPTIONS"}
    if req.method=="OPTIONS": return route.fulfill(status=204,headers=cors)
    if "bsc-rpc.publicnode.com" in u: return route.fulfill(status=503,headers=cors,body="down")
    body=json.loads(req.post_data); hits.append(u)
    bsc="bsc" in u
    def one(c):
        m=c["method"];p=c["params"]
        if m=="eth_getBalance": return {"jsonrpc":"2.0","id":c["id"],"result":hex(int(1.5*10**18))}
        if m=="eth_call":
            d=p[0]["data"]
            if d.startswith("0x313ce567"): return {"jsonrpc":"2.0","id":c["id"],"result":hex(18 if bsc else 6)}
            if d.startswith("0x70a08231"):
                assert d.endswith(ADDR[2:])
                usdt=(1250.5*10**18) if bsc else (100*10**6)
                return {"jsonrpc":"2.0","id":c["id"],"result":hex(int(usdt))}
        return {"jsonrpc":"2.0","id":c["id"],"error":{"message":"bad"}}
    out=[one(c) for c in body] if isinstance(body,list) else one(body)
    route.fulfill(status=200,headers=dict(cors,**{"content-type":"application/json"}),body=json.dumps(out))
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(viewport={"width":412,"height":900});errs=[]
    ctx.route("https://**",node)
    pg=ctx.new_page();pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file://"+APP);pg.wait_for_timeout(900)
    pg.evaluate("document.querySelector('#t-wallet')&&document.querySelector('#t-wallet').click()");pg.wait_for_timeout(500)
    chk("empty state shown with Add wallet",pg.evaluate("/Track your USDT on the blockchain/.test(document.querySelector('#wcBox').textContent)"))
    # secrets are refused
    for bad,why in [("0x"+"a"*64,"private key"),("one two three four five six seven eight nine ten eleven twelve","phrase"),("0x123","invalid")]:
        r=pg.evaluate("wcCheck(%s)"%json.dumps(bad));chk("refuses "+why,bool(r.get("err")) and "addr" not in r)
    chk("accepts a real address",pg.evaluate("wcCheck(%s)"%json.dumps(ADDR)).get("addr")==ADDR)
    pg.evaluate("sheets.walletadd()");pg.wait_for_timeout(300)
    chk("4 default chains ticked",pg.evaluate("[...document.querySelectorAll('[data-ch]')].filter(c=>c.checked).length")==4)
    pg.fill('#wc-a',"0x"+"b"*64);pg.click('#wc-ok');pg.wait_for_timeout(200)
    chk("private key shows an error and nothing is saved",pg.evaluate("!document.querySelector('#wc-e').hidden&&wcList().length===0"))
    pg.fill('#wc-n',"Trust");pg.fill('#wc-a',ADDR);pg.click('#wc-ok');pg.wait_for_timeout(2500)
    chk("wallet saved",pg.evaluate("wcList().length===1&&wcList()[0].addr===%s"%json.dumps(ADDR)))
    w=pg.evaluate("wcList()[0]")
    chk("BNB Chain USDT read with 18 decimals (fallback node used)",abs(w["bal"]["bsc"]["USDT"]-1250.5)<1e-6 and abs(w["bal"]["bsc"]["nat"]-1.5)<1e-9)
    chk("Ethereum USDT read with 6 decimals",abs(w["bal"]["eth"]["USDT"]-100)<1e-9)
    chk("total across chains",abs(pg.evaluate("wcAll().USDT")-(1250.5+300))<1e-6)
    chk("sync time stored",w.get("syncT",0)>0)
    pg.evaluate("renderWallet()");pg.wait_for_timeout(200)
    t=pg.evaluate("document.querySelector('#wcBox').textContent")
    chk("list shows name, short address and total",'Trust' in t and '0x1111…1111' in t and '1,550.5' in t)
    pg.evaluate("sheets.wallet(wcList()[0].id)");pg.wait_for_timeout(300)
    chk("detail sheet lists chains",pg.evaluate("/BNB Chain/.test(document.querySelector('#sheetBody').textContent)&&/Ethereum/.test(document.querySelector('#sheetBody').textContent)"))
    # a chain that fails keeps the old value and shows the error
    ctx.unroute("https://**");ctx.route("https://**",lambda r,q:r.fulfill(status=500,headers={"access-control-allow-origin":"*"},body="x") if q.method!="OPTIONS" else r.fulfill(status=204,headers={"access-control-allow-origin":"*","access-control-allow-headers":"content-type","access-control-allow-methods":"POST,OPTIONS"}))
    pg.evaluate("wcSyncWallet(wcList()[0].id)");pg.wait_for_timeout(3000)
    w=pg.evaluate("wcList()[0]")
    chk("failed read keeps the old balance and records the error",abs(w["bal"]["bsc"]["USDT"]-1250.5)<1e-6 and bool(w["bal"]["bsc"].get("err")))
    pg.evaluate("renderWallet()");pg.wait_for_timeout(200)
    chk("list says which chain could not be read",pg.evaluate("/Could not read/.test(document.querySelector('#wcBox').textContent)"))
    pg.evaluate("sheets.wallet(wcList()[0].id)");pg.wait_for_timeout(300)
    pg.click('#wc-del');pg.click('#wc-del');pg.wait_for_timeout(300)
    chk("remove needs a second tap, then deletes",pg.evaluate("wcList().length===0"))
    chk("no page errors",not errs)
    if errs:print(errs)
    b.close()
print("FAILED",f);raise SystemExit(1 if f else 0)
