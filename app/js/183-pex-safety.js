// Pex v8: safety around Payment watch.
//  1. "buyer says paid" but no money in the bank → warning before you release the coin
//  2. one-tap undo of an order Pex helped complete
//  3. a health check so missed alerts are not a surprise (battery / notification access)
//  5. "what has Payment watch seen" screen with a clear-everything button
(function(){
const T=(a,b)=>LA.t(a,b);
const fmt=n=>(+n).toLocaleString("en-IN",{maximumFractionDigits:2});
const rupee=n=>"₹"+fmt(n);
const hm=t=>new Date(t).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
const lget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||d)}catch(e){return JSON.parse(d)}},lset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const N=()=>{try{return window.P2PNative&&typeof P2PNative.payRel==="function"?P2PNative:null}catch(e){return null}};
const K_REL="p2p_pxrel",K_UNDO="p2p_pxundo",WAIT=8*6e4;

// ================= 1. "buyer paid" but no bank alert
function relPoll(){const n=N();if(!n)return;let a=[];try{if(n.payWatchGet()!=="1")return;a=JSON.parse(n.payRel()||"[]")}catch(e){return}
  const M=lget(K_REL,"{}");let ch=false;a.forEach(t=>{if(!M[t]){M[t]={w:0};ch=true}});
  Object.keys(M).forEach(t=>{if(Date.now()-(+t)>6*36e5){delete M[t];ch=true}});if(ch)lset(K_REL,M)}
function relState(now){now=now||Date.now();const M=lget(K_REL,"{}"),LOG=window.pexAlertLog?pexAlertLog():[];
  return Object.keys(M).map(k=>{const t=+k,age=now-t,got=LOG.some(x=>x.t>=t-12e4&&x.t<=t+40*6e4);
    const open=orders.filter(o=>o.side==="SELL"&&(o.status==="Pending"||o.status==="Appeal")&&o.time<=t+6e4&&t-o.time<3*36e5).map(o=>o.cp||"?");
    return{t,age,st:got?"ok":age<WAIT?"wait":"alarm",open,w:M[k].w}}).sort((a,b)=>b.t-a.t)}
function alarmCard(ev){const old=document.getElementById("pxAlarm");if(old)old.remove();const el=document.createElement("div");el.id="pxAlarm";el.className="pxpay pxbad";
  el.innerHTML=`<b>⚠ ${T("Money has not arrived","Paisa abhi nahi aaya")}</b><span>${T(`KuCoin said a buyer marked paid at ${hm(ev.t)}, but no payment alert came in ${Math.round(ev.age/6e4)} min. Do NOT release the coin until you see the money in your bank.`,`KuCoin ne ${hm(ev.t)} pe bataya buyer ne paid kiya, par ${Math.round(ev.age/6e4)} min me koi payment alert nahi aaya. Bank me paisa dekhe bina coin release MAT karo.`)}${ev.open.length?" "+T("Open sell orders: ","Khule sell order: ")+ev.open.slice(0,3).map(esc).join(", ")+".":""}</span><div><button type="button" data-x>${T("OK, checking","Theek hai, dekh raha hu")}</button></div>`;
  el.onclick=e=>{if(e.target.closest("button"))el.remove()};document.body.appendChild(el);try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
function relTick(){try{relPoll();const M=lget(K_REL,"{}");let fire=null;relState().forEach(ev=>{if(ev.st==="alarm"&&!M[ev.t].w){M[ev.t].w=Date.now();fire=ev}});if(fire){lset(K_REL,M);alarmCard(fire);toast(T("Buyer says paid, money not in the bank yet. Don't release.","Buyer ne paid kaha, bank me paisa nahi. Release mat karo."))}}catch(e){}}
window.pexRelState=relState;window.pexRelTick=relTick;
setInterval(()=>{if(!document.hidden)relTick()},15e3);document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(relTick,500)});

// ================= 2. undo
function undoList(){return lget(K_UNDO,"[]").filter(x=>Date.now()-x.at<864e5&&!x.done)}
window.pexUndoPush=u=>{const L=lget(K_UNDO,"[]");L.push(u);lset(K_UNDO,L.slice(-10));bar(u)};
function bar(u){const old=document.getElementById("pxUndo");if(old)old.remove();const el=document.createElement("div");el.id="pxUndo";el.className="pxundo";
  el.innerHTML=`<span>${T("Order completed ✓","Order complete ho gaya ✓")}${u.cp?" · "+esc(u.cp):""}</span><button type="button">${T("Undo","Wapas karo")}</button>`;
  el.querySelector("button").onclick=async()=>{el.remove();try{await undoOne(u.oid)}catch(e){toast(T("Couldn't undo","Undo nahi hua"))}};document.body.appendChild(el);setTimeout(()=>{if(el.isConnected)el.remove()},12e3)}
async function undoOne(oid){const L=lget(K_UNDO,"[]"),u=[...L].reverse().find(x=>x.oid===oid&&!x.done);if(!u)throw new Error("nothing to undo");const o=orders.find(x=>x.id===oid);if(!o)throw new Error("order gone");
  const from=o.status;await patchRec(oid,{status:u.prev,doneAt:u.prevDoneAt||null,splits:u.prevSplits||[]});
  try{await auditLog(o,"status",{from,to:u.prev,why:"Undo of a payment match",warn:[],by:"ai"})}catch(e){}
  const LOG=lget("p2p_pxlog","[]"),x=LOG.find(y=>y.k===u.logK);if(x){x.oid="";x.part=0;lset("p2p_pxlog",LOG)}
  const P=lget("p2p_pxpart","{}");if(u.part)P[oid]=u.part;else delete P[oid];lset("p2p_pxpart",P);
  const D=lget("p2p_pxpaid","{}");if(u.paid)D[oid]=u.paid;else delete D[oid];lset("p2p_pxpaid",D);
  if(u.alias){const A=lget("p2p_pxalias","{}");delete A[u.alias];lset("p2p_pxalias",A)}
  u.done=1;lset(K_UNDO,L);toast(T(`${u.cp||"Order"} is ${u.prev} again ✓`,`${u.cp||"Order"} wapas ${u.prev} ho gaya ✓`));return true}
window.pexUndoOne=undoOne;window.pexUndoList=undoList;

// ================= 3. health of the alert listener
function health(){const n=window.P2PNative;if(!n||typeof n.naGet!=="function"||typeof n.payWatchGet!=="function")return null;let s=null;try{s=JSON.parse(n.naGet())}catch(e){return null}
  let on=false;try{on=n.payWatchGet()==="1"}catch(e){}const P=[];
  if(on&&s.access===false)P.push({k:"access",t:T("Notification access is off, so no bank alert can be read.","Notification access band hai, isliye koi bank alert nahi padh sakta.")});
  else if(on&&s.listening===false)P.push({k:"service",t:T("The alert listener is not connected. Turn Notification access off and on again.","Alert listener juda nahi hai. Notification access band karke dobara on karo.")});
  if(on&&s.battery===false)P.push({k:"battery",t:T("Battery is restricted, so the phone may stop the app and miss alerts.","Battery restricted hai, phone app band kar sakta hai aur alert chhoot sakte hain.")});
  if(on&&s.notif===false)P.push({k:"notif",t:T("App notifications are off, so you won't see payment pop-ups when the app is closed.","App ke notification band hain, app band hone par payment pop-up nahi dikhega.")});
  return{on,p:P,s}}
window.pexHealth=health;

// ================= 5. what Payment watch has seen
sheets.paylog=function(){const LOG=(window.pexAlertLog?pexAlertLog():[]).slice().reverse(),H=health(),R=relState();
  const row=x=>{const o=x.oid?orders.find(y=>y.id===x.oid):null;return`<div class="rmi" style="grid-template-columns:1fr auto"><div class="rmt"><b>${rupee(x.a)}${x.snd?" · "+esc(x.snd):""}</b><small>${new Date(x.t).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"})}${x.bk?" · "+esc((allBanks.find(b=>b.id===x.bk)||{}).name||""):""}${o?" · "+T("order","order")+": "+esc(o.cp||o.side):x.d?" · "+T("dismissed","chhoda"):" · "+T("not matched","match nahi")}</small></div></div>`};
  openSheet(`<div class="insw"><div class="insh"><h3>${T("Payment watch","Payment watch")}</h3><span class="note">${H&&H.on?T("on","on"):T("off","off")}</span></div>
    <p class="note" style="margin:0 0 10px">${T("Only the amount, a short text with long numbers hidden, the sender name and the time are kept, on this phone only. Nothing is sent anywhere. Entries older than 30 days are removed.","Sirf rakam, chhota text (lambe number chhupe hue), bhejne wale ka naam aur time, sirf isi phone me rehta hai. Kahin bheja nahi jata. 30 din se purani entries hat jaati hain.")}</p>
    ${H&&H.p.length?`<div class="pcsec">${T("Needs attention","Dhyan do")}</div>${insList(H.p.map(x=>["bad",esc(x.t)]))}`:""}
    <div class="pcsec">${T("Seen so far","Ab tak dekha")} <span>${LOG.length}</span></div>
    <div class="rml">${LOG.length?LOG.slice(0,40).map(row).join(""):`<div class="note" style="padding:10px">${T("Nothing yet.","Abhi kuch nahi.")}</div>`}</div>
    ${R.length?`<div class="pcsec">${T("Buyer \"paid\" alerts (time only)","Buyer \"paid\" alert (sirf time)")} <span>${R.length}</span></div><div class="rml">${R.slice(0,8).map(r=>`<div class="rmi" style="grid-template-columns:1fr auto"><div class="rmt"><b>${hm(r.t)}</b><small>${r.st==="ok"?T("money arrived","paisa aaya"):r.st==="wait"?T("waiting for money","paisa ka intezaar"):T("money did NOT arrive","paisa NAHI aaya")}</small></div></div>`).join("")}</div>`:""}
    <div class="pcact" style="grid-template-columns:1fr 1fr;margin-top:12px"><button type="button" class="mini ghost" id="pl-off">${T("Turn off","Band karo")}</button><button type="button" class="mini ghost" id="pl-clr" style="color:var(--sell)">${T("Delete everything","Sab mita do")}</button></div></div>`,el=>{
    twoTap(el.querySelector("#pl-clr"),()=>{["p2p_pxlog","p2p_pxpay_seen","p2p_pxpart","p2p_pxalias","p2p_pxdis","p2p_pxpaid","p2p_pxnag","p2p_pxrel","p2p_pxundo"].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});try{P2PNative.payClear()}catch(e){}toast(T("Deleted ✓","Mita diya ✓"));sheets.paylog()});
    el.querySelector("#pl-off").onclick=()=>{try{pexPayWatchSet(false)}catch(e){}toast(T("Payment watch off","Payment watch band"));sheets.paylog()}})};
// keep the log short: nothing older than 30 days
setInterval(()=>{try{const L=lget("p2p_pxlog","[]"),k=L.filter(x=>Date.now()-x.t<30*864e5);if(k.length!==L.length)lset("p2p_pxlog",k)}catch(e){}},36e5);

// ================= Pex questions + attention list
function rules(q0,out){const q=" "+String(q0).toLowerCase().replace(/\s+/g," ").trim()+" ";const done=t=>{try{return brDone(q0,out,t)}catch(e){out.textContent=t;return true}};
  if(/\b(undo|wapas karo|wapas kar do|galat complete|complete wapas|pichla complete)\b/.test(q)&&!/\b(entry|taiyaar|ready)\b/.test(q)){const U=undoList().slice(-1)[0];
    if(!U)return done(T("Nothing to undo. Pex has not completed any order in the last 24 hours.","Wapas karne layak kuch nahi. Pichle 24 ghante me Pex ne koi order complete nahi karaya."));
    const r=done(T(`Last one: ${U.cp||"an order"}, completed ${hm(U.at)}. Put it back to ${U.prev}?`,`Aakhri: ${U.cp||"ek order"}, ${hm(U.at)} pe complete hua. Wapas ${U.prev} kar dun?`));
    const b=document.createElement("button");b.type="button";b.className="pxupi";b.textContent=T("Yes, undo","Haan, wapas karo");b.onclick=async()=>{b.disabled=true;try{await undoOne(U.oid)}catch(e){toast(T("Couldn't undo","Undo nahi hua"))}};out.appendChild(b);return r}
  if(/\b(paid|paisa|payment)\b/.test(q)&&/\b(aaya|aya|aaye|check|mila|received|release)\b/.test(q)&&/\b(buyer|kucoin|release|kya|check)\b/.test(q)&&!/\b(kitna|kitne|profit)\b/.test(q)){const R=relState().filter(x=>x.age<3*36e5);
    if(R.length){const r=R[0];return done(r.st==="ok"?T(`Buyer marked paid at ${hm(r.t)} and the money arrived ✓.`,`Buyer ne ${hm(r.t)} pe paid kiya aur paisa aa gaya ✓.`):r.st==="wait"?T(`Buyer marked paid at ${hm(r.t)}. Money has not arrived yet. Wait.`,`Buyer ne ${hm(r.t)} pe paid kiya. Paisa abhi nahi aaya. Ruko.`):T(`Buyer marked paid at ${hm(r.t)} but NO money came. Do not release.`,`Buyer ne ${hm(r.t)} pe paid kiya par paisa NAHI aaya. Release mat karo.`))}}
  if(/\b(payment watch|watch)\b/.test(q)&&/\b(theek|sahi|chal raha|check|health|status|kaam)\b/.test(q)){const H=health();
    if(!H)return done(T("Payment watch needs the newest Android app.","Payment watch ke liye naya Android app chahiye."));
    if(!H.on)return done(T("Payment watch is off. Turn it on in the Pex sheet.","Payment watch band hai. Pex sheet me on karo."));
    const r=done(H.p.length?T("Problems:","Dikkat:")+"\n"+H.p.map(x=>"⚠ "+x.t).join("\n"):T("Payment watch looks healthy ✓ (access, battery and notifications are fine).","Payment watch theek lag raha hai ✓ (access, battery aur notification sab sahi).")+(window.pexPayDiag&&pexPayDiag()?"\n"+pexPayDiag():""));
    if(H.p.some(x=>x.k==="battery")){const b=document.createElement("button");b.type="button";b.className="pxupi";b.textContent=T("Fix battery","Battery theek karo");b.onclick=()=>{try{P2PNative.naOpenBattery()}catch(e){}};out.appendChild(b)}
    if(H.p.some(x=>x.k==="access"||x.k==="service")){const b=document.createElement("button");b.type="button";b.className="pxupi";b.style.marginLeft="8px";b.textContent=T("Notification access","Notification access");b.onclick=()=>{try{P2PNative.naOpenAccess()}catch(e){}};out.appendChild(b)}
    return r}
  return false}
const prev=typeof laAnswer==="function"?laAnswer:null;
if(prev)laAnswer=function(q,out){try{if(rules(q,out))return true}catch(e){console.error(e)}return prev(q,out)};
const bi3=typeof brInsights==="function"?brInsights:null;
if(bi3)brInsights=function(){const L=bi3();try{const nz=brSnz(),add=x=>{if(!nz[x.q]&&!L.some(y=>y.q===x.q))L.unshift(x)};
  const H=health();if(H&&H.p.length)add({t:T("Payment watch: "+H.p[0].t,"Payment watch: "+H.p[0].t),q:"payment watch theek chal raha hai",k:"r"});
  const al=relState().filter(x=>x.st==="alarm"&&x.age<60*6e4)[0];if(al)add({t:T(`Buyer marked paid at ${hm(al.t)} but no money arrived. Don't release.`,`Buyer ne ${hm(al.t)} pe paid kiya par paisa nahi aaya. Release mat karo.`),q:"buyer ka paisa aaya kya check",k:"r"})}catch(e){}return L.slice(0,6)};
})();
