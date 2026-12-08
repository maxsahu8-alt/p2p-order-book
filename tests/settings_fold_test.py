import asyncio,os
from playwright.async_api import async_playwright
APP=os.environ.get("APP","/home/claude/p2p-tracker.html")
async def main():
  f=0
  def chk(n,c):
    nonlocal f
    print(("PASS " if c else "FAIL ")+n);f+=0 if c else 1
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={"width":390,"height":844});errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.route("**/*",lambda r:r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto("file://"+APP);await pg.wait_for_timeout(1000)
    await pg.evaluate("settingsFold()")
    st=lambda n:"(()=>{const g=[...document.querySelectorAll('#p-settings .sgroup')].find(x=>x.querySelector('h3').dataset.name==='%s');return g.classList.contains('cl')})()"%n
    chk("everything starts folded",await pg.evaluate(st("Business")) and await pg.evaluate(st("Alerts")))
    chk("Security starts folded",await pg.evaluate(st("Security")))
    await pg.evaluate("document.getElementById('p-settings').closest('section,div')&&0")
    await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup>h3')].find(h=>h.dataset.name==='Security').click()")
    await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup>h3')].find(h=>h.dataset.name==='Business').click()")
    chk("click opens Business",not await pg.evaluate(st("Business")))
    await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup>h3')].find(h=>h.dataset.name==='Security').click()")
    chk("click opens Security and closes Business",not await pg.evaluate(st("Security")) and await pg.evaluate(st("Business")))
    chk("saved in storage","Security" in await pg.evaluate("localStorage.getItem('p2p_setopen')"))
    await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup>h3')].find(h=>h.dataset.name==='Security').click()")
    chk("click again folds it",await pg.evaluate(st("Security")))
    await pg.reload();await pg.wait_for_timeout(1000)
    chk("all folded survives reload",await pg.evaluate(st("Security")) and await pg.evaluate(st("Business")))
    await pg.evaluate("(()=>{const f=[...document.querySelectorAll('[data-go],[data-tab],.nav button,nav button')].find(x=>/setting/i.test(x.getAttribute('data-go')||x.getAttribute('data-tab')||x.textContent));if(f)f.click();else if(window.go)go('settings')})()");await pg.wait_for_timeout(500)
    await pg.fill("#stq","pin");await pg.wait_for_timeout(200)
    vis=await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup')].filter(g=>!g.hidden).map(g=>g.querySelector('h3').dataset.name)")
    print(vis);chk("search 'pin' finds Security",vis and vis[0]=="Security" or "Security" in vis)
    chk("search shows the PIN row",await pg.evaluate("(()=>{const r=document.getElementById('pinBtn').closest('.srow2');return !r.hidden&&r.offsetParent!==null})()"))
    await pg.fill("#stq","");await pg.wait_for_timeout(200)
    chk("clearing search restores groups",await pg.evaluate("[...document.querySelectorAll('#p-settings .sgroup')].every(g=>!g.hidden)"))
    await pg.evaluate("(()=>{settings.prefs=Object.assign(settings.prefs||{},{owner:'Shiv Sahu',biz:'Pexai Traders',role:'P2P merchant'});settingsFold()})()")
    chk("profile card shows name, initials and role",await pg.evaluate("(()=>{const m=document.getElementById('stme').textContent;return m.includes('Shiv Sahu')&&m.includes('SS')&&m.includes('P2P merchant')})()"))
    await pg.evaluate("(()=>{settings.prefs.avatar='abc123';settingsFold()})()")
    chk("photo avatar uses the blob url, initials stay as fallback",await pg.evaluate("(()=>{const a=document.querySelector('#stme .stav');return a.textContent.includes('SS')&&!!a.querySelector('img[src=\"/_blob/abc123\"]')})()"))
    await pg.evaluate("document.querySelector('#stme').click()");await pg.wait_for_timeout(500)
    chk("tapping the card opens the Profile sheet",await pg.evaluate("!!document.querySelector('.pfw')"))
    chk("footer shows version",await pg.evaluate("/Pexai · v/.test(document.getElementById('stft').textContent)"))
    chk("no page errors",not errs)
    await b.close()
  print("FAILS",f)
asyncio.run(main())
