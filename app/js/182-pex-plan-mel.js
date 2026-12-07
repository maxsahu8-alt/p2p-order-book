// Pex v7: live bank/limit plan (so a bank is not frozen by surprise) and the daily "mel" (money in vs orders vs balances).
// Pex only shows and suggests; nothing is changed from here.
(function(){
const T=(a,b)=>LA.t(a,b);
const fmt=n=>(+n).toLocaleString("en-IN",{maximumFractionDigits:2});
const rupee=n=>(n<0?"−":"")+"₹"+fmt(Math.abs(n));
const hm=t=>new Date(t).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
const RK={Low:0,Medium:1,High:2};

// ================= 2. bank / limit plan
function pxPlan(){const {bal,mv}=balances(),use=limitUse(),now=Date.now();
  return banks.filter(b=>b.type!=="Cash").map(b=>{let I={lp:0,lm:"",level:"Low",capLeft:Infinity,ppl:0};try{I=bankInsight(b,mv,bal[b.id]||0,use)}catch(e){}
    const L=b.limits||{},u=use[b.id]||{},log=(u.upiLog||[]).slice().sort((p,q)=>p.t-q.t);
    const upiLeft=+L.UPI?Math.max(0,L.UPI-(u.UPI||0)):null,allLeft=+L.ALL?Math.max(0,L.ALL-(u.ALL||0)):null;
    const left=Math.min(upiLeft==null?Infinity:upiLeft,allLeft==null?Infinity:allLeft);
    const u6=log.filter(x=>now-x.t<6*36e5).reduce((t,x)=>t+x.a,0),rate=u6/6,hrs=rate>0&&isFinite(left)?left/rate:null;
    return{b,id:b.id,name:b.name,frozen:b.status==="frozen",bal:bal[b.id]||0,left,lp:I.lp||0,lm:I.lm,risk:I.level,capLeft:I.capLeft,ppl:I.ppl||0,
      eta:hrs!=null&&hrs<12?now+hrs*36e5:null,free:log.length?{t:log[0].t+864e5,a:log[0].a}:null}})}
function planFor(P,side,amt){const ok=P.filter(x=>!x.frozen);
  if(side==="buy"){const C=ok.filter(x=>x.bal>=amt&&x.left>=amt).sort((a,b)=>(RK[a.risk]-RK[b.risk])||(b.left-a.left));return C[0]||null}
  const C=ok.filter(x=>x.capLeft>=amt).sort((a,b)=>(RK[a.risk]-RK[b.risk])||(a.ppl-b.ppl)||(b.capLeft-a.capLeft));return C[0]||null}
window.pexPlan=pxPlan;window.pexPlanFor=planFor;
function planLine(x){const parts=[];if(isFinite(x.left))parts.push(T(`pay-out room ${rupee(x.left)}`,`bhejne ki jagah ${rupee(x.left)}`));parts.push(T(`freeze risk ${x.risk}`,`freeze risk ${x.risk}`));if(x.eta)parts.push(T(`at this pace the limit ends ~${hm(x.eta)}`,`is raftaar se ~${hm(x.eta)} tak limit poora`));else if(x.free&&isFinite(x.left)&&x.left<5000)parts.push(T(`${rupee(x.free.a)} frees at ${hm(x.free.t)}`,`${rupee(x.free.a)} ${hm(x.free.t)} pe free hoga`));
  return`• ${x.name}${x.frozen?" ❄ frozen":""}: ${parts.join(" · ")}`}
function planText(side,amt){const P=pxPlan();if(!P.length)return T("No banks added yet.","Abhi koi bank nahi jodha.");
  const L=[T("Bank plan for today:","Aaj ka bank plan:"),...P.map(planLine)];
  if(side){const w=planFor(P,side,amt||0);L.push("");L.push(w?(side==="buy"?T(`For a BUY${amt?" of "+rupee(amt):""}, pay from ${w.name}.`,`BUY${amt?" ("+rupee(amt)+")":""} ke liye ${w.name} se pay karo.`):T(`For a SELL${amt?" of "+rupee(amt):""}, take it in ${w.name}.`,`SELL${amt?" ("+rupee(amt)+")":""} ke liye ${w.name} me lo.`)):T("No bank fits right now. Wait for a limit to free up or move money first.","Abhi koi bank fit nahi baithta. Limit free hone ka wait karo ya pehle paisa shift karo."))}
  else{const b=planFor(P,"buy",0),s=planFor(P,"sell",0);if(b||s)L.push("");if(b)L.push(T(`Best for paying out (BUY): ${b.name}`,`Paise bhejne (BUY) ke liye best: ${b.name}`));if(s)L.push(T(`Best for receiving (SELL): ${s.name}`,`Paise lene (SELL) ke liye best: ${s.name}`))}
  return L.join("\n")}
if(window.pexAddTool)pexAddTool({name:"get_bank_plan",description:"Per bank: pay-out limit room, freeze risk, when the limit runs out at the current pace, receive cap. Use it to choose a bank for a new order.",parameters:{type:"OBJECT",properties:{}}},()=>({banks:pxPlan().map(x=>({name:x.name,frozen:x.frozen,balance_inr:Math.round(x.bal),payout_room_inr:isFinite(x.left)?Math.round(x.left):null,limit_used_percent:Math.round(x.lp),freeze_risk:x.risk,limit_runs_out_at:x.eta?hm(x.eta):null,receive_room_inr:isFinite(x.capLeft)?Math.round(x.capLeft):null}))}));

// ================= 4. the daily mel (reconcile)
const dayOf=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
function pxMel(day){const a=dayOf(day||Date.now()),b=a+864e5,LOG=(window.pexAlertLog?pexAlertLog():[]),first=LOG.length?Math.min(...LOG.map(x=>x.t)):0;
  const dayLog=LOG.filter(x=>x.t>=a&&x.t<b),recv=dayLog.reduce((t,x)=>t+x.a,0);
  const sells=orders.filter(o=>o.side==="SELL"&&o.status==="Completed"&&o.time>=a&&o.time<b),sellVal=sells.reduce((t,o)=>t+orderTotal(o),0);
  const issues=[];
  dayLog.filter(x=>!x.oid&&!x.d).forEach(x=>issues.push(T(`${rupee(x.a)} came${x.snd?" from "+x.snd:""} at ${hm(x.t)} but is not matched to any order.`,`${rupee(x.a)} ${hm(x.t)} pe aaya${x.snd?" ("+x.snd+")":""} par kisi order se match nahi hua.`)));
  if(first)sells.filter(o=>o.time>=first&&(o.pay||"UPI")!=="Cash"&&modeOf(o)==="P2P"&&!LOG.some(x=>x.oid===o.id)).forEach(o=>issues.push(T(`${o.cp||"Order"} ${fmt(o.qty)} ${o.coin} (${rupee(orderTotal(o))}) is Complete but no payment alert was seen. Check the bank.`,`${o.cp||"Order"} ${fmt(o.qty)} ${o.coin} (${rupee(orderTotal(o))}) Complete hai par payment alert nahi dikha. Bank check karo.`)));
  orders.filter(o=>o.side==="SELL"&&(o.status==="Pending"||o.status==="Appeal")&&o.time>=a&&o.time<b&&LOG.some(x=>x.oid===o.id&&x.part)).forEach(o=>{const got=LOG.filter(x=>x.oid===o.id).reduce((t,x)=>t+x.a,0);issues.push(T(`${o.cp||"Order"}: ${rupee(got)} of ${rupee(orderTotal(o))} received so far.`,`${o.cp||"Order"}: ${rupee(orderTotal(o))} me se ${rupee(got)} aaya.`))});
  // balance check: the balance in the latest alert of each bank against what the app says at that moment
  const {bal,mv}=balances(),chk=[];banks.filter(b=>b.type!=="Cash").forEach(bk=>{const al=LOG.filter(x=>x.bk===bk.id&&x.bal!=null).sort((p,q)=>q.t-p.t)[0];if(!al||al.t<a||al.t>=b)return;
    const appAt=(bal[bk.id]||0)-mv.filter(x=>x.bank===bk.id&&x.time>al.t).reduce((t,x)=>t+x.amt,0),diff=al.bal-appAt;chk.push({name:bk.name,bank:al.bal,app:appAt,diff});
    if(Math.abs(diff)>1)issues.push(T(`${bk.name}: bank said ${rupee(al.bal)} at ${hm(al.t)}, the app has ${rupee(appAt)} (${diff>0?"app is short by":"app is more by"} ${rupee(Math.abs(diff))}). An entry may be missing or doubled.`,`${bk.name}: bank ne ${hm(al.t)} pe ${rupee(al.bal)} bataya, app me ${rupee(appAt)} hai (${diff>0?"app me kam":"app me zyada"} ${rupee(Math.abs(diff))}). Koi entry chhooti ya do baar hui hogi.`))});
  const un=orders.filter(o=>o.status==="Completed"&&o.time>=a&&o.time<b&&!noBank(o)&&Math.abs(orderTotal(o)-allocated(o))>0.5).length;if(un)issues.push(T(`${un} completed order${un>1?"s have":" has"} no bank assigned.`,`${un} complete order me bank assign nahi hua.`));
  return{a,recv,n:dayLog.length,sells:sells.length,sellVal,issues,chk,watch:LOG.length>0}}
function melText(day){const M=pxMel(day),d=new Date(M.a).toLocaleDateString("en-IN",{day:"numeric",month:"short"});
  const L=[T(`Mel for ${d}:`,`${d} ka mel:`)];
  L.push(`• ${T("Alerts seen","Alert dikhe")}: ${M.n} · ${rupee(M.recv)}`+(M.watch?"":" ("+T("Payment watch has not seen anything yet","Payment watch ne abhi kuch nahi dekha")+")"));
  L.push(`• ${T("Sell orders completed","Sell order complete")}: ${M.sells} · ${rupee(M.sellVal)}`);
  M.chk.forEach(c=>{if(Math.abs(c.diff)<=1)L.push(`• ${c.name}: ${T("balance matches the bank","balance bank se mel khata hai")} ✓ (${rupee(c.bank)})`)});
  if(M.issues.length){L.push("",T(`${M.issues.length} thing${M.issues.length>1?"s":""} to check:`,`${M.issues.length} cheez check karne layak:`));M.issues.slice(0,8).forEach(x=>L.push("⚠ "+x))}
  else L.push("",T("Everything matches ✓","Sab mel khata hai ✓"));return L.join("\n")}
window.pexMel=pxMel;window.pexMelText=melText;
if(window.pexAddTool)pexAddTool({name:"get_daily_mel",description:"Daily reconcile: payment alerts seen vs completed sell orders vs bank balances, with a list of mismatches. days_ago 0 = today.",parameters:{type:"OBJECT",properties:{days_ago:{type:"INTEGER"}}}},({days_ago})=>{const M=pxMel(Date.now()-(+days_ago||0)*864e5);return{alerts:M.n,received_inr:Math.round(M.recv),sell_orders_completed:M.sells,sell_value_inr:Math.round(M.sellVal),mismatches:M.issues,balance_checks:M.chk.map(c=>({bank:c.name,bank_says_inr:c.bank,app_says_inr:Math.round(c.app)}))}});

// ================= Pex questions
function rules(q0,out){const q=" "+String(q0).toLowerCase().replace(/\s+/g," ").trim()+" ";
  const done=t=>{try{return brDone(q0,out,t)}catch(e){out.textContent=t;return true}};
  if(/\b(mel|reconcile|reconciliation|hisaab mila|hisab mila|paisa mila)\b/.test(q)&&!/\b(entry|ready|taiyaar)\b/.test(q)){const y=/\bkal\b|yesterday/.test(q);return done(melText(Date.now()-(y?864e5:0)))}
  const N=LA.nums(q).map(x=>x.v).filter(v=>v>=1000),amt=N.length?Math.max(...N):0;
  const plan=/\bplan\b/.test(q)&&/\b(bank|limit)\b/.test(q),
    sb=/\b(sell|buy)\b/.test(q)&&/\b(ke liye|order)\b/.test(q)&&/\bbank\b/.test(q)&&!/\b(becha|kharida|diya|liya)\b/.test(q),
    ks=/\bkis bank (se|me|mein)\b/.test(q)&&amt>0&&!/\b(becha|kharida|diya|liya|hua|aaya)\b/.test(q);
  if(plan||sb||ks){const side=/\bbuy\b|\bkharid|bhej|pay\b|\bse\b/.test(q)&&!/\bsell\b/.test(q)?"buy":/\bsell\b|\bbech|\bme\b|\bmein\b/.test(q)?"sell":null;return done(planText(plan&&!amt?null:side,amt))}
  return false}
const prev=typeof laAnswer==="function"?laAnswer:null;
if(prev)laAnswer=function(q,out){try{if(rules(q,out))return true}catch(e){console.error(e)}return prev(q,out)};

// ================= proactive
const bi2=typeof brInsights==="function"?brInsights:null;
if(bi2)brInsights=function(){const L=bi2();try{const nz=brSnz(),add=x=>{if(!nz[x.q]&&!L.some(y=>y.q===x.q))L.unshift(x)},now=Date.now();
  pxPlan().forEach(x=>{if(x.frozen)return;if(x.eta&&x.eta-now<6*36e5)add({t:T(`${x.name}: at this pace the pay-out limit ends around ${hm(x.eta)}.`,`${x.name}: is raftaar se ~${hm(x.eta)} tak bhejne ka limit poora ho jayega.`),q:"bank plan",k:"a"})});
  if(new Date().getHours()>=21){const M=pxMel(now);if(M.issues.length)add({t:T(`Today's mel has ${M.issues.length} thing${M.issues.length>1?"s":""} to check.`,`Aaj ke mel me ${M.issues.length} cheez check karni hai.`),q:"aaj ka mel",k:"a"})}}catch(e){}return L.slice(0,6)};
})();
