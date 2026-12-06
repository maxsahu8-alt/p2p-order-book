// ================= NIGHT ORDER ALARM (Android app) =================
// The phone app listens to KuCoin notifications only and rings a loud alarm for a new BUY or SELL order until you tap "Seen".
// Only the TYPE and TIME of a notification is kept. Names and chat messages are never read or saved.
const NA=()=>{try{return window.P2PNative&&typeof P2PNative.naGet==="function"?P2PNative:null}catch(e){return null}};
function naRead(){const n=NA();if(!n)return null;try{return JSON.parse(n.naGet())}catch(e){return null}}
function naLogRead(){const n=NA();if(!n)return[];try{const a=JSON.parse(n.naLog());return Array.isArray(a)?a:[]}catch(e){return[]}}
function naSet(o){const n=NA();if(n)try{n.naSet(JSON.stringify(o))}catch(e){}}
const naHM=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const naMin=s=>{const p=String(s||"").split(":");return Math.max(0,Math.min(1439,(+p[0]||0)*60+(+p[1]||0)))};
// summary of the notifications since a time, against the orders written in the app since then (a rough count, not an exact match)
function naSummary(log,ords,since){
  const L=(log||[]).filter(x=>x&&x.t>=since&&x.k!=="TEST");
  const c={BUY:0,SELL:0,DONE:0};L.forEach(x=>{if(c[x.k]!=null)c[x.k]++});
  const made=(ords||[]).filter(o=>(+o.time||0)>=since).length;
  const orderN=c.BUY+c.SELL;
  return{buy:c.BUY,sell:c.SELL,done:c.DONE,made,orderN,missing:Math.max(0,orderN-made)};
}
// last night's report: orders heard, how many rang, how fast they were seen, and cancels written in the app
function naNight(s,log,ords){
  const from=s.allday?22*60:s.from,to=s.allday?8*60:s.to,now=new Date();
  let st=new Date(now);st.setHours(Math.floor(from/60),from%60,0,0);if(st>now)st.setDate(st.getDate()-1);
  const dur=((to-from)%1440+1440)%1440||1440,en=new Date(st.getTime()+dur*60000),live=now<en;
  const a=st.getTime(),b=en.getTime(),L=(log||[]).filter(x=>x&&x.t>=a&&x.t<b);
  const ord=L.filter(x=>x.k==="BUY"||x.k==="SELL"),acks=L.filter(x=>x.k==="ACK"&&x.d!=null).map(x=>x.d);
  const cancel=(ords||[]).filter(o=>o.status==="Cancelled"&&(+o.time||0)>=a&&(+o.time||0)<b).length;
  return{live,a,b,orders:ord.length,buy:ord.filter(x=>x.k==="BUY").length,sell:ord.filter(x=>x.k==="SELL").length,rang:ord.filter(x=>x.r).length,
    missed:L.filter(x=>x.k==="MISS").length,seen:acks.length,avg:acks.length?Math.round(acks.reduce((m,n)=>m+n,0)/acks.length):0,max:acks.length?Math.max.apply(null,acks):0,cancel};
}
const naDur=sec=>sec<90?sec+" s":Math.round(sec/60)+" min";
const NA_BELL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
function naAgo(t){if(!t)return"";const m=Math.round((Date.now()-t)/60000);return m<1?tr("just now","abhi abhi"):m<60?m+tr(" min ago"," min pehle"):m<1440?Math.round(m/60)+tr(" h ago"," ghante pehle"):Math.round(m/1440)+tr(" d ago"," din pehle")}
const NA_K={UNK:"New",ACK:"Seen",MISS:"Missed",BUY:"BUY",SELL:"SELL",DONE:"Complete",TEST:"Test",CHAT:"Chat",OTHER:"Other"};
function naWarns(s){const w=[];if(s.sell===false)w.push(tr("SELL orders will not ring (SELL switch is off).","SELL order par alarm nahi bajega (SELL switch band hai)."));if(s.buy===false)w.push(tr("BUY orders will not ring (BUY switch is off).","BUY order par alarm nahi bajega (BUY switch band hai)."));if(s.maxMin<3)w.push(tr("Stop after is only "+s.maxMin+" min. The alarm may stop before you wake.","Stop after sirf "+s.maxMin+" min hai. Aap uthne se pehle alarm band ho sakta hai."));if(s.dndOk===false)w.push(tr("Do Not Disturb is blocking alarms. Tap Do Not Disturb below and allow Alarms.","Do Not Disturb alarm rok raha hai. Neeche Do Not Disturb dabao aur Alarms allow karo."));if(s.alarmMax>0&&s.alarmVol===0&&!s.loud)w.push(tr("Alarm volume is 0 and Full volume is off.","Alarm ki awaaz 0 hai aur Full volume band hai."));return w}
// what the alarm learned from your own last 14 days (no AI, nothing leaves the phone)
function naHabit(log){const since=Date.now()-14*864e5,L=(log||[]).filter(x=>x&&x.t>=since);
  const acks=L.filter(x=>x.k==="ACK"&&x.d!=null).map(x=>+x.d).sort((a,b)=>a-b);
  return{n:acks.length,med:acks.length?acks[Math.floor(acks.length/2)]:0,miss:L.filter(x=>x.k==="MISS").length,ord:L.filter(x=>x.k==="BUY"||x.k==="SELL")}}
function naTipHidden(k){try{const t=+localStorage.getItem("p2p_na_tip_"+k);return t&&Date.now()-t<7*864e5}catch(e){return false}}
function naTipHide(k){try{localStorage.setItem("p2p_na_tip_"+k,String(Date.now()))}catch(e){}}
function naSmart(s,h){const T=[],deep=s.buyEvery<=30&&s.sellEvery<=60&&s.maxMin>=60;
  if(h.miss>0&&!deep)T.push({k:"miss",t:tr("Missed alarms","Chhoote hue alarm"),x:tr(h.miss+" alarm(s) rang the whole time and you did not tap Seen. Deep sleeper rings more often and for longer.",h.miss+" alarm poora baja par Seen nahi dabaya. Gehri neend setting zyada baar aur zyada der bajti hai."),set:{buyEvery:30,sellEvery:60,maxMin:60},ok:tr("Use Deep sleeper","Gehri neend lagao")});
  if(h.n>=3&&h.med>=120&&s.buyEvery>30)T.push({k:"slow",t:tr("You take a while to respond","Aap der se Seen dabate ho"),x:tr("You usually tap Seen after about "+naDur(h.med)+". A BUY alarm every 30 seconds is harder to sleep through.","Aap aam taur par "+naDur(h.med)+" baad Seen dabate ho. BUY alarm har 30 second me bajega to neend jaldi khulegi."),set:{buyEvery:30},ok:tr("BUY every 30 s","BUY har 30 s")});
  if(s.allday&&h.ord.length>=5){const m=h.ord.map(x=>{const d=new Date(x.t);return(d.getHours()*60+d.getMinutes()-720+1440)%1440}),lo=Math.min.apply(null,m),hi=Math.max.apply(null,m);
    if(hi-lo<=600){const f=(lo-60+720+1440)%1440,t=(hi+60+720)%1440;T.push({k:"win",t:tr("Your orders come at night","Aapke order raat ko aate hain"),x:tr("Your last "+h.ord.length+" orders came between "+naHM((lo+720)%1440)+" and "+naHM((hi+720)%1440)+". Ring only from "+naHM(f)+" to "+naHM(t)+"? Orders outside this time will not ring.","Pichle "+h.ord.length+" order "+naHM((lo+720)%1440)+" se "+naHM((hi+720)%1440)+" ke beech aaye. Sirf "+naHM(f)+" se "+naHM(t)+" tak bajao? Is time ke bahar ke order par alarm nahi bajega."),set:{allday:false,from:f,to:t},ok:tr("Set this window","Ye time lagao")})}}
  if(h.n>=4&&h.med<=40&&h.miss===0&&deep)T.push({k:"fast",t:tr("You respond fast","Aap jaldi Seen dabate ho"),x:tr("You tap Seen in about "+naDur(h.med)+". Light sleeper is enough, with fewer repeats.","Aap lagbhag "+naDur(h.med)+" me Seen dabate ho. Halki neend setting kaafi hai, kam baar bajegi."),set:{buyEvery:60,sellEvery:120,maxMin:30},ok:tr("Use Light sleeper","Halki neend lagao")});
  return T.find(x=>!naTipHidden(x.k))||null}
// the state shown at the top of the screen
function naState(s){
  if(!s.ver)return{c:"warn",t:tr("Old APK installed","Purana APK laga hai"),d:tr("Install the latest APK (0.0.0.00107 or newer) for the alarm to work properly.","Alarm sahi chalane ke liye latest APK (0.0.0.00107 ya naya) install karo.")};
  if(!s.access)return{c:"warn",t:tr("Setup needed","Setup baaki hai"),d:tr("Allow notification access to start.","Shuru karne ke liye Notification access do.")};
  if(!s.listening)return{c:"warn",t:tr("Not connected","Connect nahi hua"),d:tr("Access is given but the service is not running. Tap Reconnect.","Access mil gaya par service chalu nahi hai. Reconnect dabao.")};
  if(s.ringing)return{c:"bad",t:tr("Alarm ringing","Alarm baj raha hai"),d:tr("Tap Seen to stop it.","Band karne ke liye Seen dabao.")};
  if(!s.on)return{c:"off",t:tr("Alarm is off","Alarm band hai"),d:tr("Turn it on to hear new orders.","Naye order sunne ke liye ON karo.")};
  if(s.snoozeUntil>Date.now())return{c:"warn",t:tr("Snoozed","Snooze me"),d:tr("No alarm until ","Alarm nahi bajega: ")+new Date(s.snoozeUntil).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})};
  if(s.battery===false)return{c:"warn",t:tr("Almost ready","Lagbhag taiyaar"),d:tr("Set battery to Unrestricted so the phone does not stop the alarm at night.","Battery Unrestricted karo, warna phone raat me alarm band kar sakta hai.")};
  return{c:"ok",t:tr("Ready","Taiyaar"),d:"BUY"+(s.buy&&s.sell?" + SELL":s.sell&&!s.buy?" SELL only":"")+" · "+(s.allday?tr("24 hours","24 ghante"):naHM(s.from)+" – "+naHM(s.to))}}
const NS_IC={acc:'<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',bat:'<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21 11v3M7 12v1M11 12v1"/>',dnd:'<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',buy:'<path d="M12 5v14M6 13l6 6 6-6"/>',sell:'<path d="M12 19V5M6 11l6-6 6 6"/>',vol:'<path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 0 1 0 6"/>',clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',log:'<path d="M5 6h14M5 12h14M5 18h9"/>',tip:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>'};
const nsI=k=>`<span class="ns-ic">${BI(NS_IC[k])}</span>`;
sheets.nalarm=function(){
  const n=NA(),s=naRead();
  if(!n||!s){openSheet(`<div class="insw nap bp"><div class="bp-top"><h3>${tr("Night order alarm","Raat ka order alarm")}</h3><button type="button" class="bp-x" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="bp-card"><p class="bp-empty">${tr("This alarm works only in the Android app. Install the latest APK, then come back here.","Ye alarm sirf Android app me chalta hai. Latest APK install karo, phir yahan aao.")}</p></div></div>`);return}
  try{naSet({lang:LANG()})}catch(e){}
  try{if(s.notif===false&&typeof n.naAskNotif==="function")n.naAskNotif()}catch(e){}
  const st=naState(s);
  const opt=(arr,v,f)=>arr.map(x=>`<option value="${x}" ${x==v?"selected":""}>${f(x)}</option>`).join("");
  const since=Date.now()-12*3600000,all=naLogRead(),sm=naSummary(all,orders,since);
  const snz=s.snoozeUntil>Date.now(),setupOk=!!(s.access&&s.battery&&s.dndOk!==false);
  const hab=naHabit(all),tip=naSmart(s,hab),warns=naWarns(s);
  const PRE={light:[60,120,30],deep:[30,60,60]},preOf=()=>s.buyEvery==60&&s.sellEvery==120&&s.maxMin==30?"light":s.buyEvery==30&&s.sellEvery==60&&s.maxMin==60?"deep":"custom";
  const nr=(id,ic,t,d,v,mn,mx,u)=>`<div class="ns-row">${nsI(ic)}<span class="ns-tx"><b>${esc(t)}</b><small>${esc(d)}</small></span><span class="ns-num"><input type="number" inputmode="numeric" id="${id}" min="${mn}" max="${mx}" step="1" value="${v}" aria-label="${esc(t)}"><em>${u}</em></span></div>`;
  const tg=(k,ic,t,d,on)=>`<div class="ns-row">${nsI(ic)}<span class="ns-tx"><b>${esc(t)}</b><small>${esc(d)}</small></span><label class="tog"><input type="checkbox" data-na="${k}" ${on?"checked":""}><span></span></label></div>`;
  const go=(id,ic,t,d,pill,cls)=>`<button type="button" class="ns-row ns-go" id="${id}">${nsI(ic)}<span class="ns-tx"><b>${esc(t)}</b><small>${esc(d)}</small></span><em class="nap-pill ${cls}">${esc(pill)}</em><svg viewBox="0 0 24 24" class="bp-ch"><path d="M9 6l6 6-6 6"/></svg></button>`;
  const setupIn=(s,ok,op)=>`<details class="ns-fold" ${op?"open":""}><summary class="ns-row ns-go">${nsI("acc")}<span class="ns-tx"><b>${tr("Setup","Setup")}</b><small>${ok?tr("Notification access and battery are fine","Notification access aur battery theek hain"):tr("Something needs fixing","Kuch theek karna baaki hai")}</small></span><em class="nap-pill ${ok?"ok":"warn"}">${ok?tr("All good","Sab theek"):tr("Fix","Theek karo")}</em><svg viewBox="0 0 24 24" class="bp-ch"><path d="M9 6l6 6-6 6"/></svg></summary>
    ${go("na-acc","acc",tr("Notification access","Notification access"),tr("Lets Pexai see KuCoin notifications","Pexai ko KuCoin ki notification dekhne do"),s.access?tr("Granted","Mil gaya"):tr("Required","Zaroori"),s.access?"ok":"bad")}
    ${go("na-bat","bat",tr("Battery","Battery"),tr("Unrestricted, so the phone does not stop the app at night","Unrestricted rakho, warna phone raat me app band kar sakta hai"),s.battery?tr("Unrestricted","Unrestricted"):tr("Restricted","Restricted"),s.battery?"ok":"warn")}
    ${go("na-dnd","dnd",tr("Do Not Disturb","Do Not Disturb"),s.dndOk===false?tr("Blocking alarms. Tap to allow Alarms","Alarm rok raha hai. Dabao aur Alarms allow karo"):s.dndOk===true?tr("Alarms are allowed","Alarms allowed hain"):tr("Keep Alarms allowed so it rings in silent or DND mode","Alarms allow rakho taaki silent ya DND me bhi bajey"),s.dndOk===false?tr("Blocked","Band"):s.dndOk===true?tr("OK","OK"):tr("Check","Check"),s.dndOk===false?"bad":s.dndOk===true?"ok":"info")}</details>`;
  const ev=all.filter(x=>x.k!=="ACK"&&x.k!=="MISS").slice(-6).reverse().map(x=>`<div class="bp-row bp-ev"><i class="k-${x.k}">${NA_K[x.k]||x.k}</i><span>${new Date(x.t).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</span><small>${x.r?tr("alarm rang","alarm baja"):tr("no alarm","alarm nahi")}</small></div>`).join("");
  const heard=s.seenAt?`${tr("KuCoin heard","KuCoin suna")} ${naAgo(s.seenAt)}${s.seenKind&&s.seenKind!=="OTHER"?" · "+(NA_K[s.seenKind]||s.seenKind):""}`:tr("No KuCoin notification heard yet.","Abhi tak KuCoin ki koi notification nahi suni.");
  openSheet(`<div class="insw nap bp"><div class="bp-top"><h3>${tr("Night order alarm","Raat ka order alarm")}</h3><button type="button" class="bp-x" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
   <div class="bp-card bp-al nap-hero ${st.c}"><div class="bp-alh"><span class="nap-ic">${NA_BELL}</span><span class="nap-tx"><b>${esc(st.t)}</b><small>${esc(st.d)}</small></span>${s.access&&!s.listening?'<button type="button" class="mini primary" id="na-rb">'+tr("Reconnect","Reconnect")+'</button>':`<label class="tog"><input type="checkbox" data-na="on" ${s.on?"checked":""}><span></span></label>`}</div>
    ${warns.length?`<ul class="ns-warn">${warns.map(w=>`<li>${esc(w)}</li>`).join("")}</ul>`:""}
    <p class="ns-last" id="na-last">${s.seenAt?tr("Last KuCoin notification: ","KuCoin ki aakhri notification: ")+naAgo(s.seenAt):tr("No KuCoin notification heard yet","Abhi tak KuCoin ki notification nahi suni")}</p>
    <p class="ns-cap">${tr("Loud alarm for every new BUY or SELL order, until you tap Seen. Only the type and time are kept. Names and chats are never read.","Har naye BUY ya SELL order par tez alarm, jab tak Seen na dabao. Sirf type aur time yaad rehta hai. Naam aur chat kabhi nahi padhi jaati.")}</p></div>
   <div class="bp-grid ns-act"><button type="button" id="na-test">${BP_IC.test}<span>${tr("Test alarm","Test alarm")}</span></button><button type="button" id="na-ack">${BP_IC.seen}<span>${tr("Seen","Dekh liya")}</span></button><button type="button" id="na-snz" class="${snz?"on":""}">${BP_IC.snz}<span>${snz?tr("Resume","Resume"):tr("Snooze 1h","Snooze 1h")}</span></button></div>
   <p class="note bp-msg" id="na-msg" hidden></p>
   <p class="ns-tres" id="na-tres" hidden></p>
   ${tip?`<div class="bp-card ns-tip" id="na-tip">${nsI("tip")}<div><b>${tr("Smart tip","Smart tip")}: ${esc(tip.t)}</b><p>${esc(tip.x)}</p><div class="ns-tipb"><button type="button" class="mini primary" id="na-tip-ok">${esc(tip.ok)}</button><button type="button" class="mini ghost" id="na-tip-no">${tr("Not now","Abhi nahi")}</button></div></div></div>`:""}
   <div class="bp-card ns-card" id="na-setup">${setupIn(s,setupOk,!setupOk)}</div>
   <div class="ns-sec">${tr("Alerts","Alerts")}</div><div class="bp-card ns-card">
    ${tg("buy","buy",tr("BUY order","BUY order"),tr("You must pay: loud alarm every time","Payment karna hai: har baar tez alarm"),s.buy)}
    ${tg("sell","sell",tr("SELL order","SELL order"),tr("Buyer is paying: alarm","Buyer pay kar raha hai: alarm"),s.sell)}
    ${tg("loud","vol",tr("Full volume","Full awaaz"),tr("Alarm volume goes to maximum","Alarm ki awaaz apne aap max ho jati hai"),s.loud)}</div>
   <div class="ns-sec">${tr("Schedule and timing","Schedule aur timing")}</div><div class="bp-card ns-card">
    ${tg("allday","clock",tr("24 hours","24 ghante"),tr("Turn off to ring only in the time window","Band karo to sirf neeche ke time me bajega"),s.allday)}
    <div class="nap-win ns-win" id="na-win" ${s.allday?"hidden":""}><label><small>${tr("From","Se")}</small><input type="time" id="na-from" value="${naHM(s.from)}"></label><label><small>${tr("To","Tak")}</small><input type="time" id="na-to" value="${naHM(s.to)}"></label></div>
    <details class="ns-fold"><summary class="ns-row ns-go">${nsI("log")}<span class="ns-tx"><b>${tr("Timing details","Timing ki detail")}</b><small>BUY ${s.buyEvery}s · SELL ${s.sellEvery}s · ${tr("stop","band")} ${s.maxMin} min</small></span><em class="nap-pill info">${tr("Edit","Badlo")}</em><svg viewBox="0 0 24 24" class="bp-ch"><path d="M9 6l6 6-6 6"/></svg></summary>
    <div class="ns-pre" id="na-pre"><button type="button" data-pre="light" class="${preOf()==="light"?"on":""}"><b>${tr("Light sleeper","Halki neend")}</b><small>60 / 120 s · 30 min</small></button><button type="button" data-pre="deep" class="${preOf()==="deep"?"on":""}"><b>${tr("Deep sleeper","Gehri neend")}</b><small>30 / 60 s · 60 min</small></button><button type="button" data-pre="custom" class="${preOf()==="custom"?"on":""}"><b>${tr("Custom","Apna")}</b><small>${tr("Your own numbers","Apne number")}</small></button></div>
    <div class="ns-fcap">${tr("How it rings","Kaise bajega")}</div>
    ${nr("na-be","buy",tr("BUY order repeat","BUY order dobara"),tr("Gap between rings until you tap Seen","Seen dabane tak har itne second baad dobara"),s.buyEvery,20,600,"sec")}
    ${nr("na-se","sell",tr("SELL order repeat","SELL order dobara"),tr("Gap between rings until you tap Seen","Seen dabane tak har itne second baad dobara"),s.sellEvery,20,900,"sec")}
    ${nr("na-mx","clock",tr("Stop after","Itni der baad band"),tr("The alarm stops by itself after this long","Itni der baad alarm apne aap band ho jayega"),s.maxMin,1,120,"min")}
    ${nr("na-uk","log",tr("Unrecognised notification","Pehchaani nahi gayi notification"),tr("How long it rings. 0 means one ring only","Kitni der bajega. 0 ka matlab sirf ek baar"),s.unkMin==null?10:s.unkMin,0,120,"min")}
    <div class="ns-fcap">${tr("Payment countdown","Payment ka countdown")}</div>
    ${nr("na-pb","buy",tr("BUY payment time","BUY payment time"),tr("Countdown on the alarm. 0 means off","Alarm par countdown. 0 ka matlab band"),s.payBuy,0,60,"min")}
    ${nr("na-ps","sell",tr("SELL payment time","SELL payment time"),tr("Countdown on the alarm. 0 means off","Alarm par countdown. 0 ka matlab band"),s.paySell,0,60,"min")}</details></div>
   <div class="ns-sec">${tr("Activity","Activity")}</div><div class="bp-card ns-card ns-act2">
    <p class="nap-heard">${heard}</p>
    ${hab.n?`<p class="note ns-hab">${tr("You usually tap Seen in about "+naDur(hab.med)+" (last "+hab.n+" alarms, 14 days).","Aap aam taur par "+naDur(hab.med)+" me Seen dabate ho (pichhle "+hab.n+" alarm, 14 din).")}</p>`:""}
    <details class="ns-fold ns-sd"><summary>${tr("Sound check (technical)","Sound check (technical)")}</summary><p class="note ns-diag" id="na-diag" ${s.diag?"":"hidden"}>${s.diag?tr("Sound check: ","Sound check: ")+esc(s.diag):""}</p></details>
    ${s.err?`<p class="note warnline">${tr("Last sound problem: ","Aakhri sound problem: ")}${esc(s.err)}</p>`:""}
    ${ev?`<div class="ns-evl">${ev}</div>`:""}
    <p class="note ns-sum">${tr(`Last 12 hours — Notifications: <b>${sm.buy}</b> BUY, <b>${sm.sell}</b> SELL, <b>${sm.done}</b> complete. Orders added in the app: <b>${sm.made}</b>.`,`Pichle 12 ghante — Notification: <b>${sm.buy}</b> BUY, <b>${sm.sell}</b> SELL, <b>${sm.done}</b> complete. App me daale gaye order: <b>${sm.made}</b>.`)}${sm.missing?` <span class="warnline">${tr(`Maybe ${sm.missing} order(s) are not added in the app. Please check.`,`Shayad ${sm.missing} order app me nahi daale. Check karo.`)}</span>`:""}</p>
    ${s.learnedN>0?`<div class="ns-row ns-learn"><span class="ns-tx"><b>${tr("Learned notifications","Seekhi hui notifications")}: ${s.learnedN}</b><small>${tr("Notifications you taught Pexai to recognise","Jo notifications tumne Pexai ko sikhayi")}</small></span><button type="button" class="mini ghost" id="na-forget">${tr("Forget all","Sab bhulo")}</button></div>`:""}
    <p class="note ns-sum">${tr("This is only an estimate. The notification time can differ from the real order time.","Ye sirf andaza hai. Notification ka time order ke asli time se alag ho sakta hai.")}</p></div>
   <div class="ns-foot"><button type="button" class="mini ghost" id="na-clr">${tr("Clear log","Log saaf karo")}</button><button type="button" class="mini ghost" data-close>${tr("Close","Band karo")}</button></div></div>`,el=>{
    const q=x=>el.querySelector(x),msg=t=>{const m=q("#na-msg");m.textContent=t;m.hidden=!t};
    const bindSetup=()=>{const a=q("#na-acc"),b=q("#na-bat"),d=q("#na-dnd");
      if(a)a.onclick=()=>{if(naRead().access){msg(tr("Notification access is already given.","Notification access mil gaya hai."));return}n.naOpenAccess();msg(tr("Find Pexai in the list, turn it ON, then come back.","List me Pexai dhundo, ON karo, phir wapas aao."))};
      if(b)b.onclick=()=>{n.naOpenBattery();msg(tr("Choose Battery > Unrestricted, then come back.","Battery > Unrestricted chuno, phir wapas aao."))};
      if(d)d.onclick=()=>{n.naOpenDnd();msg(tr("Keep Alarms allowed.","Alarms ko allow rakho."))}};
    // keep the screen in step with the phone: after every switch, when you come back from Settings, and every 2 seconds
    const paint=()=>{try{if(!document.body.contains(el)||!el.querySelector("#na-setup"))return;const r=naRead();if(!r)return;
      const st2=naState(r),hero=q(".nap-hero");if(hero){hero.className="bp-card bp-al nap-hero "+st2.c;const tx=hero.querySelector(".nap-tx");if(tx){tx.querySelector("b").textContent=st2.t;tx.querySelector("small").textContent=st2.d}
        const w=naWarns(r);let ul=hero.querySelector(".ns-warn");if(!w.length){if(ul)ul.remove()}else{if(!ul){ul=document.createElement("ul");ul.className="ns-warn";hero.insertBefore(ul,hero.querySelector(".ns-cap"))}const h=w.map(x=>"<li>"+esc(x)+"</li>").join("");if(ul.innerHTML!==h)ul.innerHTML=h}}
      const lh=q("#na-last");if(lh)lh.textContent=r.seenAt?tr("Last KuCoin notification: ","KuCoin ki aakhri notification: ")+naAgo(r.seenAt):tr("No KuCoin notification heard yet","Abhi tak KuCoin ki notification nahi suni");
      const ok=!!(r.access&&r.battery&&r.dndOk!==false),box=q("#na-setup"),det=box.querySelector("details"),op=det?det.open:!ok,sig=[r.access,r.battery,r.dndOk,ok].join();
      if(box.dataset.sig!==sig){box.dataset.sig=sig;box.innerHTML=setupIn(r,ok,op||!ok);bindSetup()}
      el.querySelectorAll("[data-na]").forEach(c=>{const k=c.dataset.na;if(typeof r[k]==="boolean"&&c!==document.activeElement&&c.checked!==r[k])c.checked=r[k]})}catch(e){}};
    el.addEventListener("change",()=>setTimeout(paint,200));
    const vc=()=>{if(!document.hidden)paint()},tm=setInterval(()=>{if(!document.body.contains(el)){clearInterval(tm);document.removeEventListener("visibilitychange",vc);return}paint()},2000);document.addEventListener("visibilitychange",vc);
    el.querySelectorAll("[data-na]").forEach(c=>c.onchange=()=>{
      const k=c.dataset.na;if(k==="on"&&c.checked&&!naRead().access){c.checked=false;msg(tr("Give Notification access first (setup step 1).","Pehle Notification access do (setup ka step 1)."));return}
      naSet({[k]:c.checked});if(k==="allday")q("#na-win").hidden=c.checked;if(k==="on")setTimeout(()=>{sheets.nalarm();nalHeader()},150);toast(c.checked?"ON":"OFF")});
    const rb=q("#na-rb");if(rb)rb.onclick=()=>{n.naRebind();msg(tr("Reconnecting…","Reconnect ho raha hai…"));setTimeout(()=>sheets.nalarm(),1500)};
    q("#na-from").onchange=q("#na-to").onchange=()=>naSet({from:naMin(q("#na-from").value),to:naMin(q("#na-to").value)});
    q("#na-be").onchange=()=>{const v=Math.min(600,Math.max(20,Math.round(+q("#na-be").value||0)));q("#na-be").value=v;naSet({buyEvery:v})};
    q("#na-se").onchange=()=>{const v=Math.min(900,Math.max(20,Math.round(+q("#na-se").value||0)));q("#na-se").value=v;naSet({sellEvery:v})};
    q("#na-pb").onchange=()=>{const v=Math.min(60,Math.max(0,Math.round(+q("#na-pb").value||0)));q("#na-pb").value=v;naSet({payBuy:v})};
    q("#na-ps").onchange=()=>{const v=Math.min(60,Math.max(0,Math.round(+q("#na-ps").value||0)));q("#na-ps").value=v;naSet({paySell:v})};
    q("#na-mx").onchange=()=>{const v=Math.min(120,Math.max(1,Math.round(+q("#na-mx").value||0)));q("#na-mx").value=v;naSet({maxMin:v})};
    q("#na-uk").onchange=()=>{const v=Math.min(120,Math.max(0,Math.round(+q("#na-uk").value||0)));q("#na-uk").value=v;naSet({unkMin:v})};
    bindSetup();
    const tk=q("#na-tip-ok"),tn=q("#na-tip-no");if(tk)tk.onclick=()=>{naSet(tip.set);toast(tr("Done","Ho gaya"));setTimeout(()=>sheets.nalarm(),150)};if(tn)tn.onclick=()=>{naTipHide(tip.k);const c=q("#na-tip");if(c)c.remove()};
    el.querySelectorAll("#na-pre [data-pre]").forEach(b=>b.onclick=()=>{const k=b.dataset.pre;if(k!=="custom"){const v=PRE[k];q("#na-be").value=v[0];q("#na-se").value=v[1];q("#na-mx").value=v[2];naSet({buyEvery:v[0],sellEvery:v[1],maxMin:v[2]});msg(tr("Set: "+b.querySelector("b").textContent,"Set kiya: "+b.querySelector("b").textContent))}else msg(tr("Type your own numbers below.","Neeche apne number likho."));el.querySelectorAll("#na-pre button").forEach(x=>x.classList.toggle("on",x===b))});
    ["#na-be","#na-se","#na-mx"].forEach(i=>q(i).addEventListener("change",()=>{const v=[+q("#na-be").value,+q("#na-se").value,+q("#na-mx").value];const k=v.join()==PRE.light.join()?"light":v.join()==PRE.deep.join()?"deep":"custom";el.querySelectorAll("#na-pre button").forEach(x=>x.classList.toggle("on",x.dataset.pre===k))}));
    q("#na-test").onclick=()=>{const s2=naRead();if(!s2.access){msg(tr("Give Notification access first.","Pehle Notification access do."));return}
      setTimeout(()=>{try{const r=naRead(),d=q("#na-diag"),t=q("#na-tres");if(d&&r){d.hidden=!r.diag&&!r.err;d.textContent=(r.diag?tr("Sound check: ","Sound check: ")+r.diag:"")+(r.err?" · "+tr("problem: ","problem: ")+r.err:"")}
        if(t&&r){let c="ok",x=tr("Test OK: the sound played"+(r.alarmMax?" (alarm volume "+r.alarmVol+"/"+r.alarmMax+")":"")+".","Test theek raha: awaaz baji"+(r.alarmMax?" (alarm volume "+r.alarmVol+"/"+r.alarmMax+")":"")+".");
          if(r.err||/NOT playing|no sound source/.test(r.diag||"")){c="bad";x=tr("Test problem: the alarm sound did not play. Check the alarm volume.","Test me dikkat: alarm ki awaaz nahi baji. Alarm volume check karo.")}
          else if(/alarm volume is 0/.test(r.diag||"")||(r.alarmMax>0&&r.alarmVol===0)){c="bad";x=tr("Alarm volume is 0, so you may not hear it. Turn Full volume on or raise the alarm volume.","Alarm volume 0 hai, awaaz sunai nahi degi. Full volume ON karo ya volume badhao.")}
          else if(r.dndOk===false){c="warn";x=tr("The sound played, but Do Not Disturb may block it at night. Allow Alarms.","Awaaz baji, par raat ko Do Not Disturb ise rok sakta hai. Alarms allow karo.")}
          t.className="ns-tres "+c;t.textContent=x;t.hidden=false}}catch(e){}},1600);
      msg(n.naTest()?tr("Alarm is ringing. Tap 'Seen' to stop it.","Alarm baj raha hai. Band karne ko 'Dekh liya' dabao."):tr("The alarm service is not running yet. Tap Reconnect or reopen the app.","Alarm service abhi chalu nahi hai. Reconnect dabao ya app dobara kholo."))};
    q("#na-ack").onclick=()=>{n.naAck();msg(tr("Alarm stopped.","Alarm band."))};
    q("#na-snz").onclick=()=>{const on=naRead().snoozeUntil>Date.now();naSet({snoozeUntil:on?0:Date.now()+3600000});q("#na-snz span").textContent=on?tr("Snooze 1h","Snooze 1h"):tr("Resume","Resume");msg(on?tr("Snooze cancelled.","Snooze hata diya."):tr("No alarm for 1 hour.","1 ghante tak alarm nahi bajega."));nalHeader()};
    const fg=q("#na-forget");if(fg)fg.onclick=()=>{n.naForgetLearned();msg(tr("Forgot everything it had learned.","Jo seekha tha sab bhula diya."));setTimeout(()=>sheets.nalarm(),400)};
    q("#na-clr").onclick=()=>{n.naClearLog();msg(tr("Log cleared.","Log saaf."));setTimeout(()=>sheets.nalarm(),400)}});
};
// ---- the bell: alarm control, alerts and open orders in one panel
const BI=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const BP_IC={seen:BI('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),snz:BI('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M9 3h6"/>'),test:BI('<path d="M7 5l12 7-12 7z"/>'),set:BI('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),ok:BI('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16 9.5"/>'),warn:BI('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>'),ord:BI('<path d="M7 7h11l-3-3M17 17H6l3 3"/>'),sig:BI('<path d="M5 12a7 7 0 0 1 14 0M8.5 12a3.5 3.5 0 0 1 7 0"/><circle cx="12" cy="12" r="1"/>')};
const bpHead=(ic,t,n,tone)=>`<div class="bp-h"><span class="bp-hi ${tone||""}">${ic}</span><b>${esc(t)}</b>${n!=null&&n!==""?`<em class="bp-n ${tone||""}">${n}</em>`:""}</div>`;
sheets.bell=function(){
  const n=NA(),s=n?naRead():null,st=s?naState(s):null,A=(typeof lastAlerts!=="undefined"&&lastAlerts)||[];
  const allP=orders.filter(o=>o.status==="Pending"||o.status==="Appeal"),pend=allP.slice().sort((a,b)=>(b.time||0)-(a.time||0)).slice(0,5);
  const ev=(s?naLogRead():[]).filter(x=>x.k!=="TEST"&&x.k!=="ACK"&&x.k!=="MISS").slice(-5).reverse();
  const snz=s&&s.snoozeUntil>Date.now(),urgent=A.filter(a=>a.hi).length;
  const alarm=s?`<div class="bp-card bp-al ${st.c}"><div class="bp-alh"><span class="nap-ic">${NA_BELL}</span><span class="nap-tx"><b>${tr("Night order alarm","Raat ka order alarm")}</b><small><i class="bp-st ${st.c}"></i>${esc(st.t)} · ${esc(st.d)}</small></span>${s.access&&!s.listening?'<button type="button" class="mini primary" id="bl-rb">'+tr("Reconnect","Reconnect")+'</button>':`<label class="tog"><input type="checkbox" id="bl-on" ${s.on?"checked":""}><span></span></label>`}</div>
    <div class="bp-grid"><button type="button" id="bl-ack" ${s.ringing?"":"disabled"}>${BP_IC.seen}<span>${tr("Seen","Dekh liya")}</span></button><button type="button" id="bl-snz" class="${snz?"on":""}">${BP_IC.snz}<span>${snz?tr("Resume","Resume"):tr("Snooze 1h","Snooze 1h")}</span></button><button type="button" id="bl-test">${BP_IC.test}<span>${tr("Test","Test")}</span></button><button type="button" id="bl-set">${BP_IC.set}<span>${tr("Settings","Settings")}</span></button></div>
    ${(()=>{const L=[["access",s.access,tr("Notification access is off","Notification access band hai"),tr("Allow","Allow")],["service",!s.access||s.listening,tr("Alarm service is not connected","Alarm service connect nahi hai"),tr("Reconnect","Reconnect")],["battery",s.battery,tr("Battery is restricted","Battery restricted hai"),tr("Fix","Theek karo")],["notif",s.notif!==false,tr("App notifications are blocked","App notifications band hain"),tr("Allow","Allow")]],bad=L.filter(x=>!x[1]);
      return bad.length?`<div class="bp-hc">${bad.map(x=>`<div class="bp-fix"><span class="bp-hi warn">${BP_IC.warn}</span><span>${esc(x[2])}</span><button type="button" class="mini primary" data-fx="${x[0]}">${esc(x[3])}</button></div>`).join("")}</div>`
        :`<div class="bp-hc ok">${BP_IC.ok}<span>${tr("All checks passed","Saari checks pass")}</span><small>${tr("Access · Service · Battery · Notifications","Access · Service · Battery · Notifications")}</small></div>`})()}
    <p class="note bp-msg" id="bl-msg" hidden></p></div>`
   :`<div class="bp-card bp-al off"><div class="bp-alh"><span class="nap-ic">${NA_BELL}</span><span class="nap-tx"><b>${tr("Night order alarm","Raat ka order alarm")}</b><small>${tr("Works in the Android app only.","Sirf Android app me chalta hai.")}</small></span></div></div>`;
  const sum=`<div class="bp-sum"><div><b class="${urgent?"bad":A.length?"warn":"ok"}">${A.length}</b><span>${tr("Alerts","Alerts")}</span></div><div><b class="${allP.length?"warn":"ok"}">${allP.length}</b><span>${tr("Open orders","Open orders")}</span></div><div><b class="${s&&s.seenAt?"":"mut"}">${s?(s.seenAt?naAgo(s.seenAt).replace(" ago","").replace(" pehle",""):tr("Never","Kabhi nahi")):"–"}</b><span>${tr("KuCoin last heard","KuCoin last suna")}</span></div></div>`;
  const attn=`<div class="bp-card">${bpHead(A.length?BP_IC.warn:BP_IC.ok,tr("Needs attention","Dhyan do"),A.length||"",A.length?(urgent?"bad":"warn"):"ok")}${A.length?A.slice(0,6).map(a=>`<button type="button" class="bp-row bl-al ${a.hi?"hi":""}" ${aAttr(a)}><i class="bp-dot"></i><span>${esc(a.t)}</span><svg viewBox="0 0 24 24" class="bp-ch"><path d="M9 6l6 6-6 6"/></svg></button>`).join(""):`<p class="bp-empty">${tr("All clear. Nothing needs attention.","Sab theek hai. Kuch dhyan dene layak nahi.")}</p>`}</div>`;
  const po=`<div class="bp-card">${bpHead(BP_IC.ord,tr("Open orders","Open orders"),allP.length||"",allP.length?"warn":"")}${pend.length?pend.map(o=>`<button type="button" class="bp-row bl-ord" data-oid="${esc(o.id)}"><span class="bp-sd ${o.side==="BUY"?"b":"s"}">${esc(o.side)}</span><span class="bp-tx"><b>${esc(String(o.qty))} ${esc(o.coin||"USDT")}</b><small>${esc(o.cp||"")}${o.time?" · "+naAgo(o.time):""}</small></span><em class="nap-pill warn">${esc(o.status)}</em></button>`).join(""):`<p class="bp-empty">${tr("No open orders.","Koi open order nahi.")}</p>`}</div>`;
  const hv=s?`<div class="bp-card">${bpHead(BP_IC.sig,tr("KuCoin notifications","KuCoin notifications"))}${ev.length?ev.map(x=>`<div class="bp-row bp-ev"><i class="k-${x.k}">${NA_K[x.k]||x.k}</i><span>${new Date(x.t).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</span><small>${x.r?tr("alarm rang","alarm baja"):tr("no alarm","alarm nahi")}</small></div>`).join(""):`<p class="bp-empty">${s.seenAt?tr("KuCoin heard ","KuCoin suna ")+naAgo(s.seenAt)+".":tr("Waiting for the first KuCoin order notification. Nothing has been heard yet.","Pehli KuCoin order notification ka intezaar hai. Abhi tak kuch nahi suna.")}</p>`}</div>`:"";
  const nt=s&&s.on?naNight(s,naLogRead(),orders):null;
  const night=nt?`<div class="bp-card">${bpHead(BP_IC.sig,nt.live?tr("Tonight so far","Aaj raat abhi tak"):tr("Last night","Kal raat"),"")}${nt.orders||nt.cancel||nt.missed?`<div class="bp-nt"><div><b>${nt.orders}</b><span>${tr("Orders","Orders")}</span></div><div><b>${nt.rang}</b><span>${tr("Alarm rang","Alarm baja")}</span></div><div><b class="${nt.missed?"bad":""}">${nt.missed}</b><span>${tr("Not seen","Nahi dekha")}</span></div><div><b class="${nt.cancel?"warn":""}">${nt.cancel}</b><span>${tr("Cancelled","Cancel")}</span></div></div><p class="note" style="margin:6px 0 0">${nt.seen?tr("Seen in ","Dekha gaya ")+naDur(nt.avg)+tr(" on average, slowest "," average me, sabse der ")+naDur(nt.max)+".":""} ${tr("Cancelled counts only orders marked Cancelled in the app.","Cancel sirf wo hain jo app me Cancelled mark hain.")}</p>`:`<p class="bp-empty">${tr("No orders came in this window.","Is time me koi order nahi aaya.")}</p>`}</div>`:"";
  const unk=(s&&Array.isArray(s.unk)?s.unk:[]);
  const unkCard=unk.length?`<div class="bp-card bp-unk">${bpHead(BP_IC.warn,tr("Unrecognised notification","Pehchani nahi gayi notification"),unk.length,"warn")}<p class="note" style="margin:2px 0 6px">${tr("The alarm rang once because KuCoin sent something new. Tell Pexai what it is and it will remember.","Kuch naya aaya isliye alarm ek baar baja. Batao ye kya hai, Pexai yaad rakhega.")}</p>${unk.map((u,i)=>`<div class="bp-unkr"><b>${esc(u.title)}</b><small>${naAgo(u.t)}${u.n>1?" · ×"+u.n:""}</small><div class="bp-unkb" data-ut="${i}"><button type="button" data-lk="BUY">BUY</button><button type="button" data-lk="SELL">SELL</button><button type="button" data-lk="DONE">${tr("Complete","Complete")}</button><button type="button" data-lk="IGNORE">${tr("Ignore","Ignore")}</button></div></div>`).join("")}</div>`:"";
  const calm=!A.length&&!allP.length;
  const calmCard=`<div class="bp-card bp-calm"><span class="bp-hi ok">${BP_IC.ok}</span><span class="bp-tx"><b>${tr("All clear","Sab theek hai")}</b><small>${tr("No alerts and no open orders.","Koi alert nahi aur koi open order nahi.")}</small></span></div>`;
  openSheet(`<div class="insw nap bp"><div class="bp-top"><h3>${tr("Alerts and alarm","Alerts aur alarm")}</h3><button type="button" class="bp-x" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${alarm}${unkCard}${night}${sum}${calm?calmCard:attn+po}${hv}</div>`,el=>{
    const q=x=>el.querySelector(x),msg=t=>{const m=q("#bl-msg");if(m){m.textContent=t;m.hidden=!t}};
    el.querySelectorAll(".bl-ord").forEach(b=>b.onclick=()=>{$("#sheetBg").hidden=true;document.body.style.overflow="";try{orderSheet(b.dataset.oid)}catch(e){}});
    el.querySelectorAll("[data-lk]").forEach(b=>b.onclick=()=>{const w=b.closest("[data-ut]"),u=unk[+w.dataset.ut];if(!u)return;try{n.naLearn(u.title,b.dataset.lk)}catch(e){}toast(tr("Saved. Pexai will remember this.","Save ho gaya. Pexai yaad rakhega."));setTimeout(()=>{sheets.bell();nalHeader()},200)});
    if(!n)return;
    const on=q("#bl-on");if(on)on.onchange=()=>{if(on.checked&&!naRead().access){on.checked=false;msg(tr("Give Notification access first (open Settings).","Pehle Notification access do (Settings kholo)."));return}naSet({on:on.checked});toast(on.checked?"Night alarm ON":"Night alarm OFF");setTimeout(()=>{sheets.bell();nalHeader()},150)};
    const rb=q("#bl-rb");if(rb)rb.onclick=()=>{n.naRebind();msg(tr("Reconnecting…","Reconnect ho raha hai…"));setTimeout(()=>sheets.bell(),1500)};
    q("#bl-ack").onclick=()=>{n.naAck();setTimeout(()=>{sheets.bell();nalHeader()},300)};
    q("#bl-snz").onclick=()=>{const o=naRead().snoozeUntil>Date.now();naSet({snoozeUntil:o?0:Date.now()+3600000});setTimeout(()=>{sheets.bell();nalHeader()},150)};
    q("#bl-test").onclick=()=>{if(!naRead().access){msg(tr("Give Notification access first.","Pehle Notification access do."));return}msg(n.naTest()?tr("Alarm is ringing. Tap Seen to stop it.","Alarm baj raha hai. Band karne ko Dekh liya dabao."):tr("The alarm service is not running. Open Settings and tap Reconnect.","Alarm service chalu nahi hai. Settings me Reconnect dabao."));setTimeout(()=>{const b=q("#bl-ack");if(b)b.disabled=false},300)};
    el.querySelectorAll("[data-fx]").forEach(b=>b.onclick=()=>{const k=b.dataset.fx;
      if(k==="access"){n.naOpenAccess();msg(tr("Find Pexai in the list and turn it ON, then come back.","List me Pexai dhundo, ON karo, phir wapas aao."))}
      else if(k==="service"){n.naRebind();msg(tr("Reconnecting…","Reconnect ho raha hai…"));setTimeout(()=>sheets.bell(),1500)}
      else if(k==="battery"){n.naOpenBattery();msg(tr("Choose Battery > Unrestricted, then come back.","Battery > Unrestricted chuno, phir wapas aao."))}
      else{try{n.naAskNotif()}catch(e){}msg(tr("Allow notifications for Pexai when asked.","Poochne par Pexai ki notifications allow karo."))}});
    q("#bl-set").onclick=()=>sheets.nalarm()})};
// bell in the top bar: shows the alarm state at a glance and opens the alarm screen
function nalHeader(){
  const b=document.getElementById("alarmBtn"),d=document.getElementById("alarmDot");if(!b||!d)return;
  b.classList.remove("ih");b.hidden=false;
  const A=(typeof lastAlerts!=="undefined"&&lastAlerts)||[],hi=A.some(a=>a.hi);
  const s=NA()&&feat("nightalarm")?naRead():null;
  if(s){const st=naState(s),uk=Array.isArray(s.unk)&&s.unk.length>0;d.className="nadot "+(st.c==="ok"&&(hi||uk)?"warn":st.c);b.title=st.t+" · "+st.d}
  else{d.className="nadot "+(A.length?(hi?"bad":"warn"):"off");b.title=A.length?A.length+" alerts":"Alerts"}}
(function(){const b=document.getElementById("alarmBtn");if(b){b.setAttribute("aria-label","Alerts and alarm");b.onclick=()=>sheets.bell()}
  [600,1500,3000,6000].forEach(t=>setTimeout(nalHeader,t));setInterval(nalHeader,20000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)nalHeader()})})();
