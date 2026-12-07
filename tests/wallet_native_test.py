from playwright.sync_api import sync_playwright
import json,os
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
f=0
def chk(n,c):
    global f
    print(("PASS " if c else "FAIL ")+n); f+=0 if c else 1
ADDR="0x1111111111111111111111111111111111111111"
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context();errs=[]
    ctx.route(__import__("re").compile(r"^https://"),lambda r,q:r.abort())  # every web request fails like a cross-site block
    pg=ctx.new_page();pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file://"+APP);pg.wait_for_timeout(800)
    pg.evaluate("localStorage.setItem('p2p_wc_cfg',JSON.stringify({bsKey:'proapi_K',chains:{},gas:{},spam:{}}))")
    pg.evaluate("(async()=>{await putRec({id:'w_n1',kind:'wallet',name:'T',addr:%s,chains:['bsc'],time:Date.now(),bal:{}})})()"%json.dumps(ADDR));pg.wait_for_timeout(300)
    pg.evaluate("wcHist('w_n1')");pg.wait_for_timeout(1500)
    e=pg.evaluate("((wcList()[0].hst||{}).bsc||{}).err||''")
    chk("without the Android bridge the error says the browser blocked it and to update the APK",'APK' in e)
    # fake Android bridge
    pg.evaluate("""window.__urls=[];window.P2PNative={httpGet:(id,url)=>{window.__urls.push(url);setTimeout(()=>{let b;
      if(url.indexOf('token-transfers')>0)b={items:[{timestamp:new Date().toISOString(),transaction_hash:'0xnat1',log_index:1,from:{hash:'0x2222222222222222222222222222222222222222'},to:{hash:%s},token:{address_hash:'0x55d398326f99059fF775485246999027B3197955',decimals:'18'},total:{value:'30000000000000000000',decimals:'18'}}]};
      else b=[];
      window.P2PHttpDone(JSON.stringify({id:id,s:200,b:JSON.stringify(b)}))},30)}}"""%json.dumps(ADDR))
    pg.evaluate("wcHist('w_n1')");pg.wait_for_timeout(1500)
    w=pg.evaluate("wcList()[0]")
    chk("with the Android bridge the transfer list is read through it",any(t["hash"]=="0xnat1" and abs(t["amt"]-30)<1e-9 for t in (w.get("tx") or [])))
    chk("the key was sent as apikey in the address",any("apikey=proapi_K" in u for u in pg.evaluate("window.__urls")))
    chk("a denied host is not sent to the bridge",pg.evaluate("(async()=>{window.__urls=[];try{await wcGet('https://evil.example.com/x')}catch(e){}return window.__urls.length})()")==0)
    pg.evaluate("document.querySelector('#wcSet').open=true")
    pg.evaluate("(()=>{const i=document.querySelector('#wc-bs');i.value='proapi_NEW';i.dispatchEvent(new Event('change'))})()");pg.wait_for_timeout(200)
    chk("key typed in Settings is saved to the same place Explorer settings uses",pg.evaluate("wcCfg().bsKey")=="proapi_NEW" and 'saved' in pg.evaluate("document.querySelector('#wcKeyLbl').textContent"))
    pg.evaluate("(()=>{const i=document.querySelector('#wc-bs');i.value='https://x.com/a';i.dispatchEvent(new Event('change'))})()");pg.wait_for_timeout(200)
    chk("a link pasted as a key is refused and the old key stays",pg.evaluate("wcCfg().bsKey")=="proapi_NEW")
    chk("no page errors",not errs)
    if errs:print(errs)
    b.close()
print("FAILED",f);raise SystemExit(1 if f else 0)
