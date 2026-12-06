// ================= WALLET TRACKER (EVM chains, read-only)
// Only a PUBLIC address is stored. Balances are read from public JSON-RPC nodes. No key, no password, no sign-in.
const WC_CHAINS=[
  {id:"bsc",n:"BNB Chain",sym:"BNB",rpc:["https://bsc-rpc.publicnode.com","https://bsc-dataseed.binance.org"],tok:{USDT:"0x55d398326f99059fF775485246999027B3197955",USDC:"0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d"}},
  {id:"eth",n:"Ethereum",sym:"ETH",rpc:["https://ethereum-rpc.publicnode.com","https://eth.llamarpc.com"],tok:{USDT:"0xdAC17F958D2ee523a2206206994597C13D831ec7",USDC:"0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"}},
  {id:"pol",n:"Polygon",sym:"POL",rpc:["https://polygon-bor-rpc.publicnode.com","https://polygon-rpc.com"],tok:{USDT:"0xc2132D05D31c914a87C6611C10748AEb04B58e8F",USDC:"0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359"}},
  {id:"arb",n:"Arbitrum",sym:"ETH",rpc:["https://arbitrum-one-rpc.publicnode.com","https://arb1.arbitrum.io/rpc"],tok:{USDT:"0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",USDC:"0xaf88d065e77c8cC2239327C5EDb3A432268e5831"}},
  {id:"base",n:"Base",sym:"ETH",rpc:["https://base-rpc.publicnode.com","https://mainnet.base.org"],tok:{USDC:"0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"}},
  {id:"opt",n:"Optimism",sym:"ETH",rpc:["https://optimism-rpc.publicnode.com","https://mainnet.optimism.io"],tok:{USDT:"0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",USDC:"0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85"}},
  {id:"avax",n:"Avalanche",sym:"AVAX",rpc:["https://avalanche-c-chain-rpc.publicnode.com","https://api.avax.network/ext/bc/C/rpc"],tok:{USDT:"0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7",USDC:"0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E"}}
];
const WC_DEF=["bsc","eth","pol","arb"];
const WC={busy:false,last:0,dec:{},msg:""};
const wcList=()=>recs.filter(r=>r.kind==="wallet").sort((a,b)=>(a.time||0)-(b.time||0));
const wcNum=x=>Number(x||0).toLocaleString("en-IN",{maximumFractionDigits:2});
const wcShort=a=>a?a.slice(0,6)+"…"+a.slice(-4):"";
const wcAgo=t=>{if(!t)return tr("never","kabhi nahi");const m=Math.round((Date.now()-t)/60000);return m<1?tr("just now","abhi abhi"):m<60?m+tr(" min ago"," min pehle"):m<1440?Math.round(m/60)+tr(" h ago"," ghante pehle"):Math.round(m/1440)+tr(" d ago"," din pehle")};
// refuse anything that looks like a secret instead of an address
function wcCheck(v){v=(v||"").trim();
  if(/^(0x)?[0-9a-fA-F]{64}$/.test(v))return{err:tr("That looks like a PRIVATE KEY. Never type it anywhere. Use the public address (starts with 0x, 42 characters).","Ye PRIVATE KEY jaisi lag rahi hai. Ise kahin mat likho. Public address (0x se shuru, 42 akshar) do.")};
  if(v.split(/\s+/).length>=11)return{err:tr("That looks like a recovery phrase. Never type it anywhere. Use the public address only.","Ye recovery phrase jaisi lag rahi hai. Ise kahin mat likho. Sirf public address do.")};
  if(!/^0x[0-9a-fA-F]{40}$/.test(v))return{err:tr("Not a valid EVM address. It starts with 0x and has 42 characters.","Ye sahi EVM address nahi hai. 0x se shuru hota hai aur 42 akshar ka hota hai.")};
  return{addr:v}}
// one request with several calls; if the node does not allow batches, send them one by one
async function wcCalls(url,calls){
  const post=async body=>{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),9000);try{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:ac.signal});if(!r.ok)throw new Error("HTTP "+r.status);return await r.json()}finally{clearTimeout(t)}};
  try{const j=await post(calls);if(Array.isArray(j)&&j.length===calls.length)return j;}catch(e){if(e&&e.name==="AbortError")throw e}
  return Promise.all(calls.map(c=>post(c)))}
const wcHex=h=>{try{return h&&h!=="0x"?BigInt(h):0n}catch(e){return 0n}};
const wcUnits=(b,d)=>Number(b)/Math.pow(10,d);
async function wcOne(w,c){
  const pad=w.addr.slice(2).toLowerCase().padStart(64,"0"),calls=[{jsonrpc:"2.0",id:"nat",method:"eth_getBalance",params:[w.addr,"latest"]}],ks=Object.keys(c.tok);
  ks.forEach(k=>{calls.push({jsonrpc:"2.0",id:"b"+k,method:"eth_call",params:[{to:c.tok[k],data:"0x70a08231"+pad},"latest"]});if(WC.dec[c.id+k]==null)calls.push({jsonrpc:"2.0",id:"d"+k,method:"eth_call",params:[{to:c.tok[k],data:"0x313ce567"},"latest"]})});
  let last="";
  for(const url of c.rpc){
    try{const rs=await wcCalls(url,calls),by={};rs.forEach(r=>{by[r.id]=r});
      if(!by.nat||by.nat.error)throw new Error((by.nat&&by.nat.error&&by.nat.error.message)||"no reply");
      const o={t:Date.now(),nat:wcUnits(wcHex(by.nat.result),18)};
      ks.forEach(k=>{const d=by["d"+k];if(d&&!d.error&&d.result&&d.result!=="0x")WC.dec[c.id+k]=Number(wcHex(d.result));
        const b=by["b"+k];if(!b||b.error)throw new Error((b&&b.error&&b.error.message)||"token read failed");
        o[k]=wcUnits(wcHex(b.result),WC.dec[c.id+k]==null?18:WC.dec[c.id+k])});
      return o}catch(e){last=(e&&e.name==="AbortError")?tr("timed out","time out ho gaya"):(e&&e.message)||"error"}}
  return{err:last||"error"}}
async function wcSyncWallet(id){
  const w=wcList().find(x=>x.id===id);if(!w)return;
  const out={};await Promise.all((w.chains||[]).map(async cid=>{const c=WC_CHAINS.find(x=>x.id===cid);if(!c)return;const r=await wcOne(w,c);out[cid]=r.err?Object.assign({},(w.bal||{})[cid],{err:r.err,errT:Date.now()}):r}));
  const w2=wcList().find(x=>x.id===id);if(!w2)return;
  await putRec(Object.assign({},w2,{bal:Object.assign({},w2.bal,out),syncT:Date.now()}))}
async function wcSyncAll(manual){
  if(WC.busy)return;if(typeof navigator!=="undefined"&&navigator.onLine===false){if(manual)toast(tr("No internet.","Internet nahi hai."));return}
  WC.busy=true;WC.last=Date.now();wcPaint();
  try{for(const w of wcList())await wcSyncWallet(w.id)}catch(e){console.error(e)}
  WC.busy=false;wcPaint();if(manual){const bad=wcList().reduce((n,w)=>n+Object.values(w.bal||{}).filter(b=>b&&b.err&&b.errT>Date.now()-60000).length,0);toast(bad?tr(bad+" chain(s) could not be read.",bad+" chain padh nahi paye."):tr("Wallets updated.","Wallet update ho gaye."))}}
// totals
function wcTot(w){const t={USDT:0,USDC:0};Object.values(w.bal||{}).forEach(b=>{if(b){t.USDT+=b.USDT||0;t.USDC+=b.USDC||0}});return t}
function wcAll(){const t={USDT:0,USDC:0};wcList().forEach(w=>{const x=wcTot(w);t.USDT+=x.USDT;t.USDC+=x.USDC});return t}
// ---------------- screen block in the Wallet tab
function wcPaint(){const b=document.querySelector("#wcBox");if(b)wcRender()}
function wcRender(){
  const box=document.querySelector("#wcBox");if(!box)return;const L=wcList(),rate=(typeof MK!=="undefined"&&MK.usdtInr)||0;
  const head=`<div class="sec-head"><h2>${tr("Crypto wallets","Crypto wallets")}</h2><span>${L.length?`<button type="button" class="link" id="wc-rf">${WC.busy?tr("Updating…","Update ho raha hai…"):tr("Refresh","Refresh")}</button> · `:""}<button type="button" class="link" data-sheet="walletadd" style="color:var(--primary)">${tr("Add wallet","Wallet jodo")}</button></span></div>`;
  if(!L.length){box.innerHTML=head+`<div class="wc-empty"><b>${tr("Track your USDT on the blockchain","Apna USDT blockchain par track karo")}</b><p>${tr("Add a wallet's public address. Pexai reads the USDT and USDC balance on BNB Chain, Ethereum, Polygon, Arbitrum and more, by itself. No key or password is needed.","Wallet ka public address daalo. Pexai BNB Chain, Ethereum, Polygon, Arbitrum aur baaki par USDT aur USDC ka balance khud padhega. Koi key ya password nahi chahiye.")}</p></div>`;return}
  const T=wcAll(),st=(typeof stockLeft==="function"?stockLeft():{})||{},app=st.USDT||0,rest=app-T.USDT;
  const cmp=app>0||T.USDT>0?(rest>=0?tr(`The app shows ${wcNum(app)} USDT left. ${wcNum(T.USDT)} of it is in these wallets. The other ${wcNum(rest)} is on exchanges or not added.`,`App me ${wcNum(app)} USDT bacha hai. Isme se ${wcNum(T.USDT)} in wallets me hai. Baaki ${wcNum(rest)} exchange par ya jora nahi gaya.`):tr(`These wallets hold ${wcNum(-rest)} USDT more than the app shows left. Check Opening stock or a missing order.`,`In wallets me app ke hisaab se ${wcNum(-rest)} USDT zyada hai. Opening stock ya chhoota hua order check karo.`)):"";
  const last=Math.max.apply(null,L.map(w=>w.syncT||0));
  box.innerHTML=head+`<div class="wc-tot"><div><small>${tr("In your wallets","Aapke wallets me")}</small><b>${wcNum(T.USDT)} <i>USDT</i></b>${T.USDC>0?`<span>+ ${wcNum(T.USDC)} USDC</span>`:""}</div>${rate?`<div class="wc-r"><small>${tr("About","Lagbhag")}</small><b>₹${wcNum((T.USDT+T.USDC)*rate)}</b></div>`:""}</div>`
   +(cmp?`<p class="wc-cmp">${esc(cmp)}</p>`:"")
   +`<div class="list wc-list">`+L.map(w=>{const t=wcTot(w),errs=Object.entries(w.bal||{}).filter(([k,b])=>b&&b.err);const nChains=(w.chains||[]).length;
     return `<button class="bank wc-w" type="button" data-sheet="wallet:${esc(w.id)}"><span class="wc-ic">${BI('<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11M16 14h2"/>')}</span><span class="bname">${esc(w.name||tr("Wallet","Wallet"))}<small class="wc-ad">${esc(wcShort(w.addr))} · ${nChains} ${tr("chains","chain")}</small>${errs.length?`<small class="wc-er">${tr("Could not read","Padh nahi paya")}: ${errs.map(([k])=>esc((WC_CHAINS.find(c=>c.id===k)||{}).n||k)).join(", ")}</small>`:""}</span><span class="bbal">${wcNum(t.USDT)}<small>USDT${t.USDC>0?" · "+wcNum(t.USDC)+" USDC":""}</small></span></button>`}).join("")+`</div>`
   +`<p class="wc-up">${WC.busy?tr("Updating…","Update ho raha hai…"):tr("Updated ","Update: ")+wcAgo(last)}</p>`;
  const rf=box.querySelector("#wc-rf");if(rf)rf.onclick=()=>wcSyncAll(true);
  // auto update when the Wallet tab is open (at most every 5 minutes)
  const pg=document.querySelector("#p-wallet");if(!WC.busy&&Date.now()-WC.last>300000&&pg&&pg.offsetParent!==null)setTimeout(()=>wcSyncAll(false),400)}
// keep the block in step with the Wallet tab
const __wcRW=renderWallet;renderWallet=function(){__wcRW.apply(this,arguments);try{wcRender()}catch(e){console.error(e)}};
setTimeout(()=>{try{wcRender()}catch(e){}},0);
// ---------------- add / details sheets
const wcTop=t=>`<div class="bp-top"><h3>${t}</h3><button type="button" class="bp-x" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
sheets.walletadd=function(){
  const chRow=c=>`<div class="ns-row"><span class="ns-tx"><b>${esc(c.n)}</b><small>${Object.keys(c.tok).join(" · ")} · ${c.sym}</small></span><label class="tog"><input type="checkbox" data-ch="${c.id}" ${WC_DEF.includes(c.id)?"checked":""}><span></span></label></div>`;
  openSheet(`<div class="insw nap bp">${wcTop(tr("Add wallet","Wallet jodo"))}
   <div class="bp-card ns-card wc-warn"><p><b>${tr("Only the public address.","Sirf public address.")}</b> ${tr("Never type a seed phrase, recovery phrase or private key here or anywhere. Pexai does not need it and cannot move your money.","Seed phrase, recovery phrase ya private key yahan ya kahin bhi mat likho. Pexai ko iski zarurat nahi aur wo aapka paisa hila nahi sakta.")}</p></div>
   <div class="bp-card wc-form"><label><small>${tr("Name","Naam")}</small><input id="wc-n" placeholder="${tr("e.g. Trust Wallet","jaise Trust Wallet")}" maxlength="40"></label><label><small>${tr("Public address","Public address")}</small><input id="wc-a" placeholder="0x…" autocapitalize="off" autocomplete="off" spellcheck="false"></label><p class="note warnline" id="wc-e" hidden></p></div>
   <div class="ns-sec">${tr("Which chains to read","Kaun si chain padhni hai")}</div><div class="bp-card ns-card">${WC_CHAINS.map(chRow).join("")}</div>
   <p class="note">${tr("The address stays on this phone. To read a balance, the app sends the address to a public blockchain node, which can see it.","Address isi phone me rehta hai. Balance padhne ke liye app address ek public blockchain node ko bhejti hai, wo ise dekh sakta hai.")}</p>
   <div class="ns-foot"><button type="button" class="mini ghost" data-close>${tr("Cancel","Cancel")}</button><button type="button" class="mini primary" id="wc-ok">${tr("Add and read balance","Jodo aur balance padho")}</button></div></div>`,el=>{
    const q=x=>el.querySelector(x);q("#wc-ok").onclick=async()=>{const r=wcCheck(q("#wc-a").value),er=q("#wc-e"),ch=[...el.querySelectorAll("[data-ch]")].filter(c=>c.checked).map(c=>c.dataset.ch);
      if(r.err){er.textContent=r.err;er.hidden=false;return}
      if(!ch.length){er.textContent=tr("Choose at least one chain.","Kam se kam ek chain chuno.");er.hidden=false;return}
      if(wcList().some(w=>w.addr.toLowerCase()===r.addr.toLowerCase())){er.textContent=tr("This address is already added.","Ye address pehle se jora hua hai.");er.hidden=false;return}
      const id="w_"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
      await putRec({id,kind:"wallet",name:(q("#wc-n").value||"").trim()||tr("Wallet","Wallet")+" "+(wcList().length+1),addr:r.addr,chains:ch,time:Date.now(),bal:{}});
      closeSheet&&closeSheet();toast(tr("Added. Reading balance…","Jod diya. Balance padh rahe hain…"));wcSyncAll(false)}})};
sheets.wallet=function(id){
  const w=wcList().find(x=>x.id===id);if(!w)return;const t=wcTot(w);
  const row=cid=>{const c=WC_CHAINS.find(x=>x.id===cid);if(!c)return"";const b=(w.bal||{})[cid]||{},ks=Object.keys(c.tok);
    return `<div class="ns-row"><span class="ns-tx"><b>${esc(c.n)}</b><small>${b.t||b.USDT!=null||b.USDC!=null?ks.map(k=>k+" "+wcNum(b[k])).join(" · ")+" · "+wcNum(b.nat)+" "+c.sym:tr("Not read yet","Abhi padha nahi")}${b.err?`<br><span class="warnline">${tr("Could not read: ","Padh nahi paya: ")}${esc(b.err)}${b.t?tr(" (showing old value)"," (purani value dikh rahi)"):""}</span>`:""}</small></span></div>`};
  openSheet(`<div class="insw nap bp">${wcTop(esc(w.name))}
   <div class="bp-card wc-hd"><small>${esc(w.addr)}</small><b>${wcNum(t.USDT)} USDT${t.USDC>0?" · "+wcNum(t.USDC)+" USDC":""}</b><span>${tr("Updated ","Update: ")}${wcAgo(w.syncT)}</span><div class="ns-tipb"><button type="button" class="mini ghost" id="wc-cp">${tr("Copy address","Address copy")}</button><button type="button" class="mini primary" id="wc-rf2">${tr("Refresh","Refresh")}</button></div></div>
   <div class="ns-sec">${tr("By chain","Chain ke hisaab se")}</div><div class="bp-card ns-card">${(w.chains||[]).map(row).join("")}</div>
   <div class="ns-sec">${tr("Name","Naam")}</div><div class="bp-card wc-form"><label><input id="wc-n2" value="${esc(w.name)}" maxlength="40"></label></div>
   <div class="ns-foot"><button type="button" class="mini ghost" id="wc-del" style="color:var(--sell)">${tr("Remove wallet","Wallet hatao")}</button><button type="button" class="mini primary" id="wc-sv">${tr("Save name","Naam save karo")}</button></div></div>`,el=>{
    const q=x=>el.querySelector(x);
    q("#wc-cp").onclick=()=>{try{navigator.clipboard.writeText(w.addr);toast(tr("Address copied.","Address copy ho gaya."))}catch(e){toast(w.addr)}};
    q("#wc-rf2").onclick=async()=>{q("#wc-rf2").textContent=tr("Updating…","Update ho raha hai…");await wcSyncWallet(w.id);sheets.wallet(w.id)};
    q("#wc-sv").onclick=async()=>{const n=(q("#wc-n2").value||"").trim();if(!n)return;await putRec(Object.assign({},wcList().find(x=>x.id===w.id),{name:n}));closeSheet&&closeSheet()};
    q("#wc-del").onclick=async()=>{if(q("#wc-del").dataset.sure!=="1"){q("#wc-del").dataset.sure="1";q("#wc-del").textContent=tr("Tap again to remove","Hatane ke liye dobara dabao");return}await delRec(w.id);closeSheet&&closeSheet();toast(tr("Wallet removed.","Wallet hata diya."))}})};
