// Pex: answers that the audit showed were missing or wrong (all offline, from the user's own data).
// Each rule is narrow; anything it does not match goes on to the older brain unchanged.
(function(){
const NUMW={ek:1,do:2,teen:3,char:4,chaar:4,paanch:5,panch:5,chhe:6,saat:7,aath:8,nau:9,das:10};
function pxAmt(s){ // "2 lakh", "50k", "5000", "2.5 lakh", "1 crore"
  const m=String(s).toLowerCase().replace(/,/g,"").match(/(\d+(?:\.\d+)?)\s*(k|hazaar|hazar|thousand|lakh|lac|l|crore|cr)?\b/);if(!m)return null;
  let n=+m[1];const u=m[2]||"";if(/^(k|hazaar|hazar|thousand)$/.test(u))n*=1e3;else if(/^(lakh|lac|l)$/.test(u))n*=1e5;else if(/^(crore|cr)$/.test(u))n*=1e7;return n}
const fmt=n=>(+n).toLocaleString("en-IN",{maximumFractionDigits:2});
const rupee=n=>(n<0?"−":"")+"₹"+fmt(Math.abs(n));
function pxRate(){ // a rate to convert with: what you actually sold at lately, else the market
  const L=orders.filter(o=>o.status==="Completed"&&o.coin==="USDT"&&o.time>Date.now()-7*864e5);const s=L.filter(o=>o.side==="SELL"),q=s.reduce((a,o)=>a+o.qty,0);
  if(q)return{r:s.reduce((a,o)=>a+o.qty*o.rate,0)/q,src:LA.t("your sell rate (7 days)","tumhara becha hua rate (7 din)")};
  if(typeof MK!=="undefined"&&MK.usdtInr)return{r:MK.usdtInr,src:LA.t("market rate","market rate")};return null}
const dayKey=t=>new Date(t).toLocaleDateString("en-CA");
function lastOrders(n,days){let L=[...orders].sort((a,b)=>b.time-a.time);if(days!=null){const d0=new Date();d0.setHours(0,0,0,0);const a=d0.getTime()-days*864e5,b=a+864e5;L=L.filter(o=>o.time>=a&&o.time<b)}return L.slice(0,n)}
const ordLine=o=>`${new Date(o.time).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit",hour12:true})} · ${o.side==="BUY"?LA.t("Bought","Kharida"):LA.t("Sold","Becha")} ${fmt(o.qty)} ${o.coin} @ ₹${(+o.rate).toFixed(2)}${o.cp?" · "+o.cp:""}${o.status!=="Completed"?" ("+o.status+")":""}`;
function pxMore(q0,out){
  const q=" "+String(q0).toLowerCase().replace(/\s+/g," ").trim()+" ";LA.hi=pref("lang")!=="English"||/\b(kitna|kitne|kitni|kya|hai|ko|se|aaj|kal|kaise|batao|ka|ki|ke|me|mein|hua|karu|nahi|mera|mere|kaun|kisne|sabse|pe|par|hafte|pichhle|log)\b/.test(q);LA.keepHi=LA.hi;
  const done=t=>{try{return brDone(q0,out,t)}catch(e){out.textContent=t;return true}};
  // what can you do
  if(/\b(tu|tum|aap|app)\b.*\b(kya|kaun|kon)\b.*\b(kar sakta|kar sakte|kar paata|kar pata|karta)\b|\bkya kya (kar|puch|bata)/.test(q))
    return done(LA.t("I can answer from your data without internet and prepare entries. Try:","Main tumhare data se bina internet ke jawab deta hu aur entry bana deta hu. Aise poocho:")+"\n• aaj ka profit · is hafte kitna kamaya\n• Vineet ko kitna dena hai\n• SBI ka limit · kaun sa bank me paisa lu\n• 500 usdt 93 pe becha Ravi ko\n• 1000 usdt kitne rupaye\n• last 5 orders · sabse zyada order kisne diya\n• kal 11 baje Amit ko payment yaad dilana");
  // convert: "1000 usdt kitne rupaye", "2 lakh me kitna usdt", "rate 93 pe 2 lakh me kitna usdt"
  let m=q.match(/(\d[\d.,]*\s*(?:k|hazaar|hazar|lakh|lac)?)\s*(?:usdt|usd|dollar)\s*(?:ke|ka|ki)?\s*(?:kitne|kitna)\s*(?:rupaye|rupay|rupees|inr|rs|paise)/);
  if(m){const n=pxAmt(m[1]),rt=pxRate();if(n&&rt)return done(`${fmt(n)} USDT ≈ ${rupee(n*rt.r)}\n(${LA.t("at","rate")} ₹${rt.r.toFixed(2)}, ${rt.src})`)}
  m=q.match(/(?:rate\s*)?(\d+(?:\.\d+)?)\s*(?:pe|par|pr|per|@)\s*(\d[\d.,]*\s*(?:k|hazaar|hazar|lakh|lac)?)\s*(?:rupaye|rupay|rupees|rs|ka|ke|me|mein)?\s*(?:me|mein|ka|ke)?\s*(?:kitna|kitne)\s*(?:usdt|usd|coin|dollar)/);
  if(m){const r=+m[1],amt=pxAmt(m[2]);if(r>0&&amt)return done(`${rupee(amt)} ÷ ₹${r} = ${fmt(amt/r)} USDT`)}
  m=q.match(/(\d[\d.,]*\s*(?:k|hazaar|hazar|lakh|lac)?)\s*(?:rupaye|rupay|rupees|rs|₹)\s*(?:me|mein|ka|ke)\s*(?:kitna|kitne)\s*(?:usdt|usd|dollar)/);
  if(m){const n=pxAmt(m[1]),rt=pxRate();if(n&&rt)return done(`${rupee(n)} ≈ ${fmt(n/rt.r)} USDT\n(${LA.t("at","rate")} ₹${rt.r.toFixed(2)}, ${rt.src})`)}
  // who gave the most orders
  if(/sabse (zyada|jyada|bahut)\b.*\border\b.*\b(kisne|kis ne|kaun|kon|diya)\b|\bkaun\b.*\bsabse (zyada|jyada)\b.*\border\b/.test(q)){const c={};orders.filter(o=>o.cp).forEach(o=>{c[o.cp]=(c[o.cp]||0)+1});const t=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,5);
    if(t.length)return done(LA.t("Most orders from:","Sabse zyada order inse:")+"\n"+t.map((x,i)=>`${i+1}. ${x[0]}: ${x[1]} ${LA.t("orders","order")}`).join("\n"))}
  // buy vs sell rate gap
  if(/\b(buy|kharid)\b.*\b(sell|bech)\b.*\b(rate|difference|farak|spread|gap)\b|\bspread\b/.test(q)){const st=stats(orders.filter(o=>o.time>Date.now()-7*864e5));
    if(st.b.avg&&st.s.avg)return done(`${LA.t("Last 7 days","Pichhle 7 din")}:\n• ${LA.t("Buy avg","Kharid avg")} ₹${st.b.avg.toFixed(2)}\n• ${LA.t("Sell avg","Bech avg")} ₹${st.s.avg.toFixed(2)}\n• ${LA.t("Spread","Farak")} ${rupee(st.s.avg-st.b.avg)} ${LA.t("per USDT","per USDT")}`)}
  // profit per usdt
  if(/\bprofit\b.*\bper\s*usdt\b|\bper\s*usdt\b.*\b(profit|kamai|kamaya)\b|\busdt (pe|par) kitna (profit|kamaya)\b/.test(q)){const L=orders.filter(o=>o.time>Date.now()-7*864e5&&o.status==="Completed"),st=stats(L),vol=st.s.q;
    if(vol>0)return done(`${LA.t("Last 7 days","Pichhle 7 din")}: ${rupee(st.profit)} ${LA.t("on","par")} ${fmt(vol)} USDT ${LA.t("sold","becha")}\n= ${(st.profit/vol<0?"−":"")+"₹"+Math.abs(st.profit/vol).toFixed(2)} ${LA.t("per USDT","per USDT")}`)}
  // best day for profit
  if(/\bsabse (zyada|jyada)\b.*\bprofit\b.*\b(din|day|tarikh)\b|\bbest day\b/.test(q)){const g={};orders.forEach(o=>{(g[dayKey(o.time)]=g[dayKey(o.time)]||[]).push(o)});
    const t=Object.entries(g).map(([d,l])=>[d,listProfit(l)]).sort((a,b)=>b[1]-a[1]).slice(0,3);if(t.length)return done(LA.t("Best days by profit:","Sabse zyada profit wale din:")+"\n"+t.map((x,i)=>`${i+1}. ${new Date(x[0]).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}: ${rupee(x[1])}`).join("\n"))}
  // list of orders
  m=q.match(/\b(?:last|pichhle|pichle|aakhri|akhri|latest)\s*(\d+)\s*(?:order|orders)\b/);
  const yd=/\bkal ke order|\bkal ke orders|\bkal ke trade/.test(q),td=/\baaj ke order|\baaj ke orders|\baaj ke trade/.test(q);
  if(m||yd||td){const L=m?lastOrders(Math.min(+m[1],15)):lastOrders(15,yd?1:0);
    const head=L.length?(m?LA.t("Latest orders:","Aakhri orders:"):yd?LA.t("Yesterday's orders:","Kal ke orders:"):LA.t("Today's orders:","Aaj ke orders:")):LA.t("No orders found.","Koi order nahi mila.");
    const r=done(head);if(L.length){const d=document.createElement("div");d.className="pxl";d.innerHTML=L.map(o=>`<div class="pxr ${o.status==="Completed"?"":"x"}"><span class="pxs ${o.side==="BUY"?"b":"s"}">${o.side==="BUY"?LA.t("BUY","BUY"):LA.t("SELL","SELL")}</span><span class="pxm"><b>${fmt(o.qty)} ${esc(o.coin)} @ ₹${(+o.rate).toFixed(2)}</b><small>${esc(o.cp||"")}${o.cp?" · ":""}${new Date(o.time).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit",hour12:true})}${o.status!=="Completed"?" · "+esc(o.status):""}</small></span><span class="pxt">${rupee(o.qty*o.rate)}</span></div>`).join("");const bd=out.querySelector(".labadge");out.insertBefore(d,bd)}return r}
  // weekly report = this week
  if(/\b(weekly|hafte ka|haftewar|week)\b.*\b(summary|report|hisab|hisaab)\b/.test(q)){const a=Date.now()-7*864e5,L=orders.filter(o=>o.time>a),st=stats(L);
    return done(`${LA.t("Last 7 days","Pichhle 7 din")}:\n• ${LA.t("Profit","Profit")} ${rupee(st.profit)}\n• ${L.length} ${LA.t("orders","order")} (${L.filter(o=>o.status==="Completed").length} ${LA.t("done","poore")}, ${L.filter(o=>o.status==="Cancelled").length} ${LA.t("cancelled","cancel")})\n• ${LA.t("Bought","Kharida")} ${fmt(st.b.q)} · ${LA.t("Sold","Becha")} ${fmt(st.s.q)} USDT`)}
  // this week vs last week
  if(/\b(pichhle|pichle|last)\s*(hafte|week)\b.*\b(se|vs)\b.*\b(zyada|kam|better|jyada|farak)\b|\b(hafte|week)\b.*\b(pichhle|last)\b.*\b(se|vs)\b/.test(q)){const r=laAnswer0(LA.t("this week vs last week","is hafte vs pichhle hafte"),out);if(r)return true}
  // how many people traded
  if(/\bkitne\b.*\b(log|party|parties|trader|traders|customer|customers|banda|bande)\b/.test(q)&&!/\bdena|lena|baki|baaki\b/.test(q)){const d=/\bkal\b/.test(q)?1:0,L=lastOrders(9999,d),s=new Set(L.map(o=>o.cp).filter(Boolean));
    return done(`${d?LA.t("Yesterday","Kal"):LA.t("Today","Aaj")}: ${s.size} ${LA.t("different people","alag log")}, ${L.length} ${LA.t("orders","order")}`)}
  // cash in hand
  if(/\bcash\b.*\b(kitna|kitne|balance|hai|bacha)\b|\bcash me kitna\b/.test(q)&&!/\bdeal|order|bech|becha|liya\b/.test(q)){const {bal}=balances(),cb=allBanks.filter(b=>b.type==="Cash");
    if(cb.length)return done(LA.t("Cash:","Cash:")+"\n"+cb.map(b=>`• ${b.name}: ${rupee(bal[b.id]||0)}`).join("\n")+(cb.length>1?`\n${LA.t("Total","Kul")}: ${rupee(cb.reduce((a,b)=>a+(bal[b.id]||0),0))}`:""));
    return done(LA.t("No cash account added yet. Add one in Banks, type Cash.","Cash account abhi nahi hai. Banks me Cash type ka account jodo."))}
  // cancelled today
  if(/\b(cancel|cancelled)\b.*\b(kitne|kitna|how many)\b|\bkitne\b.*\b(cancel|cancelled)\b/.test(q)&&!/\bkal raat|raat\b/.test(q)){const d=/\bkal\b/.test(q)?1:0,L=lastOrders(9999,d),c=L.filter(o=>o.status==="Cancelled");
    return done(`${d?LA.t("Yesterday","Kal"):LA.t("Today","Aaj")}: ${c.length} ${LA.t("cancelled of","cancel,")} ${L.length} ${LA.t("orders","order")}${c.length?"\n"+c.slice(0,5).map(ordLine).join("\n"):""}`)}
  return false}
let laAnswer0=null;
if(typeof laAnswer==="function"){laAnswer0=laAnswer;laAnswer=function(q,out){try{if(pxMore(q,out))return true}catch(e){console.error(e)}return laAnswer0(q,out)}}
window.pxMore=pxMore})();
