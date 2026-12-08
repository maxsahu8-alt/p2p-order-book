// Pex v6: agent steps (pay flow with a smart bank pick), incoming-payment auto-match, risk warnings, profit patterns.
// Rule for everything here: Pex prepares and suggests, a person taps to confirm. Nothing money-related happens by itself.
(function(){
const T=(a,b)=>LA.t(a,b);
const fmt=n=>(+n).toLocaleString("en-IN",{maximumFractionDigits:2});
const rupee=n=>(n<0?"−":"")+"₹"+fmt(Math.abs(n));
const R2=n=>+(+n).toFixed(2);
const cpGet=name=>{try{return cpStats()[cpKey(name||"")]||null}catch(e){return null}};
const sellP=()=>{try{return ACC().sellP||{}}catch(e){return{}}};

// ================= 3. risk (from your own history only)
function pxRisk(name,amount,exId){const r=[];let pts=0;
  try{const tag=cpTag(name);if(tag&&tag.tag==="block")return{lvl:3,pts:9,reasons:[T("you blocked this person","tumne isko block kiya hai")]};
    const ex=exId?orders.find(o=>o.id===exId):null,c0=cpGet(name),c=c0&&ex?{...c0,n:c0.n-1,c:c0.c-(ex.status==="Cancelled"?1:0),ap:c0.ap-(ex.status==="Appeal"?1:0)}:c0,n=c?c.n:0,done=orders.filter(o=>o.status==="Completed").map(o=>orderTotal(o)).sort((a,b)=>a-b),med=done.length?done[Math.floor(done.length/2)]:0;
    if(!n){pts+=1;r.push(T("first order from this person","is banday ka pehla order"))}
    if(med&&amount>3*med&&n<=2){pts+=2;r.push(T(`${(amount/med).toFixed(1)}× your usual order size`,`tumhare normal order se ${(amount/med).toFixed(1)} guna bada`))}
    if(c&&n>=3&&c.c/n>=.3){pts+=2;r.push(T(`${Math.round(c.c/n*100)}% of their orders were cancelled`,`inke ${Math.round(c.c/n*100)}% order cancel hue`))}
    if(c&&n>=3&&(c.ap>=2||c.ap/n>=.25)){pts+=2;r.push(T(`${c.ap} appeals before`,`pehle ${c.ap} appeal ho chuke`))}
    if(c&&n>=2){const mx=Math.max(0,...orders.filter(o=>o.cp&&cpKey(o.cp)===cpKey(name)&&o.status==="Completed").map(o=>orderTotal(o)));if(mx&&amount>2.5*mx){pts+=1;r.push(T("much larger than their past orders","unke pichle orders se kaafi bada"))}}
    if(tag&&tag.tag==="star")pts-=2}catch(e){}
  return{lvl:pts>=4?3:pts>=2?2:pts>=1?1:0,pts,reasons:r}}
window.pexRisk=pxRisk;
if(typeof ACT!=="undefined"&&ACT.add_order){const d0=ACT.add_order.d;ACT.add_order.d=a=>{let s=d0(a);try{if(a.counterparty){const k=pxRisk(a.counterparty,(+a.qty||0)*(+a.rate||0));if(k.lvl>=2)s+=" · ⚠ "+(k.lvl>=3?T("high risk: ","bahut risky: "):T("careful: ","dhyan: "))+k.reasons.join(", ")}}catch(e){}return s}}

// ================= 4. patterns: where the money is made
function pxPat(by,days){const a=Date.now()-(+days||90)*864e5,SP=sellP(),g={};
  orders.filter(o=>o.time>=a&&o.status==="Completed"&&o.side==="SELL").forEach(o=>{const p=+SP[o.id]||0,t=orderTotal(o);let keys=[];
    if(by==="hour")keys=[[new Date(o.time).getHours(),1]];
    else if(by==="weekday")keys=[[new Date(o.time).getDay(),1]];
    else if(by==="party")keys=[[o.cp||"—",1]];
    else if(by==="bank"){const sp=o.splits||[],tot=sp.reduce((s,x)=>s+(+x.amt||0),0);keys=tot?sp.map(x=>[(allBanks.find(b=>b.id===x.bank)||{}).name||x.bank,(+x.amt||0)/tot]):[]}
    keys.forEach(([k,w])=>{const x=g[k]=g[k]||{k,profit:0,n:0,vol:0};x.profit+=p*w;x.n+=w;x.vol+=t*w})});
  return Object.values(g).map(x=>({...x,per:x.n?x.profit/x.n:0}))}
const DOW=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const hLbl=h=>(h%12||12)+(h<12?"am":"pm");
function patText(by,days){const L=pxPat(by,days).filter(x=>x.n>=(by==="hour"?2:1)).sort((a,b)=>b.profit-a.profit);if(!L.length)return null;
  const top=L.slice(0,by==="hour"?3:5),lab=x=>by==="hour"?`${hLbl(+x.k)}–${hLbl((+x.k+1)%24)}`:by==="weekday"?DOW[+x.k]:x.k;
  const worst=L.length>2?L[L.length-1]:null;
  return T(`Profit by ${by==="hour"?"hour":by==="weekday"?"weekday":by==="bank"?"bank":"person"} (last ${days||90} days, sells only):`,`${by==="hour"?"Ghante":by==="weekday"?"Din":by==="bank"?"Bank":"Banda"} ke hisab se profit (pichle ${days||90} din, sirf sell):`)+"\n"+top.map((x,i)=>`${i+1}. ${lab(x)}: ${rupee(x.profit)} · ${Math.round(x.n)} ${T("orders","order")} · ${rupee(x.per)}/${T("order","order")}`).join("\n")+(worst&&worst.profit<top[top.length-1].profit&&worst.profit<=0?"\n"+T("Weakest","Sabse kamzor")+": "+lab(worst)+" ("+rupee(worst.profit)+")":"")}
if(window.pexAddTool)pexAddTool({name:"get_profit_patterns",description:"Where profit comes from (sell orders only): by hour of day, weekday, bank or counterparty over the last N days.",parameters:{type:"OBJECT",properties:{by:{type:"STRING",enum:["hour","weekday","bank","party"]},days:{type:"INTEGER"}},required:["by"]}},({by,days})=>{const L=pxPat(by||"hour",days||90).sort((a,b)=>b.profit-a.profit).slice(0,10);return{by:by||"hour",days:days||90,rows:L.map(x=>({key:by==="weekday"?DOW[+x.k]:by==="hour"?hLbl(+x.k):x.k,profit_inr:R2(x.profit),orders:Math.round(x.n),profit_per_order_inr:R2(x.per)}))}});
if(window.pexAddTool)pexAddTool({name:"get_counterparty_risk",description:"Risk level (0-3) and reasons for a counterparty from the user's own history.",parameters:{type:"OBJECT",properties:{name:{type:"STRING"},amount_inr:{type:"NUMBER"}},required:["name"]}},({name,amount_inr})=>{const k=pxRisk(name,+amount_inr||0);return{risk_level:k.lvl,reasons:k.reasons}});

// ================= 2. incoming payment → open order (opt-in, Android). Always asks before changing anything.
const NAT=()=>{try{return window.P2PNative&&typeof P2PNative.payTake==="function"?P2PNative:null}catch(e){return null}};
const lget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||d)}catch(e){return JSON.parse(d)}},lset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const K_LOG="p2p_pxlog",K_SEEN="p2p_pxpay_seen",K_PART="p2p_pxpart",K_ALIAS="p2p_pxalias",K_DIS="p2p_pxdis",K_PAID="p2p_pxpaid";
const toks=n=>String(n||"").toLowerCase().split(/[^a-z0-9]+/).filter(x=>x.length>=3);
// same words as the Android side, so formats can be checked here
function pexParseAlert(t){t=String(t||"");const IN=/\b(credited|received|deposited|has sent you|paid you|sent you)\b/i,OUT=/\b(debited|withdrawn|spent|paid to|sent to|purchase)\b/i,AMT=/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
  if(!IN.test(t)||OUT.test(t))return null;const m=t.match(AMT);if(!m)return null;const a=+m[1].replace(/,/g,"");return a>0?{a,s:t}:null}
function senderOf(s){s=String(s||"");const nm=x=>{x=String(x).replace(/\s+/g," ").trim().replace(/\s+(ref|refno|upi)$/i,"");return x.length>=3?x:""};
  let m=s.match(/(?:^|[\s.:-])([A-Za-z][A-Za-z .'-]{2,34}?)\s+(?:has sent you|paid you|sent you)/i);if(m)return nm(m[1].replace(/^.*(?:received|credited)\s+/i,""));
  m=s.match(/UPI\/[A-Z0-9]+\/\d+\/([A-Za-z][A-Za-z .]{2,34})/);if(m)return nm(m[1]);
  m=s.match(/\bfrom\s+(?:VPA\s+)?([A-Za-z][A-Za-z .'-]{2,34}?)(?=\s*(?:\(|\bon\b|\bref|\bvia\b|\bupi\b|[.,]|-|\d|$))/i);if(m)return nm(m[1]);
  m=s.match(/\btrf\s+from\s+([A-Za-z][A-Za-z .'-]{2,34}?)(?=\s*(?:\bref|\d|$))/i);return m?nm(m[1]):""}
const BRANDS=[[/state bank|\bsbi\b/i,"sbi"],[/hdfc/i,"hdfc"],[/icici/i,"icici"],[/axis/i,"axis"],[/kotak/i,"kotak"],[/punjab national|\bpnb\b/i,"pnb"],[/bank of baroda|\bbob\b/i,"baroda"],[/canara/i,"canara"],[/idfc/i,"idfc"],[/yes bank/i,"yes"],[/indusind/i,"indusind"],[/union bank/i,"union"],[/paytm payments/i,"paytm"]];
function bankOf(s){s=String(s||"");const cand=banks.filter(b=>b.type!=="Cash");let d=s.match(/(?:\b(?:a\/c|acct?|account)\b[^0-9]{0,12})?(?:x{1,}|\*{1,})\s*(\d{3,4})\b/i);d=d?d[1]:"";
  if(d){const h=cand.filter(b=>String(b.accNo||"").replace(/\D/g,"").endsWith(d));if(h.length===1)return h[0]}
  for(const [re,br] of BRANDS){if(re.test(s)){const h=cand.filter(b=>b.name.toLowerCase().includes(br));if(h.length===1)return h[0]}}return null}
const paidSoFar=o=>(lget(K_PART,"{}")[o.id]||[]).reduce((t,x)=>t+x,0);
const remaining=o=>orderTotal(o)-paidSoFar(o);
const aliasHit=(snd,o)=>{if(!snd)return false;const al=lget(K_ALIAS,"{}")[snd.toLowerCase()];return!!al&&o.cp&&cpKey(o.cp)===al};
const nameHit=(o,snip,snd)=>toks(o.cp).some(x=>String(snip||"").toLowerCase().includes(x))||aliasHit(snd,o);
const kOf=e=>Math.round(e.t/1000)+"|"+e.a;
function parseBal(s){const m=String(s||"").match(/(?:avl\.?\s*bal(?:ance)?|available\s*(?:bal(?:ance)?)?|bal(?:ance)?)\s*[:\-]?\s*(?:rs\.?|inr|\u20b9)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i);return m?+m[1].replace(/,/g,""):null}
function logSet(k,patch){const L=lget(K_LOG,"[]"),x=L.find(y=>y.k===k);if(x){Object.assign(x,patch);lset(K_LOG,L)}}
window.pexAlertLog=()=>lget(K_LOG,"[]");window.pexParseBal=parseBal;
function pxMatchPay(e){const amt=+e.a;if(!(amt>0))return{c:[],amt,p:[]};const snd=senderOf(e.s),tol=x=>Math.max(1,x*.001);
  const open=orders.filter(o=>o.side==="SELL"&&(o.status==="Pending"||o.status==="Appeal")&&(!e.t||o.time<=e.t+6e4));
  const ex=open.filter(o=>Math.abs(remaining(o)-amt)<=tol(amt)||Math.abs(orderTotal(o)-amt)<=tol(amt));
  const sc=ex.map(o=>({o,hit:nameHit(o,e.s,snd),age:Math.abs((e.t||Date.now())-o.time)})).sort((a,b)=>(b.hit-a.hit)||(a.age-b.age));
  const part=sc.length?[]:open.filter(o=>remaining(o)>amt+tol(amt)&&nameHit(o,e.s,snd)).map(o=>({o,hit:true,age:0}));
  const c=sc.map(x=>({...x,third:!!snd&&!x.hit&&!/@/.test(snd)}));
  return{c,p:part,amt,snd,bank:bankOf(e.s),sure:c.length===1||(c.length>1&&c[0].hit&&!c[1].hit)}}
window.pexMatchPay=pxMatchPay;window.pexParseAlert=pexParseAlert;window.pexSenderOf=senderOf;window.pexBankOf=bankOf;
async function finishOrder(o,m,e){const un={oid:o.id,prev:o.status,prevDoneAt:o.doneAt||null,prevSplits:JSON.parse(JSON.stringify(o.splits||[])),logK:kOf(e),part:lget(K_PART,"{}")[o.id]||null,paid:lget(K_PAID,"{}")[o.id]||null,at:Date.now(),cp:o.cp||""};
  await changeStatus(o.id,"Completed",{ai:true});logSet(kOf(e),{oid:o.id});
  const pt=lget(K_PART,"{}");delete pt[o.id];lset(K_PART,pt);const pd=lget(K_PAID,"{}");delete pd[o.id];lset(K_PAID,pd);
  if(m.bank&&!(o.splits||[]).length){try{await ACT.assign_banks.run({order_id:o.id,banks:[{bank:m.bank.name,amount:orderTotal(o),method:"UPI"}]})}catch(err){}}
  if(m.bank&&!(un.prevSplits||[]).length)un.bankSet=true;
  if(m.snd&&!nameHit(o,e.s,m.snd)){const al=lget(K_ALIAS,"{}");al[m.snd.toLowerCase()]=cpKey(o.cp||"");lset(K_ALIAS,al);un.alias=m.snd.toLowerCase()}
  try{window.pexUndoPush&&pexUndoPush(un)}catch(err){}}
function payCard(m,e){let el=document.getElementById("pxPay");if(el)el.remove();el=document.createElement("div");el.id="pxPay";el.className="pxpay";
  const sh=o=>`${o.side} ${fmt(o.qty)} ${o.coin}${o.cp?" · "+esc(o.cp):""}`;const bk=m.bank?` → ${esc(m.bank.name)}`:"";
  const head=`<b>₹${fmt(m.amt)} ${T("received","aaya")}${m.snd?" · "+esc(m.snd):""}</b>`;
  if(m.c.length){const L=m.sure?[m.c[0]]:m.c.slice(0,3),any3=L.some(x=>x.third);
    el.innerHTML=head+`<span>${m.sure?T("Looks like this order is paid:","Lagta hai ye order paid hai:"):T("Which order is this for?","Ye kis order ka hai?")}${bk?" "+T("Bank","Bank")+bk:""}</span>`+(any3?`<span class="w">⚠ ${T("The sender name does not match the buyer. Check it is not a third-party payment.","Bhejne wale ka naam buyer se alag hai. Dekh lo third-party payment to nahi.")}</span>`:"")+`<div>${L.map(x=>`<button type="button" class="${x.third?"warn":"ok"}" data-o="${esc(x.o.id)}">${x.third?T("Complete anyway","Phir bhi complete"):T("Complete","Complete")}: ${sh(x.o)}</button>`).join("")}<button type="button" data-x>${T("Not now","Abhi nahi")}</button></div>`}
  else if(m.p.length){const o=m.p[0].o,rem=remaining(o);el.innerHTML=head+`<span>${T(`Part of ${esc(o.cp||"an")} order (${rupee(orderTotal(o))}). After this ${rupee(rem-m.amt)} is left.`,`${esc(o.cp||"Ek")} ke order (${rupee(orderTotal(o))}) ka hissa. Isse baad ${rupee(rem-m.amt)} baaki.`)}</span><div><button type="button" class="ok" data-part="${esc(o.id)}">${T("Add to this order","Is order me jodo")}</button><button type="button" data-x>${T("Not now","Abhi nahi")}</button></div>`}
  else el.innerHTML=head+`<span>${T("No open sell order with this amount.","Is rakam ka koi khula sell order nahi mila.")}</span><div><button type="button" data-x>${T("OK","Theek hai")}</button></div>`;
  el.onclick=async ev=>{const b=ev.target.closest("button");if(!b)return;
    if(b.dataset.o){b.disabled=true;const o=orders.find(x=>x.id===b.dataset.o);try{await finishOrder(o,m,e);toast(T("Order completed ✓","Order complete ho gaya ✓"))}catch(err){toast(T("Couldn't update the order","Order update nahi hua"))}}
    else if(b.dataset.part){const pt=lget(K_PART,"{}");(pt[b.dataset.part]=pt[b.dataset.part]||[]).push(m.amt);lset(K_PART,pt);logSet(kOf(e),{oid:b.dataset.part,part:1});const o=orders.find(x=>x.id===b.dataset.part),rem=o?remaining(o):0;toast(rem>1?T(`Added. ${rupee(rem)} still to come.`,`Joda. ${rupee(rem)} abhi baaki.`):T("Full amount received ✓","Poora paisa aa gaya ✓"));if(o&&rem<=Math.max(1,orderTotal(o)*.001))setTimeout(()=>payCard({...m,c:[{o,hit:true,third:false}],p:[],sure:true,amt:orderTotal(o)},e),300)}
    else if(b.hasAttribute("data-x")&&(m.c.length||m.p.length)){logSet(kOf(e),{d:1});const d=lget(K_DIS,"{}"),k=(m.snd||"").toLowerCase();if(k){d[k]=(d[k]||0)+1;lset(K_DIS,d)}}
    el.remove()};
  document.body.appendChild(el);setTimeout(()=>{if(el.isConnected)el.remove()},6e4)}
function pxPayPoll(){const n=NAT();if(!n)return;let a=[];try{if(n.payWatchGet()!=="1")return;a=JSON.parse(n.payTake()||"[]")}catch(e){return}
  if(!a.length)return;const seen=lget(K_SEEN,"[]");let last=null;
  a.forEach(e=>{const k=kOf(e);if(seen.includes(k))return;seen.push(k);const m=pxMatchPay(e);{const L=lget(K_LOG,"[]");L.push({k,t:e.t,a:e.a,snd:m.snd||"",bk:m.bank?m.bank.id:"",bal:parseBal(e.s),oid:"",d:0});lset(K_LOG,L.slice(-200))}
    const paid=lget(K_PAID,"{}");m.c.slice(0,1).forEach(x=>{if(m.sure||m.c.length===1)paid[x.o.id]=e.t});lset(K_PAID,paid);
    const dis=lget(K_DIS,"{}")[(m.snd||"").toLowerCase()]||0;if(dis>=2&&!m.sure)return;last={e,m}});
  lset(K_SEEN,seen.slice(-80));if(last)payCard(last.m,last.e)}
// an alert that found no order: when the order is added later (e.g. from a screenshot in Smart intake), offer the match then
function pxRelink(){try{if(document.getElementById("pxPay"))return;const now=Date.now(),L=lget(K_LOG,"[]");
  for(const x of L){if(x.oid||x.d||x.re||!x.t||now-x.t>24*36e5)continue;const e={a:x.a,t:x.t,s:x.snd||""},m=pxMatchPay({a:x.a,s:x.snd||""});if(!m.c.length)continue;
    logSet(x.k,{re:1});m.late=true;payCard(m,e);return}}catch(err){}}
window.pexRelink=pxRelink;
window.pexPayPoll=pxPayPoll;
window.pexPayDiag=()=>{const n=NAT();if(!n||typeof n.payDiag!=="function")return"";try{const d=String(n.payDiag()||"").split("|");if(d.length<3)return T("No bank or UPI alert seen yet.","Abhi tak koi bank ya UPI alert nahi dikha.");const m=Math.round((Date.now()-(+d[0]))/6e4);return T("Last alert seen","Aakhri alert dikha")+": "+(m<1?T("just now","abhi"):m+" min "+T("ago","pehle"))+" · "+d[1].split(".").slice(-2).join(".")+" · "+d[2]}catch(e){return""}};
window.pexPayWatchOn=()=>{const n=NAT();return!!n&&(()=>{try{return n.payWatchGet()==="1"}catch(e){return false}})()};
window.pexPayWatchSet=on=>{const n=NAT();if(n)try{n.payWatchSet(on?"1":"0")}catch(e){}};
// paid but not completed: remind after 10 minutes (the coin still has to be released on the exchange)
function paidWaiting(){const pd=lget(K_PAID,"{}"),L=[];Object.entries(pd).forEach(([id,t])=>{const o=orders.find(x=>x.id===id);if(!o||(o.status!=="Pending"&&o.status!=="Appeal")){delete pd[id];return}if(Date.now()-t>=10*6e4)L.push({o,mins:Math.round((Date.now()-t)/6e4)})});lset(K_PAID,pd);return L}
window.pexPaidWaiting=paidWaiting;
const NAG="p2p_pxnag";
function nagTick(){try{const nag=lget(NAG,"{}");paidWaiting().forEach(({o,mins})=>{if(nag[o.id])return;nag[o.id]=1;toast(T(`${o.cp||"Buyer"}'s payment came ${mins} min ago. Release the coin and complete the order.`,`${o.cp||"Buyer"} ka paisa ${mins} min pehle aaya. Coin release karo aur order complete karo.`))});lset(NAG,nag)}catch(e){}}
setInterval(()=>{if(!document.hidden){pxPayPoll();pxRelink();nagTick()}},15e3);document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(()=>{pxPayPoll();nagTick()},400)});

// ================= 1. agent: "Raju ko 5000 pay kar do" → smart bank → confirm card → UPI app link
function pickBank(amt,prefId){const {bal,mv}=balances(),use=limitUse();
  const C=banks.filter(b=>b.type!=="Cash"&&b.status!=="frozen"&&(bal[b.id]||0)>=amt).map(b=>{let I={lp:0,level:""};try{I=bankInsight(b,mv,bal[b.id]||0,use)}catch(e){}return{b,bal:bal[b.id]||0,lp:I.lp||0,lvl:I.level}});
  if(!C.length)return null;let pick=C.find(x=>x.b.id===prefId&&x.lp<80&&x.lvl!=="High");if(!pick)pick=C.sort((a,b)=>a.lp-b.lp)[0];return pick}
function upiLink(acc,P,amt){return"upi://pay?pa="+encodeURIComponent(acc.upi)+"&pn="+encodeURIComponent(acc.holder||P.name)+"&am="+(+amt).toFixed(2)+"&cu=INR&tn="+encodeURIComponent("Payment")}
function agentRules(q0,out){const q=" "+String(q0).toLowerCase().replace(/\s+/g," ").trim()+" ";
  const done=t=>{try{return brDone(q0,out,t)}catch(e){out.textContent=t;return true}};
  // risk question
  if(/\b(risky|risk|bharosa|safe|fraud|scam|bharose)\b/.test(q)&&/\b(hai|karu|kar sakta|sakte|kya|check)\b/.test(q)){const P=LA.trader(q);if(P){const am=LA.nums(q).map(x=>x.v).filter(v=>v>=100)[0]||0,k=pxRisk(P.name,am);
      return done(`${P.name}: ${k.lvl>=3?T("🔴 high risk","🔴 bahut risky"):k.lvl===2?T("🟠 be careful","🟠 dhyan rakho"):k.lvl===1?T("🟡 slightly new / unknown","🟡 thoda naya / anjaan"):T("🟢 looks fine","🟢 theek lag raha hai")}`+(k.reasons.length?"\n"+k.reasons.map(x=>"• "+x).join("\n"):"\n"+T("No warning signs in your history.","Tumhare history me koi warning nahi.")))}}
  // patterns
  const pw=/\b(profit|kamai|kamaya|munafa)\b/.test(q)&&/\b(kis|kaun sa|konsa|kaun|which)\b/.test(q);
  if(pw&&/\b(ghante|time|samay|baje|hour)\b/.test(q)){const t=patText("hour",90);if(t)return done(t)}
  if(pw&&/\bbank\b/.test(q)){const t=patText("bank",90);if(t)return done(t)}
  if(pw&&/\b(party|banda|bande|customer|log)\b/.test(q)&&!/\b(din|date)\b/.test(q)){const t=patText("party",90);if(t)return done(t)}
  // agent: pay a party
  const P=LA.party(q);
  if(P&&/\b(pay kar|pay karo|payment kar|bhej do|bhejo|bhej de|transfer kar|de do|dedo|paisa do|bhejna)\b/.test(q)){const N=LA.nums(q);if(!N.length)return false;const amt=Math.max(...N.map(n=>n.v));if(!(amt>0))return false;
    const due=partyOwed(P.id)-partyPaid(P.id),hh=(()=>{try{return brPartyHabit(P.id)}catch(e){return{}}})(),pk=pickBank(amt,hh.bank);
    const acc=(P.accounts||[]).find(a=>a.upi&&(+a.target||true));const L=[];
    if(!pk){const mx=Math.max(0,...allBanks.filter(b=>b.type!=="Cash"&&b.status!=="frozen").map(b=>balances().bal[b.id]||0));return done(T(`No bank has ${rupee(amt)} free right now. The highest balance is ${rupee(mx)}. Transfer money between banks first, or pay a smaller amount.`,`Abhi kisi bank me ${rupee(amt)} nahi hai. Sabse zyada balance ${rupee(mx)} hai. Pehle banks ke beech paisa transfer karo, ya kam rakam do.`))}
    L.push(T(`${P.name}: ${rupee(amt)} from ${pk.b.name} (balance ${rupee(pk.bal)}, limit ${Math.round(pk.lp)}% used).`,`${P.name} ko ${rupee(amt)} ${pk.b.name} se (balance ${rupee(pk.bal)}, limit ${Math.round(pk.lp)}% use).`));
    if(hh.bank&&hh.bank!==pk.b.id)L.push(T("Your usual bank for this party is near its limit or short, so I picked another.","Is party ka tumhara usual bank limit ke paas ya kam hai, isliye doosra chuna."));
    if(due>0.5&&amt>due+1)L.push(T(`Note: you owe only ${rupee(due)}, this is ${rupee(amt-due)} more.`,`Dhyan: baki sirf ${rupee(due)} hai, ye ${rupee(amt-due)} zyada hai.`));
    if(due>0.5&&amt<=due+1)L.push(T(`Due after this: ${rupee(Math.max(0,due-amt))}.`,`Isse baad baki: ${rupee(Math.max(0,due-amt))}.`));
    L.push(acc?T("Pay in your UPI app first, then tap Confirm on the card so it is recorded.","Pehle UPI app me pay karo, fir record ke liye card pe Confirm dabao."):T("Pay it, then tap Confirm on the card so it is recorded.","Pay karo, fir record ke liye card pe Confirm dabao."));
    const r=done(L.join("\n"));
    try{actionCard([{type:"pay_party",party:P.name,amount:amt,to_account:acc?(acc.holder||acc.bankName||acc.upi):"",paid_by:"me",banks:[{bank:pk.b.name,amount:amt,method:acc&&acc.upi?"UPI":"IMPS"}],note:""}])}catch(e){console.error(e)}
    if(acc){const b=document.createElement("button");b.type="button";b.className="pxupi";b.textContent=T("Open UPI app","UPI app kholo")+" · "+rupee(amt);
      b.onclick=()=>{const u=upiLink(acc,P,amt);try{if(window.P2PNative&&P2PNative.openUrl)P2PNative.openUrl(u);else window.location.href=u}catch(e){toast(T("No UPI app found","UPI app nahi mila"))}};out.appendChild(b)}
    return r}
  return false}

const prev=typeof laAnswer==="function"?laAnswer:null;
if(prev)laAnswer=function(q,out){try{if(agentRules(q,out))return true}catch(e){console.error(e)}return prev(q,out)};

// risky open orders feed the attention list
const bi1=typeof brInsights==="function"?brInsights:null;

if(bi1)brInsights=function(){const L=bi1();try{const nz=brSnz();orders.filter(o=>o.status==="Pending"||o.status==="Appeal").forEach(o=>{if(!o.cp)return;const k=pxRisk(o.cp,orderTotal(o),o.id);const q=`${o.cp} pe bharosa kar sakta hu kya`;if(k.lvl>=2&&!nz[q]&&!L.some(y=>y.q===q))L.unshift({t:T(`Open order from ${o.cp} looks risky: ${k.reasons[0]||""}`,`${o.cp} ka khula order risky lag raha hai: ${k.reasons[0]||""}`),q,k:"r"})})}catch(e){}try{const nz=brSnz();paidWaiting().forEach(({o,mins})=>{const q="pending orders";if(!nz[q])L.unshift({t:T(`${o.cp||"Buyer"} paid ${mins} min ago, order still open. Release the coin.`,`${o.cp||"Buyer"} ka paisa ${mins} min pehle aaya, order khula hai. Coin release karo.`),q,k:"r"})})}catch(e){}return L.slice(0,6)};
})();
