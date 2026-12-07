// ================= WALLET TRACKER v2: Send/Received list, labels, order match, gas alerts, balance graph, other tokens, statement
// Reads public explorer APIs (Blockscout or Etherscan). The explorer keys are typed by the user inside the app and stay on this phone.
const WC_CID={bsc:56,eth:1,pol:137,arb:42161,base:8453,opt:10,avax:43114};
const WC_LABELS=[["deal","Deal","Deal"],["exch","Exchange","Exchange"],["party","Party","Party"],["own","Own wallet","Apna wallet"],["fee","Fee","Fee"],["other","Other","Anya"]];
function wcCfg(){try{const c=JSON.parse(localStorage.getItem("p2p_wc_cfg")||"{}");c.chains=c.chains||{};c.gas=c.gas||{};c.spam=c.spam||{};
    // a key typed into a "base address" box by mistake: a base must be a link; a proapi_ key is moved to the Blockscout key
    let fx=false;Object.keys(c.chains).forEach(id=>{const o=c.chains[id];if(o&&o.base&&!/^https?:\/\//i.test(o.base)){if(/^proapi_/i.test(o.base)&&!c.bsKey)c.bsKey=o.base.trim();delete o.base;fx=true}});if(fx)localStorage.setItem("p2p_wc_cfg",JSON.stringify(c));return c}catch(e){return{chains:{},gas:{},spam:{}}}}
function wcCfgSave(c){try{localStorage.setItem("p2p_wc_cfg",JSON.stringify(c))}catch(e){}}
const wcLab=k=>{const l=WC_LABELS.find(x=>x[0]===k);return l?tr(l[1],l[2]):""};
const wcWhen=t=>new Date(t).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const WC_NAT={};window.P2PHttpDone=function(j){try{const o=JSON.parse(j),w=WC_NAT[o.id];if(w){delete WC_NAT[o.id];clearTimeout(w.t);w.f(o)}}catch(e){}};
// explorers do not allow a web page to read them directly (cross-site block), so the Android app does the GET when it can
function wcNatGet(url){return new Promise((ok,no)=>{const id="h"+Date.now()+Math.random().toString(36).slice(2,6),t=setTimeout(()=>{delete WC_NAT[id];no(new Error(tr("timed out","time out")))},15000);WC_NAT[id]={t,f:o=>{if(o.s===200){try{ok(JSON.parse(o.b))}catch(e){no(new Error("bad reply"))}}else no(new Error(o.s>0?"HTTP "+o.s:(o.b||"no connection")))}};P2PNative.httpGet(id,url)})}
async function wcGet(url){if(window.P2PNative&&typeof P2PNative.httpGet==="function"&&/^https:\/\/(api\.blockscout\.com|[a-z0-9-]+\.blockscout\.com|api\.etherscan\.io)\//i.test(url))return wcNatGet(url);
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),12000);try{const r=await fetch(url,{signal:ac.signal});if(!r.ok)throw new Error("HTTP "+r.status);return await r.json()}catch(e){if(e&&e.message==="Failed to fetch")throw new Error(tr("the browser blocked this explorer. Update the Android app (APK) to read it.","browser ne is explorer ko roka. Isko padhne ke liye Android app (APK) update karo."));throw e}finally{clearTimeout(t)}}
// which explorer and base address a chain uses (the user can change both in Explorer settings)
function wcProv(c){const cfg=wcCfg(),o=cfg.chains[c.id]||{},prov=o.prov||"bs";
  if(prov==="off")return null;
  if(prov==="es")return{p:"es",key:cfg.esKey||"",base:o.base||"https://api.etherscan.io/v2/api"};
  const base=(o.base||"https://api.blockscout.com/"+WC_CID[c.id]).replace(/\/+$/,"");return{p:"bs",key:cfg.bsKey||"",base,pro:!o.base}}
const wcNeedKey=(c,pv)=>pv&&!pv.key&&(pv.p==="es"||pv.pro);
// normalized transfer: {id,t,dir,coin,amt,cp,hash,chain}
async function wcFetchTx(w,c){
  const pv=wcProv(c);if(!pv)return{off:true};if(wcNeedKey(c,pv)){const r=await wcFetchLogs(w,c);r.rpc=1;return r}
  const me=w.addr.toLowerCase(),tok={},out=[];Object.keys(c.tok).forEach(k=>{tok[c.tok[k].toLowerCase()]=k});
  if(pv.p==="bs"){const j=await wcGet(`${pv.base}/api/v2/addresses/${w.addr}/token-transfers?type=ERC-20${pv.key?"&apikey="+encodeURIComponent(pv.key):""}`);
    (j.items||[]).forEach(it=>{const tk=it.token||{},ta=String(tk.address_hash||tk.address||"").toLowerCase(),coin=tok[ta];if(!coin)return;
      const dec=+((it.total&&it.total.decimals)||tk.decimals||18),amt=+((it.total&&it.total.value)||0)/Math.pow(10,dec),from=String((it.from&&it.from.hash)||"").toLowerCase(),to=String((it.to&&it.to.hash)||"").toLowerCase(),hash=it.transaction_hash||it.tx_hash||"";
      out.push({id:c.id+"_"+hash+"_"+(it.log_index!=null?it.log_index:ta.slice(2,8)+Math.round(amt*100)),t:Date.parse(it.timestamp)||0,dir:to===me?"in":"out",coin,amt,cp:to===me?from:to,hash,chain:c.id})})}
  else{const j=await wcGet(`${pv.base}?chainid=${WC_CID[c.id]}&module=account&action=tokentx&address=${w.addr}&page=1&offset=100&sort=desc&apikey=${encodeURIComponent(pv.key)}`);
    if(!Array.isArray(j.result))throw new Error(String(j.result||j.message||"error").slice(0,80));
    j.result.forEach(it=>{const coin=tok[String(it.contractAddress||"").toLowerCase()];if(!coin)return;const amt=+it.value/Math.pow(10,+it.tokenDecimal||18),from=String(it.from).toLowerCase(),to=String(it.to).toLowerCase();
      out.push({id:c.id+"_"+it.hash+"_"+String(it.contractAddress).slice(2,8)+Math.round(amt*100)+from.slice(2,6),t:(+it.timeStamp||0)*1000,dir:to===me?"in":"out",coin,amt,cp:to===me?from:to,hash:it.hash,chain:c.id})})}
  return{tx:out}}
// no key: read recent transfers straight from the chain node (works on every chain, but free nodes only allow a short block range)
const WC_BPD={bsc:190000,eth:7200,pol:43000,arb:345000,base:43200,opt:43200,avax:43200};
async function wcFetchLogs(w,c,o){o=o||{};
  const me="0x"+w.addr.slice(2).toLowerCase().padStart(64,"0"),T="0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",addrs=Object.values(c.tok),byA={};Object.keys(c.tok).forEach(k=>{byA[c.tok[k].toLowerCase()]=k});
  const rp=async(m,pr)=>{let last;for(const u of c.rpc){try{const r=(await wcCalls(u,[{jsonrpc:"2.0",id:1,method:m,params:pr}]))[0];if(r&&!r.error)return r.result;last=new Error((r&&r.error&&r.error.message)||"no reply")}catch(e){last=e}}throw last};
  const head=Number(wcHex(await rp("eth_blockNumber",[])));let span=o.span||Math.min((WC_BPD[c.id]||43200)*7,500000),logs=null,from=head,top=head-(o.depth||0)*(o.span||0);
  // ask every node of the chain and join the answers (a node can fail or quietly return nothing); if everything is empty, retry smaller stretches
  const ask=async(fb,tb,topics)=>{const ps=c.rpc.map(u=>wcCalls(u,[{jsonrpc:"2.0",id:1,method:"eth_getLogs",params:[{fromBlock:"0x"+fb.toString(16),toBlock:"0x"+tb.toString(16),address:addrs,topics}]}]).then(r=>{if(!r[0]||r[0].error)throw new Error((r[0]&&r[0].error&&r[0].error.message)||"no reply");return r[0].result||[]}));
    const rs=await Promise.allSettled(ps),ok=rs.filter(x=>x.status==="fulfilled").map(x=>x.value);if(!ok.length)throw rs[0].reason;const m=new Map();ok.forEach(a=>a.forEach(l=>m.set(l.transactionHash+":"+l.logIndex,l)));return [...m.values()]};
  let first=null;
  while(span>=1000){try{from=Math.max(0,top-span);const [a,b]=await Promise.all([ask(from,top,[T,null,me]),ask(from,top,[T,me])]),got=a.concat(b);
      if(got.length){logs=got;break}if(!first)first={span,from};if(o.span||span<=8000){logs=got;break}span=Math.floor(span/4)}catch(e){logs=null;span=Math.floor(span/4)}}
  if(!logs&&first){logs=[];span=first.span;from=first.from}
  if(!logs)throw new Error(tr("node did not allow reading history","node ne history padhne nahi di"));
  const gt=async bn=>{try{const b=await rp("eth_getBlockByNumber",[bn,false]);return Number(wcHex(b&&b.timestamp))*1000}catch(e){return 0}};
  const [t0,t1]=await Promise.all([gt("0x"+from.toString(16)),gt("0x"+top.toString(16))]),est=bn=>t0&&t1&&top>from?Math.round(t0+(parseInt(bn,16)-from)*(t1-t0)/(top-from)):0;
  const ts={};logs.forEach(l=>{ts[l.blockNumber]=est(l.blockNumber)});
  const out=logs.map(l=>{const coin=byA[String(l.address).toLowerCase()],fr="0x"+String(l.topics[1]).slice(26),to="0x"+String(l.topics[2]).slice(26),inn=to.toLowerCase()===w.addr.toLowerCase(),dec=WC.dec[c.id+coin]!=null?WC.dec[c.id+coin]:(c.id==="bsc"?18:6),amt=Number(wcHex(l.data))/Math.pow(10,dec);
    return coin?{id:c.id+"_"+l.transactionHash+"_"+parseInt(l.logIndex,16),t:ts[l.blockNumber]||0,dir:inn?"in":"out",coin,amt,cp:inn?fr:to,hash:l.transactionHash,chain:c.id}:null}).filter(Boolean).filter(x=>x.t>0);
  return{tx:out,span,raw:logs.length,days:Math.max(1,Math.round(span/(WC_BPD[c.id]||43200)))}}
// other tokens (Blockscout only) and a spam guess
async function wcFetchTokens(w,c){const pv=wcProv(c);if(!pv||pv.p!=="bs"||wcNeedKey(c,pv))return null;
  const j=await wcGet(`${pv.base}/api/v2/addresses/${w.addr}/token-balances${pv.key?"?apikey="+encodeURIComponent(pv.key):""}`),own=new Set(Object.values(c.tok).map(a=>a.toLowerCase())),o=[];
  (Array.isArray(j)?j:[]).forEach(b=>{const tk=b.token||{},a=String(tk.address_hash||tk.address||"").toLowerCase();if(!a||own.has(a)||(tk.type&&tk.type!=="ERC-20"))return;
    const dec=+tk.decimals||0,bal=+b.value/Math.pow(10,dec),rate=+tk.exchange_rate||0,txt=(tk.symbol||"")+" "+(tk.name||"");
    o.push({chain:c.id,addr:a,sym:String(tk.symbol||"?").slice(0,12),name:String(tk.name||"").slice(0,40),bal,usd:bal*rate,spam:!rate||/(\.com|\.io|\.xyz|\.net|visit|claim|reward|airdrop|voucher|bonus|http|www|t\.me)/i.test(txt)})});
  return o.slice(0,40)}
async function wcHist(id,more){
  const w=wcList().find(x=>x.id===id);if(!w)return;const have=new Map((w.tx||[]).map(x=>[x.id,x])),st={};let oth=(w.oth||[]).filter(o=>!(w.chains||[]).includes(o.chain)),any=false;
  await Promise.all((w.chains||[]).map(async cid=>{const c=WC_CHAINS.find(x=>x.id===cid);if(!c)return;
    try{const h0=(w.hst||{})[cid]||{},r=more&&h0.rpc?Object.assign(await wcFetchLogs(w,c,{span:h0.span,depth:(h0.depth||0)+1}),{rpc:1,depth:(h0.depth||0)+1}):await wcFetchTx(w,c);if(r.off)st[cid]={off:1};else if(r.nokey)st[cid]={nokey:1};else{r.tx.forEach(x=>have.set(x.id,Object.assign({},have.get(x.id),x)));st[cid]={t:Date.now(),n:r.tx.length,rpc:r.rpc?r.days*(1+(r.depth||0)):0,span:r.span,depth:r.depth||0,raw:r.raw};any=true}
      const t=await wcFetchTokens(w,c);if(t)oth=oth.concat(t)}catch(e){st[cid]={err:(e&&e.name==="AbortError")?tr("timed out","time out"):(e&&e.message)||"error"}}}));
  const tx=[...have.values()].sort((a,b)=>b.t-a.t).slice(0,300),w2=wcList().find(x=>x.id===id);if(!w2)return;
  await putRec(Object.assign({},w2,{tx,oth,hst:Object.assign({},w2.hst,st),hstT:any?Date.now():w2.hstT}))}
// ---------------- labels and order match
const wcLabOf=(w,t)=>(w.lab||{})[t.id]||null;
function wcNeedLab(){let n=0;wcList().forEach(w=>(w.tx||[]).forEach(t=>{if(!wcLabOf(w,t))n++}));return n}
function wcMatches(w,t){const used=new Set();wcList().forEach(x=>Object.values(x.lab||{}).forEach(l=>{if(l&&l.link)used.add(l.link)}));
  return (typeof orders!=="undefined"?orders:[]).filter(o=>o.coin===t.coin&&o.side===(t.dir==="in"?"BUY":"SELL")&&!used.has(o.id)&&o.status!=="Cancelled").map(o=>{const q=+o.qty||0,dq=Math.abs(q-t.amt),dt=Math.abs((+o.time||0)-t.t);return{o,dq,dt,s:(dq/Math.max(t.amt,1))*100+dt/36e5}}).filter(m=>m.dq<=Math.max(1,t.amt*0.01)&&m.dt<=36*36e5).sort((a,b)=>a.s-b.s).slice(0,3)}
async function wcSetLab(wid,tid,v){const w=wcList().find(x=>x.id===wid);if(!w)return;const lab=Object.assign({},w.lab);if(v)lab[tid]=v;else delete lab[tid];await putRec(Object.assign({},w,{lab}))}
sheets.wtx=function(arg){const [wid,tid]=String(arg).split("|"),w=wcList().find(x=>x.id===wid),t=w&&(w.tx||[]).find(x=>x.id===tid);if(!t)return;const cur=wcLabOf(w,t)||{},m=wcMatches(w,t),c=WC_CHAINS.find(x=>x.id===t.chain)||{n:t.chain};
  const ol=m.map(x=>`<button type="button" class="ns-row ns-go" data-lk="${esc(x.o.id)}"><span class="ns-tx"><b>${esc(x.o.cp||tr("Order","Order"))} · ${esc(x.o.mode||"P2P")} ${esc(x.o.side)}</b><small>${wcNum(x.o.qty)} ${esc(x.o.coin)} · ${wcWhen(+x.o.time||0)}</small></span><em class="nap-pill ok">${tr("Link","Jodo")}</em></button>`).join("");
  openSheet(`<div class="insw nap bp">${wcTop(t.dir==="in"?tr("Received","Mila"):tr("Send","Gaya"))}
   <div class="bp-card wc-hd"><b>${t.dir==="in"?"+":"−"}${wcNum(t.amt)} ${esc(t.coin)}</b><span>${esc(c.n)} · ${wcWhen(t.t)}</span><small>${t.dir==="in"?tr("From","Kahan se"):tr("To","Kisko")}: ${esc(t.cp)}</small><small>${esc(t.hash)}</small><div class="ns-tipb"><button type="button" class="mini ghost" id="wt-cp">${tr("Copy transaction ID","Transaction ID copy")}</button></div></div>
   ${m.length?`<div class="ns-sec">${tr("Looks like one of these orders","Shayad inme se koi order hai")}</div><div class="bp-card ns-card">${ol}</div>`:""}
   <div class="ns-sec">${tr("Label","Label")}</div><div class="bp-card wc-form"><div class="wc-chips">${WC_LABELS.filter(l=>l[0]!=="deal").map(l=>`<button type="button" class="wc-chip ${cur.label===l[0]?"on":""}" data-l="${l[0]}">${tr(l[1],l[2])}</button>`).join("")}</div><label><small>${tr("Note (optional)","Note (zaroori nahi)")}</small><input id="wt-n" value="${esc(cur.note||"")}" maxlength="80"></label></div>
   <div class="ns-foot"><button type="button" class="mini ghost" id="wt-clr">${tr("Remove label","Label hatao")}</button><button type="button" class="mini primary" data-close>${tr("Close","Band karo")}</button></div></div>`,el=>{
    const q=x=>el.querySelector(x),done=()=>{closeSheet();sheets.wallet(wid)};
    q("#wt-cp").onclick=()=>{try{navigator.clipboard.writeText(t.hash);toast(tr("Copied.","Copy ho gaya."))}catch(e){toast(t.hash)}};
    el.querySelectorAll("[data-l]").forEach(b=>b.onclick=async()=>{await wcSetLab(wid,tid,{label:b.dataset.l,note:(q("#wt-n").value||"").trim()});done()});
    el.querySelectorAll("[data-lk]").forEach(b=>b.onclick=async()=>{await wcSetLab(wid,tid,{label:"deal",link:b.dataset.lk,note:(q("#wt-n").value||"").trim()});done()});
    q("#wt-clr").onclick=async()=>{await wcSetLab(wid,tid,null);done()}})};
// ---------------- wallet sheet: list, other tokens, statement
function wcRows(w,f,all){let L=(w.tx||[]).filter(t=>f==="all"||t.dir===f);const more=!all&&L.length>15;if(!all)L=L.slice(0,15);
  return L.map(t=>{const l=wcLabOf(w,t),o=l&&l.link&&(typeof orders!=="undefined"?orders:[]).find(x=>x.id===l.link);
    return `<button type="button" class="ns-row ns-go wc-tx" data-sheet="wtx:${esc(w.id)}|${esc(t.id)}"><span class="wc-dir ${t.dir}">${t.dir==="in"?"↓":"↑"}</span><span class="ns-tx"><b>${t.dir==="in"?"+":"−"}${wcNum(t.amt)} ${esc(t.coin)}</b><small>${wcWhen(t.t)} · ${esc((WC_CHAINS.find(c=>c.id===t.chain)||{n:t.chain}).n)} · ${esc(wcShort(t.cp))}</small></span>${l?`<em class="nap-pill ok">${l.label==="deal"&&o?esc((o.cp||"").slice(0,14)||wcLab("deal")):esc(wcLab(l.label))}</em>`:`<em class="nap-pill warn">${tr("Label?","Label?")}</em>`}</button>`}).join("")+(more?`<p class="note wc-more">${tr("Showing the latest 15. Export the statement for all.","Aakhri 15 dikh rahe hain. Sab ke liye statement export karo.")}</p>`:"")}
function wcCsv(ws){const rows=[["Date","Time","Wallet","Chain","Direction","Coin","Amount","Counterparty address","Label","Note","Linked order","Transaction ID"]];
  ws.forEach(w=>(w.tx||[]).slice().sort((a,b)=>a.t-b.t).forEach(t=>{const l=wcLabOf(w,t)||{},o=l.link&&(typeof orders!=="undefined"?orders:[]).find(x=>x.id===l.link),d=new Date(t.t);
    rows.push([d.toLocaleDateString("en-CA"),d.toLocaleTimeString("en-GB"),w.name,(WC_CHAINS.find(c=>c.id===t.chain)||{n:t.chain}).n,t.dir==="in"?"Received":"Send",t.coin,t.amt,t.cp,l.label?(WC_LABELS.find(x=>x[0]===l.label)||[0,l.label])[1]:"",l.note||"",o?(o.cp||"")+" "+o.side+" "+o.qty:"",t.hash])}));
  return "﻿"+rows.map(r=>r.map(c=>'"'+String(c==null?"":c).replace(/"/g,'""')+'"').join(",")).join("\n")}
function wcWalletExtra(id){const w=wcList().find(x=>x.id===id),root=document.querySelector("#sheetBody .insw");if(!w||!root||root.querySelector("#wcx"))return;
  const foot=root.querySelector(".ns-foot"),h=w.hst||{},f=WC.f||"all",nl=(w.tx||[]).filter(t=>!wcLabOf(w,t)).length;
  const probs=(w.chains||[]).map(cid=>{const s=h[cid],c=WC_CHAINS.find(x=>x.id===cid);if(!s||!c)return"";if(s.rpc)return`<li>${esc(c.n)}: ${tr("read the last ~"+s.rpc+" days from the chain: "+(s.raw||0)+" USDT/USDC transfers found. Add a free key in Explorer settings for full history.","pichhle ~"+s.rpc+" din chain se padhe: "+(s.raw||0)+" USDT/USDC transfer mile. Poori history ke liye Explorer settings me free key daalo.")}</li>`;if(s.nokey)return`<li>${esc(c.n)}: ${tr("add a free explorer key in Explorer settings to read the history","history padhne ke liye Explorer settings me free key daalo")}</li>`;if(s.off)return"";if(s.err)return`<li>${esc(c.n)}: ${esc(s.err)}</li>`;return""}).join("");
  const sp=(w.oth||[]).filter(o=>{const ov=wcCfg().spam[o.chain+o.addr];return ov===undefined?o.spam:ov}),good=(w.oth||[]).filter(o=>!sp.includes(o));
  const tokRow=(o,isSp)=>`<div class="ns-row"><span class="ns-tx"><b>${esc(o.sym)}</b><small>${esc(o.name)} · ${esc((WC_CHAINS.find(c=>c.id===o.chain)||{n:o.chain}).n)}</small></span><span class="wc-tb">${wcNum(o.bal)}${o.usd>0?`<small>≈ $${wcNum(o.usd)}</small>`:""}</span><button type="button" class="mini ghost" data-sp="${esc(o.chain+o.addr)}" data-v="${isSp?0:1}">${isSp?tr("Not spam","Spam nahi"):tr("Spam","Spam hai")}</button></div>`;
  const html=`<div id="wcx"><div class="ns-sec">${tr("Send / Received","Gaya / Mila")}${nl?` · <span class="warnline">${nl} ${tr("need a label","par label baaki")}</span>`:""}</div><div class="wc-seg" id="wcx-f">${[["all",tr("All","Sab")],["in",tr("Received","Mila")],["out",tr("Send","Gaya")]].map(x=>`<button type="button" class="${f===x[0]?"on":""}" data-f="${x[0]}">${x[1]}</button>`).join("")}</div>
   <div class="bp-card ns-card">${(w.tx||[]).length?wcRows(w,f,false):`<p class="bp-empty">${tr("No transfers yet. Tap Refresh, or set an explorer in Explorer settings.","Abhi koi transfer nahi. Refresh dabao, ya Explorer settings me explorer lagao.")}</p>`}</div>
   ${probs?`<ul class="ns-warn">${probs}</ul>`:""}
   ${good.length||sp.length?`<div class="ns-sec">${tr("Other tokens","Doosre tokens")}</div><div class="bp-card ns-card">${good.slice(0,15).map(o=>tokRow(o,false)).join("")||`<p class="bp-empty">${tr("No other tokens.","Koi doosra token nahi.")}</p>`}${sp.length?`<details class="ns-fold"><summary class="ns-row ns-go"><span class="ns-tx"><b>${sp.length} ${tr("hidden as spam","spam samajh kar chhupe")}</b><small>${tr("Tokens that look like free airdrops or ads. Do not tap links in them.","Free airdrop ya vigyapan jaise token. Inke link par mat dabao.")}</small></span><svg viewBox="0 0 24 24" class="bp-ch"><path d="M9 6l6 6-6 6"/></svg></summary>${sp.slice(0,30).map(o=>tokRow(o,true)).join("")}</details>`:""}</div>`:""}
   <div class="ns-foot" style="margin-top:6px"><button type="button" class="mini ghost" id="wcx-csv">${tr("Export statement (CSV)","Statement export (CSV)")}</button><button type="button" class="mini ghost" id="wcx-set">${tr("Explorer settings","Explorer settings")}</button>${Object.values(h).some(x=>x&&x.rpc)?`<button type="button" class="mini ghost" id="wcx-old">${tr("Load older","Aur purane")}</button>`:""}<button type="button" class="mini ghost" id="wcx-hist">${tr("Refresh transfers","Transfer refresh")}</button></div></div>`;
  foot.insertAdjacentHTML("beforebegin",html);
  const q=x=>root.querySelector(x);
  root.querySelectorAll("#wcx-f [data-f]").forEach(b=>b.onclick=()=>{WC.f=b.dataset.f;root.querySelector("#wcx").remove();wcWalletExtra(id)});
  root.querySelectorAll("[data-sp]").forEach(b=>b.onclick=()=>{const c=wcCfg();c.spam[b.dataset.sp]=b.dataset.v==="1";wcCfgSave(c);root.querySelector("#wcx").remove();wcWalletExtra(id)});
  q("#wcx-csv").onclick=async()=>{try{await saveFile(`Pexai-wallet-${(w.name||"wallet").replace(/\s+/g,"-")}-${new Date().toLocaleDateString("en-CA")}.csv`,wcCsv([w]));toast(tr("Statement saved.","Statement save ho gaya."))}catch(e){toast(tr("Could not save.","Save nahi hua."))}};
  q("#wcx-set").onclick=()=>{closeSheet();setTimeout(()=>sheets.walletset(),60)};
  if(q("#wcx-old"))q("#wcx-old").onclick=async()=>{q("#wcx-old").textContent=tr("Loading…","Load ho raha hai…");await wcHist(id,true);sheets.wallet(id)};
  q("#wcx-hist").onclick=async()=>{q("#wcx-hist").textContent=tr("Updating…","Update ho raha hai…");await wcHist(id);sheets.wallet(id)}}
const __wcSheet=sheets.wallet;sheets.wallet=function(id){__wcSheet(id);try{wcWalletExtra(id)}catch(e){console.error(e)}};
// refresh also reads the transfer history (manual refresh, or at most every 30 minutes on its own)
const __wcSA=wcSyncAll;wcSyncAll=async function(manual){if(WC.busy)return;await __wcSA(manual);
  if(manual||Date.now()-(WC.hLast||0)>1800000){WC.hLast=Date.now();for(const w of wcList()){try{await wcHist(w.id)}catch(e){console.error(e)}}}
  try{await wcSnap()}catch(e){}};
// ---------------- daily balance snapshot and graph
async function wcSnap(){const L=wcList();if(!L.length)return;const d=new Date().toLocaleDateString("en-CA"),T=wcAll(),id="ws_"+d,old=recs.find(r=>r.id===id);
  if(old&&Math.abs((old.usdt||0)-T.USDT)<0.005&&Math.abs((old.usdc||0)-T.USDC)<0.005)return;
  await putRec({id,kind:"wsnap",date:d,t:Date.now(),usdt:T.USDT,usdc:T.USDC})}
function wcGraph(){const S=recs.filter(r=>r.kind==="wsnap").sort((a,b)=>a.date<b.date?-1:1).slice(-30);if(S.length<2)return`<p class="wc-up">${tr("The balance graph starts after two different days.","Balance ka graph do alag din ke baad shuru hoga.")}</p>`;
  const v=S.map(s=>s.usdt+s.usdc),mn=Math.min.apply(null,v),mx=Math.max.apply(null,v),W=320,H=70,P=6,x=i=>P+i*(W-2*P)/(S.length-1),y=a=>H-P-(mx===mn?0.5:(a-mn)/(mx-mn))*(H-2*P);
  const pts=v.map((a,i)=>x(i).toFixed(1)+","+y(a).toFixed(1)).join(" "),up=v[v.length-1]>=v[0];
  return `<div class="wc-gr"><div class="wc-grh"><b>${tr("Balance history","Balance ka itihaas")}</b><span>${S[0].date} → ${S[S.length-1].date}</span></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${tr("Balance history","Balance ka itihaas")}"><polyline fill="none" stroke="${up?"#16a34a":"#dc2626"}" stroke-width="2" stroke-linejoin="round" points="${pts}"/></svg><div class="wc-grl"><span>${wcNum(mn)}</span><span>${wcNum(v[v.length-1])} USDT+USDC</span><span>${wcNum(mx)}</span></div></div>`}
// ---------------- extras under the wallet block: gas alerts, labels to do, graph, settings link
function wcGas(){const cfg=wcCfg(),out=[];wcList().forEach(w=>(w.chains||[]).forEach(cid=>{const min=+cfg.gas[cid],b=(w.bal||{})[cid],c=WC_CHAINS.find(x=>x.id===cid);if(min>0&&b&&b.nat!=null&&b.nat<min)out.push(tr(`${w.name}: only ${wcNum(b.nat)} ${c.sym} left on ${c.n}. Sending may fail.`,`${w.name}: ${c.n} par sirf ${wcNum(b.nat)} ${c.sym} bacha hai. Bhejna fail ho sakta hai.`))}));return out}
const __wcR=wcRender;wcRender=function(){__wcR();const box=document.querySelector("#wcBox");if(!box)return;const L=wcList();
  const set=`<button type="button" class="link" data-sheet="walletset" style="margin:0 4px">${tr("Explorer settings","Explorer settings")}</button>`;
  if(!L.length){box.insertAdjacentHTML("beforeend",`<p class="wc-up">${set}</p>`);return}
  const g=wcGas(),nl=wcNeedLab();
  box.insertAdjacentHTML("beforeend",(g.length?`<ul class="ns-warn">${g.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:"")+(nl?`<p class="wc-cmp"><b>${nl}</b> ${tr("transfers need a label. Open a wallet to label them.","transfer par label baaki hai. Wallet kholkar label lagao.")}</p>`:"")+wcGraph()+`<p class="wc-up">${set}</p>`)};
// ---------------- explorer settings (keys, per-chain explorer, gas limit)
sheets.walletset=function(){const cfg=wcCfg(),row=c=>{const o=cfg.chains[c.id]||{},pv=wcProv(c);
  return `<div class="wc-cs"><b>${esc(c.n)}</b><div class="wc-g2"><label><small>${tr("Explorer","Explorer")}</small><select data-c="${c.id}" data-k="prov"><option value="bs" ${(o.prov||"bs")==="bs"?"selected":""}>Blockscout</option><option value="es" ${o.prov==="es"?"selected":""}>Etherscan V2</option><option value="off" ${o.prov==="off"?"selected":""}>${tr("Off","Band")}</option></select></label><label><small>${tr("Low "+c.sym+" warning below","Kam "+c.sym+" ki chetavani, isse neeche")}</small><input type="number" step="any" min="0" inputmode="decimal" data-c="${c.id}" data-k="gas" value="${cfg.gas[c.id]||""}" placeholder="${tr("off","band")}"></label></div><label><small>${tr("Own explorer address (optional)","Apna explorer address (zaroori nahi)")}</small><input data-c="${c.id}" data-k="base" value="${esc(o.base||"")}" placeholder="${esc(pv?pv.base:"")}" autocapitalize="off" spellcheck="false"></label></div>`};
  openSheet(`<div class="insw nap bp">${wcTop(tr("Explorer settings","Explorer settings"))}
   <div class="bp-card ns-card wc-warn"><p>${tr("The transfer list needs an explorer. Get a free key from Blockscout (one key for many chains) or Etherscan, and type it here. It stays on this phone. Never paste a key in a chat.","Transfer ki list ke liye explorer chahiye. Blockscout (ek key kai chain ke liye) ya Etherscan se free key lo aur yahan likho. Ye isi phone me rehti hai. Key kisi chat me mat bhejo.")}</p></div>
   <div class="bp-card wc-form"><label><small>${tr("Blockscout key","Blockscout key")}</small><input id="wk-bs" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(cfg.bsKey||"")}" placeholder="proapi_…"></label><label><small>${tr("Etherscan key (optional)","Etherscan key (zaroori nahi)")}</small><input id="wk-es" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(cfg.esKey||"")}"></label></div>
   <p class="note">${tr("Etherscan's free plan covers Ethereum, Polygon and Arbitrum only (checked on their chain list). Other chains need Blockscout or a paid plan.","Etherscan ka free plan sirf Ethereum, Polygon aur Arbitrum ke liye hai (unki chain list me dekha). Baaki chain ke liye Blockscout ya paid plan chahiye.")}</p>
   <div class="ns-sec">${tr("Per chain","Chain ke hisaab se")}</div><div class="bp-card wc-form">${WC_CHAINS.map(row).join("")}</div>
   <div class="ns-foot"><button type="button" class="mini ghost" data-close>${tr("Cancel","Cancel")}</button><button type="button" class="mini primary" id="wk-ok">${tr("Save","Save karo")}</button></div></div>`,el=>{
    el.querySelector("#wk-ok").onclick=()=>{const c=wcCfg();c.bsKey=(el.querySelector("#wk-bs").value||"").trim();c.esKey=(el.querySelector("#wk-es").value||"").trim();
      el.querySelectorAll("[data-c]").forEach(i=>{const id=i.dataset.c,k=i.dataset.k,v=(i.value||"").trim();if(k==="gas"){if(+v>0)c.gas[id]=+v;else delete c.gas[id]}else{c.chains[id]=c.chains[id]||{};if(v&&!(k==="prov"&&v==="bs"))c.chains[id][k]=v;else delete c.chains[id][k]}});
      wcCfgSave(c);closeSheet();toast(tr("Saved.","Save ho gaya."));try{renderWallet()}catch(e){}}})};

// Settings: the explorer keys live here too (same place as the AI key). Both places read and write the same saved value.
(function(){const bs=document.querySelector("#wc-bs"),es=document.querySelector("#wc-es"),lb=document.querySelector("#wcKeyLbl");if(!bs||!es)return;
  const paint=()=>{const c=wcCfg();bs.value=c.bsKey||"";es.value=c.esKey||"";if(lb)lb.textContent=c.bsKey?tr("Blockscout key saved","Blockscout key saved hai"):c.esKey?tr("Etherscan key saved","Etherscan key saved hai"):tr("Not set","Set nahi")};
  const save=()=>{const c=wcCfg(),v=(bs.value||"").trim(),e=(es.value||"").trim();if(/^https?:\/\//i.test(v)){toast(tr("That is a link, not a key. A Blockscout key starts with proapi_","Ye link hai, key nahi. Blockscout key proapi_ se shuru hoti hai"));return}
    c.bsKey=v;c.esKey=e;if(!v)delete c.bsKey;if(!e)delete c.esKey;wcCfgSave(c);paint()};
  bs.onchange=save;es.onchange=save;paint();
  const d=document.querySelector("#wcSet");if(d)d.addEventListener("toggle",paint)})();
