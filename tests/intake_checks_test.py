# extra safety notes: bank-money confirmation, quantity x rate, blurry/small pictures, AI off
import asyncio, json, time, os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
FX=os.path.dirname(os.path.abspath(__file__))+"/fixtures/"
A=open(FX+"order_kucoin_awaiting.txt").read()
T={"a.png":A,"bad.png":A.replace("110.34 INR","100.00 INR")}
async def main():
  ok=True
  def chk(n,c):
    nonlocal ok
    print(("PASS " if c else "FAIL ")+n);ok=ok and bool(c)
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":900});errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file://"+APP);await pg.wait_for_timeout(900)
    await pg.evaluate("setPref('owner','Shiv Sahu');setPref('ixAuto','0')")
    await pg.evaluate("window.__T=%s"%json.dumps(T))
    await pg.evaluate("void(()=>{ixOcr=async(it)=>({text:window.__T[it.file.name]||'',conf:92,engine:'ML Kit',status:'ok'});assetsApi={upload:async()=>({id:'a'+Math.random()})}})()")
    await pg.evaluate("goPage('intake')");await pg.wait_for_timeout(300)
    mk=lambda n,k:{"name":n,"mimeType":"image/png","buffer":bytes([k]*40)}
    # bank watch off
    await pg.set_input_files("#i2-file",[mk("a.png",1)]);await pg.wait_for_timeout(3500)
    t=await pg.evaluate("document.getElementById('i2-ix').innerText")
    chk("SELL with Payment watch off says to check the bank app","Payment watch is off" in t)
    chk("good numbers: no quantity warning","comes to" not in t)
    chk("AI not connected is said plainly","AI is not connected" in t)
    # watch on, alert present
    await pg.evaluate("window.pexPayWatchOn=()=>true;window.pexAlertLog=()=>[{a:5000,snd:'PAVAN KUMAR TUNGALA',t:Date.now()-120000}];ixDraw()");await pg.wait_for_timeout(300)
    t=await pg.evaluate("document.getElementById('i2-ix').innerText")
    chk("matching bank alert is shown as seen","Bank alert seen" in await pg.evaluate("document.getElementById('i2-ix').textContent"))
    await pg.evaluate("window.pexAlertLog=()=>[];ixDraw()");await pg.wait_for_timeout(300)
    t=await pg.evaluate("document.getElementById('i2-ix').innerText")
    chk("watch on but no alert says not confirmed yet","No bank or UPI alert" in t)
    # quantity x rate
    await pg.reload();await pg.wait_for_timeout(900)
    await pg.evaluate("setPref('owner','Shiv Sahu');setPref('ixAuto','0')")
    await pg.evaluate("window.__T=%s"%json.dumps(T))
    await pg.evaluate("void(()=>{ixOcr=async(it)=>({text:window.__T[it.file.name]||'',conf:92,engine:'ML Kit',status:'ok'});assetsApi={upload:async()=>({id:'a'+Math.random()})}})()")
    await pg.evaluate("goPage('intake')");await pg.wait_for_timeout(300)
    await pg.set_input_files("#i2-file",[mk("bad.png",2)]);await pg.wait_for_timeout(3500)
    t=await pg.evaluate("document.getElementById('i2-ix').innerText")
    chk("quantity x rate that does not give the total is flagged","comes to" in t and "double-check" in t.lower())
    # picture quality
    r=await pg.evaluate("""async()=>{const mkc=async(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');fn(x,w,h);return await new Promise(r=>c.toBlob(r,'image/png'))};
      const flat=await mkc(900,900,(x,w,h)=>{x.fillStyle='#888';x.fillRect(0,0,w,h)});
      const small=await mkc(300,300,(x,w,h)=>{for(let i=0;i<4000;i++){x.fillStyle=Math.random()>.5?'#000':'#fff';x.fillRect(Math.random()*w,Math.random()*h,3,3)}});
      const sharp=await mkc(900,900,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);for(let i=0;i<9000;i++){x.fillStyle='#000';x.fillRect(Math.random()*w,Math.random()*h,2,2)}});
      return[await ixQual(flat),await ixQual(small),await ixQual(sharp)]}""")
    print(r)
    chk("flat/blurry picture is flagged blurry","blurry" in r[0]["bad"])
    chk("small picture is flagged small","small" in r[1]["bad"])
    chk("sharp full-size picture is not flagged",r[2]["bad"]=="")
    chk("no page errors",not errs)
    await b.close()
  print("ALL OK" if ok else "SOME FAILED")
asyncio.run(main())
