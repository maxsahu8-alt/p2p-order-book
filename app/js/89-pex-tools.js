// Pex v5: more offline rules, follow-up memory, a tool engine for the AI (Gemini / Claude function calling),
// number self-check, proactive notes and "that was wrong" memory. Everything here only READS the user's data.
(function(){
const fmt=n=>(+n).toLocaleString("en-IN",{maximumFractionDigits:2});
const rupee=n=>(n<0?"−":"")+"₹"+fmt(Math.abs(n));
const T=(a,b)=>LA.t(a,b);
const R=(n,d)=>+(+n).toFixed(d==null?2:d);
const PER=["today","yesterday","week","month","lastmonth","all"];
const PERW={today:"aaj",yesterday:"kal",week:"is hafte",month:"is mahine",lastmonth:"pichle mahine",all:"total"};
function rangeOf(p){try{return periodRange(PER.includes(p)?p:"all")}catch(e){return[0,Date.now()+1]}}
const inR=(o,r)=>o.time>=r[0]&&o.time<r[1];
const esc2=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const cpOf=name=>{const k=cpKey(name||"");const m=cpStats();return m[k]||Object.values(m).find(x=>x.name.toLowerCase()===String(name||"").toLowerCase())||null};
const ordMini=o=>({id:o.id,time:new Date(o.time).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit",hour12:true}),side:o.side,coin:o.coin,qty:R(o.qty),rate:R(o.rate),total:R(orderTotal(o)),status:o.status,party:o.cp||""});

// ---------- the tools (read only)
const IMPL={
  get_profit({period}){const r=rangeOf(period),L=orders.filter(o=>inR(o,r)),s=stats(L);const ex=exps.filter(x=>x.time>=r[0]&&x.time<r[1]).reduce((t,x)=>t+(+x.amt||0),0);
    return{period:period||"all",profit_inr:R(s.profit),expenses_inr:R(ex),profit_after_expenses_inr:R(s.profit-ex),orders:L.length,completed:L.filter(o=>o.status==="Completed").length,cancelled:L.filter(o=>o.status==="Cancelled").length,bought_usdt:R(s.b.q),avg_buy_rate:R(s.b.avg||0),sold_usdt:R(s.s.q),avg_sell_rate:R(s.s.avg||0)}},
  get_orders({period,side,status,party,limit}){const r=rangeOf(period);let L=orders.filter(o=>inR(o,r));if(side)L=L.filter(o=>o.side===String(side).toUpperCase());if(status)L=L.filter(o=>String(o.status).toLowerCase()===String(status).toLowerCase());
    if(party){const k=cpKey(party);L=L.filter(o=>o.cp&&(cpKey(o.cp)===k||o.cp.toLowerCase().includes(String(party).toLowerCase())))}
    L.sort((a,b)=>b.time-a.time);return{count:L.length,total_value_inr:R(L.reduce((t,o)=>t+orderTotal(o),0)),orders:L.slice(0,Math.min(+limit||10,15)).map(ordMini)}},
  get_bank_balances(){const {bal}=balances();return{banks:allBanks.map(b=>({name:b.name,type:b.type||"Bank",status:b.status||"active",balance_inr:R(bal[b.id]||0)})),total_inr:R(allBanks.reduce((t,b)=>t+(bal[b.id]||0),0))}},
  get_bank_limits(){const {bal,mv}=balances(),use=limitUse();return{banks:banks.filter(b=>b.type!=="Cash").map(b=>{const I=bankInsight(b,mv,bal[b.id]||0,use);return{name:b.name,status:b.status||"active",limit_used_percent:Math.round(I.lp||0),limit_kind:I.lm,freeze_risk:I.level}})}},
  get_party_dues({name}){const L=parties.map(p=>({name:p.name,owed_inr:R(partyOwed(p.id)),paid_inr:R(partyPaid(p.id)),due_inr:R(partyOwed(p.id)-partyPaid(p.id))}));
    const F=name?L.filter(x=>x.name.toLowerCase().includes(String(name).toLowerCase())):L.filter(x=>x.due_inr>0.5);return{parties:F.sort((a,b)=>b.due_inr-a.due_inr).slice(0,15),total_due_inr:R(F.reduce((t,x)=>t+Math.max(0,x.due_inr),0))}},
  get_counterparty({name}){const c=cpOf(name);if(!c)return{found:false};return{found:true,name:c.name,orders:c.n,cancelled:c.c,appeals:c.ap,volume_inr:R(c.vol),profit_inr:R(c.profit||0),last_order:c.last?new Date(c.last).toLocaleDateString("en-IN"):""}},
  get_stock(){const s=stockLeft();return{stock:Object.fromEntries(Object.entries(s).map(([k,v])=>[k,R(v,4)]))}},
  get_pending_orders(){const L=orders.filter(o=>o.status==="Pending"||o.status==="Appeal").sort((a,b)=>a.time-b.time);return{count:L.length,orders:L.slice(0,12).map(o=>({...ordMini(o),open_hours:R((Date.now()-o.time)/36e5,1)}))}},
  get_top_counterparties({n,by}){const L=Object.values(cpStats());const key=by==="cancels"?x=>x.c:by==="orders"?x=>x.n:x=>x.vol;return{by:by||"volume",list:L.filter(x=>key(x)>0).sort((a,b)=>key(b)-key(a)).slice(0,Math.min(+n||5,10)).map(x=>({name:x.name,orders:x.n,cancelled:x.c,volume_inr:R(x.vol)}))}},
  get_cancellations_by_hour({days}){const d=Math.min(+days||30,365),a=Date.now()-d*864e5,H=Array(24).fill(0),A=Array(24).fill(0);orders.filter(o=>o.time>=a).forEach(o=>{const h=new Date(o.time).getHours();A[h]++;if(o.status==="Cancelled")H[h]++});
    const night=H.slice(0,7).reduce((t,x)=>t+x,0);return{days:d,cancelled_by_hour:H.map((c,h)=>({hour:h,cancelled:c,orders:A[h]})).filter(x=>x.orders),night_cancelled_12am_to_7am:night,total_cancelled:H.reduce((t,x)=>t+x,0)}},
  get_expenses({period}){const r=rangeOf(period),L=exps.filter(x=>x.time>=r[0]&&x.time<r[1]),c={};L.forEach(x=>{c[x.cat||"Other"]=(c[x.cat||"Other"]||0)+(+x.amt||0)});return{period:period||"all",total_inr:R(L.reduce((t,x)=>t+(+x.amt||0),0)),by_category:Object.fromEntries(Object.entries(c).map(([k,v])=>[k,R(v)]))}}
};
const S=(d)=>({type:"STRING",description:d});
const PERP={type:"STRING",description:"today | yesterday | week | month | lastmonth | all",enum:PER};
const DECL=[
  {name:"get_profit",description:"Profit, order counts, volumes and average rates for a period.",parameters:{type:"OBJECT",properties:{period:PERP},required:["period"]}},
  {name:"get_orders",description:"List orders (newest first) with optional filters. Also gives count and total value.",parameters:{type:"OBJECT",properties:{period:PERP,side:{type:"STRING",enum:["BUY","SELL"]},status:{type:"STRING",enum:["Completed","Pending","Appeal","Cancelled"]},party:S("counterparty name"),limit:{type:"INTEGER"}}}},
  {name:"get_bank_balances",description:"Current balance of every bank and cash account.",parameters:{type:"OBJECT",properties:{}}},
  {name:"get_bank_limits",description:"Limit usage and freeze risk for every bank.",parameters:{type:"OBJECT",properties:{}}},
  {name:"get_party_dues",description:"What the user still owes to direct parties. Pass a name for one party, else all with a due.",parameters:{type:"OBJECT",properties:{name:S("party name, optional")}}},
  {name:"get_counterparty",description:"Record of one exchange counterparty (orders, cancels, volume).",parameters:{type:"OBJECT",properties:{name:S("counterparty name")},required:["name"]}},
  {name:"get_stock",description:"Coin stock left (USDT etc.).",parameters:{type:"OBJECT",properties:{}}},
  {name:"get_pending_orders",description:"Open orders (pending or in appeal) and how long they have been open.",parameters:{type:"OBJECT",properties:{}}},
  {name:"get_top_counterparties",description:"Top counterparties ranked by volume, orders or cancels.",parameters:{type:"OBJECT",properties:{n:{type:"INTEGER"},by:{type:"STRING",enum:["volume","orders","cancels"]}}}},
  {name:"get_cancellations_by_hour",description:"Orders and cancellations per hour of day (night = 12am-7am).",parameters:{type:"OBJECT",properties:{days:{type:"INTEGER"}}}},
  {name:"get_expenses",description:"Expenses total and by category for a period.",parameters:{type:"OBJECT",properties:{period:PERP},required:["period"]}}
];
function runTool(name,args){const f=IMPL[name];if(!f)return{error:"unknown tool"};try{return f(args||{})}catch(e){return{error:String(e.message||e)}}}
const lowerSchema=s=>{if(Array.isArray(s))return s.map(lowerSchema);if(s&&typeof s==="object"){const o={};for(const k in s)o[k]=k==="type"&&typeof s[k]==="string"?s[k].toLowerCase():lowerSchema(s[k]);return o}return s};

const CMD=/\b(becha|bech\s|kharida|kharid\s|bhej|bheja|diya|liya|paid|pay\s|add\s|entry|record\s+kar|likh|jod|set\s|change|block|transfer|remind|yaad\s*dila|bana\s*do|kar\s*do|karo)\b/;
function toolsOK(q){let v=null;try{v=brainVia()}catch(e){}if(!v||!(v.prov==="gemini"||v.prov==="anthropic"))return false;if(CMD.test(" "+String(q).toLowerCase()+" ")&&/\d/.test(q))return false;if(/^(add|set|change|transfer|remind)\b/i.test(q))return false;return true}
function system(){const n=(pref("owner")||"").split(" ")[0];return`You are Pex, the assistant inside ${typeof APP_NAME!=="undefined"?APP_NAME:"Pexai"}, an app for an Indian P2P crypto merchant (exchange P2P, direct deals, cash deals).${n?" The user is "+n+".":""} Today is ${new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}, ${new Date().toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"})}.
Rules: get every number from the tools, never guess or invent one. Call as many tools as you need. Answer short and plain, amounts as ₹ with Indian grouping. Reply in the language the user writes (Hinglish in Roman script if they do). You can only read data: if they want something recorded or changed, tell them to type it as a command like "500 usdt 93 pe becha Ravi ko". If no tool can answer, say so plainly. Do not give investment advice.`}

async function geminiLoop(c,turns,steps){
  let contents=turns.map(t=>({role:t.role==="assistant"?"model":"user",parts:[{text:t.content}]}));
  const models=[...new Set([c.model,"gemini-flash-latest","gemini-3.5-flash","gemini-3.5-flash-lite"].filter(Boolean))];let model=models[0];const results=[];
  for(let round=0;round<5;round++){
    let j=null,last=null;
    for(const m of models.slice(models.indexOf(model))){try{j=await postJSON("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(m)+":generateContent",{"x-goog-api-key":c.key},{systemInstruction:{parts:[{text:system()}]},contents,tools:[{functionDeclarations:DECL}]});model=m;if(aiCfg.model!==m&&c.auto){aiCfg.model=m;try{localStorage.setItem(AIK,JSON.stringify(aiCfg))}catch(e){}}break}
      catch(e){last=e;if(e.code==="bad_key"||e.code==="network"||!(e.code==="busy"||e.code==="rate_limited"||/not found|not supported|404|unknown|no longer|deprecat|INVALID_ARGUMENT/i.test(String(e.text||e.message))))throw e}}
    if(!j)throw last||aiErr("api","No Gemini model available.");
    const parts=((j.candidates||[])[0]?.content?.parts)||[];const calls=parts.filter(p=>p.functionCall);
    if(!calls.length)return{text:parts.map(p=>p.text||"").join("").trim(),results};
    contents.push({role:"model",parts});
    const resp=calls.map(p=>{const a=p.functionCall.args||{},r=runTool(p.functionCall.name,a);results.push(r);steps.push(p.functionCall.name+(Object.keys(a).length?" "+JSON.stringify(a):""));return{functionResponse:{name:p.functionCall.name,response:{result:r}}}});
    contents.push({role:"user",parts:resp})}
  throw aiErr("api","Too many steps.")}
async function claudeLoop(c,turns,steps){
  let msgs=turns.map(t=>({role:t.role,content:t.content}));const results=[];
  const tools=DECL.map(d=>({name:d.name,description:d.description,input_schema:lowerSchema(d.parameters)}));
  for(let round=0;round<5;round++){
    const j=await postJSON("https://api.anthropic.com/v1/messages",{"x-api-key":c.key,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},{model:c.model||PROV.anthropic.def,max_tokens:1200,system:system(),tools,messages:msgs});
    const blocks=j.content||[],uses=blocks.filter(b=>b.type==="tool_use");
    if(!uses.length)return{text:blocks.map(b=>b.text||"").join("").trim(),results};
    msgs.push({role:"assistant",content:blocks});
    msgs.push({role:"user",content:uses.map(u=>{const r=runTool(u.name,u.input||{});results.push(r);steps.push(u.name+(Object.keys(u.input||{}).length?" "+JSON.stringify(u.input):""));return{type:"tool_result",tool_use_id:u.id,content:JSON.stringify(r)}})})}
  throw aiErr("api","Too many steps.")}

// ---------- number self-check: every number in the answer must come from the data (or add up from it)
function flatNums(x,set){if(typeof x==="number"&&isFinite(x))set.add(Math.abs(x));else if(Array.isArray(x))x.forEach(v=>flatNums(v,set));else if(x&&typeof x==="object")Object.values(x).forEach(v=>flatNums(v,set))}
function unverified(text,results){const set=new Set();flatNums(results,set);const arr=[...set];const near=v=>arr.some(a=>Math.abs(a-v)<=Math.max(1,a*0.006));
  const sums=v=>{for(let i=0;i<arr.length;i++)for(let j=i;j<arr.length;j++){if(Math.abs(arr[i]+arr[j]-v)<=Math.max(1,v*0.006)||Math.abs(arr[i]-arr[j]-v)<=Math.max(1,v*0.006))return true}return false};
  const bad=[];String(text).replace(/₹\s*([\d,]+(?:\.\d+)?)|\b(\d[\d,]*(?:\.\d+)?)\s*(?:rs|rupaye|usdt)\b/gi,(m,a,b)=>{const v=+String(a||b).replace(/,/g,"");if(v>=100&&!near(v)&&(arr.length>40||!sums(v)))bad.push(m.trim());return m});
  const lk=String(text).match(/\b\d+(?:\.\d+)?\s*(?:lakh|lac|crore|cr)\b/gi)||[];lk.forEach(m=>{const n=parseFloat(m),v=/cr/i.test(m)?n*1e7:n*1e5;if(!near(v)&&!sums(v)&&!arr.some(a=>Math.abs(a-v)<=v*0.06))bad.push(m)});
  return[...new Set(bad)].slice(0,3)}

async function pexToolAsk(q,out){
  const v=brainVia();if(!v)return false;const steps=[];
  out.innerHTML=thinkHTML(T("Checking your data with "+aiName(),aiName()+" ke saath tumhara data check kar raha hoon"));
  const hist=aiHistory.slice(-4).filter(h=>typeof h.content==="string"&&h.content.length<600);while(hist.length&&hist[0].role!=="user")hist.shift();
  const turns=[...hist.map(h=>({role:h.role,content:h.content})),{role:"user",content:q}];
  const run=v.prov==="anthropic"?claudeLoop:geminiLoop;
  const res=await Promise.race([run(v,turns,steps),new Promise((_,rej)=>setTimeout(()=>rej(aiErr("timeout",aiName()+" took too long.")),30000))]);
  if(!res||!res.text)return false;
  out.textContent=res.text;
  const bad=res.results.length?unverified(res.text,res.results):[];
  if(!res.results.length){out.insertAdjacentHTML("beforeend",`<span class="labadge">Pex · ${aiName()}</span>`)}
  else{out.insertAdjacentHTML("beforeend",`<span class="labadge">Pex · ${T("checked your data","tumhara data check kiya")} (${res.results.length})</span>`);brShowThink(out,steps.map(s=>T("Looked up: ","Dekha: ")+s))}
  if(bad.length)out.insertAdjacentHTML("beforeend",`<div class="pxchk">⚠ ${esc(T("Number check: "+bad.join(", ")+" is not in your data. Double-check it.",bad.join(", ")+" tumhare data me nahi mila. Ek baar check kar lo."))}</div>`);
  try{brCount();LA.ctx.lastQ=q.toLowerCase();aiHistory.push({role:"user",content:q},{role:"assistant",content:res.text});brFeedback(out,null,q)}catch(e){}
  return true}
window.pexAddTool=(decl,fn)=>{if(!IMPL[decl.name]){DECL.push(decl);IMPL[decl.name]=fn}};
window.pexToolAsk=pexToolAsk;window.pexToolsOK=toolsOK;window.pexRunTool=runTool;window.pexUnverified=unverified;

// ---------- a wrong answer is remembered: next time Pex asks the AI (when online) instead of repeating it
const WK="p2p_pexwrong";const wnorm=q=>String(q).toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]/g," ").replace(/\s+/g," ").trim().slice(0,80);
function wrongSet(){try{return JSON.parse(localStorage.getItem(WK)||"[]")}catch(e){return[]}}
window.pexMarkWrong=q=>{try{const s=wrongSet(),k=wnorm(q);if(k&&!s.includes(k)){s.push(k);localStorage.setItem(WK,JSON.stringify(s.slice(-60)))}}catch(e){}};
window.pexWrong=q=>{try{return wrongSet().includes(wnorm(q))}catch(e){return false}};


// ---------- advice: suggestions only, Pex never acts on its own
function pxAdvice(){const A=[],now=Date.now();
  try{const {bal,mv}=balances(),use=limitUse();
    banks.filter(b=>b.type!=="Cash"&&b.status!=="frozen").forEach(b=>{const I=bankInsight(b,mv,bal[b.id]||0,use);if(I.lp>=80&&I.lp<100)A.push({t:T(`${b.name} ${I.lm==="ALL"?"total":I.lm} limit is ${Math.round(I.lp)}% used. Take new buy orders through another bank today.`,`${b.name} ka ${I.lm==="ALL"?"total":I.lm} limit ${Math.round(I.lp)}% use ho gaya. Aaj naye buy order dusre bank se lo.`),q:`${b.name} ka limit kitna bacha`,k:"s"})})}catch(e){}
  try{const a=now-14*864e5,N=orders.filter(o=>o.time>=a&&new Date(o.time).getHours()<7),c=N.filter(o=>o.status==="Cancelled").length;if(N.length>=5&&c/N.length>=.3)A.push({t:T(`${Math.round(c/N.length*100)}% of your orders between 12am and 7am got cancelled (last 14 days). Switch the ads off before sleeping.`,`Raat 12–7 baje ke ${Math.round(c/N.length*100)}% order cancel hue (pichle 14 din). Sone se pehle ads band kar do.`),q:"raat me kitne cancel hote hain",k:"s"})}catch(e){}
  try{const a=now-30*864e5,H={};orders.filter(o=>o.time>=a&&o.status==="Completed").forEach(o=>{const h=new Date(o.time).getHours();(H[h]=H[h]||[]).push(o)});const best=Object.entries(H).filter(([h,l])=>l.length>=3).map(([h,l])=>[+h,listProfit(l)/l.length,l.length]).sort((x,y)=>y[1]-x[1])[0];
    if(best&&best[1]>0){const h=best[0],f=x=>(x%12||12)+(x<12?"am":"pm");A.push({t:T(`Your best hour is around ${f(h)}–${f((h+1)%24)} (about ${inr(Math.round(best[1]))} profit per order). Keep ads active then.`,`Tumhara sabse acha time ${f(h)}–${f((h+1)%24)} ke aas paas hai (har order pe lagbhag ${inr(Math.round(best[1]))} profit). Tab ads chalu rakho.`),q:"kis time order zyada aate hain",k:"s"})}}catch(e){}
  try{const s=stats(orders.filter(o=>o.time>now-7*864e5&&o.status==="Completed"));if(s.b.avg&&s.s.avg&&s.s.avg<s.b.avg)A.push({t:T(`This week you sold at ₹${s.s.avg.toFixed(2)} but bought at ₹${s.b.avg.toFixed(2)}. Raise your sell ad or lower the buy ad.`,`Is hafte becha ₹${s.s.avg.toFixed(2)} pe aur kharida ₹${s.b.avg.toFixed(2)} pe. Sell ad ka rate badhao ya buy ad ka ghatao.`),q:"buy rate sell rate difference",k:"s"})}catch(e){}
  try{const d=parties.map(p=>[p.name,partyOwed(p.id)-partyPaid(p.id),pdues.filter(x=>x.party===p.id).sort((a,b)=>a.time-b.time)[0]]).filter(x=>x[1]>0.5&&x[2]&&now-x[2].time>7*864e5).sort((a,b)=>b[1]-a[1])[0];
    if(d)A.push({t:T(`${d[0]}'s ${inr(Math.round(d[1]))} is pending for over a week. Pay or ask for time.`,`${d[0]} ka ${inr(Math.round(d[1]))} hafte se zyada se baki hai. Payment kar do ya time le lo.`),q:`${d[0]} ko kitna dena hai`,k:"s"})}catch(e){}
  return A}
window.pexAdvice=pxAdvice;

// ---------- more offline rules (narrow; anything else falls through)
function pxRules(q0,out){
  const q=" "+String(q0).toLowerCase().replace(/\s+/g," ").trim()+" ";LA.hi=laHi(q);LA.keepHi=LA.hi;
  const done=t=>{try{return brDone(q0,out,t)}catch(e){out.textContent=t;return true}};
  if(CMD.test(q)&&/\d/.test(q))return false;
  const per=LA.period(q),pl=p=>PERW[p]||"total";
  // advice
  if(/\b(salah|sujhav|suggestion|suggestions|suggest|advice|tips?)\b/.test(q)&&!/\b(ad|rate)\b.*\b(lagau|lagao)\b/.test(q)){const A=pxAdvice();
    if(A.length)return done(T("My suggestions (only suggestions, you decide):","Mere sujhav (sirf sujhav, faisla tumhara):")+"\n"+A.map(x=>"• "+x.t).join("\n"));
    return done(T("Nothing stands out right now. Limits, cancels, rates and dues all look fine.","Abhi kuch khaas nahi dikha. Limit, cancel, rate aur baki sab theek lag raha hai."))}
  // one person: orders / cancels / volume
  const who=/\b(kitne|kitna|total|how many|record)\b/.test(q)&&/\b(order|orders|cancel|cancelled|volume|trade|deal)\b/.test(q)&&!/\b(dena|baki|baaki|sabse|top)\b/.test(q);
  if(who){const P=LA.trader(q);if(P){const c=cpOf(P.name);if(c){const per2=per&&per!=="all"?per:null;let L=orders.filter(o=>o.cp&&cpKey(o.cp)===cpKey(c.name));if(per2){const r=rangeOf(per2);L=L.filter(o=>inR(o,r))}
      const dn=L.filter(o=>o.status==="Completed"),cn=L.filter(o=>o.status==="Cancelled").length;
      return done(`${c.name}${per2?" · "+pl(per2):""}:\n• ${L.length} ${T("orders","order")} (${dn.length} ${T("done","poore")}, ${cn} ${T("cancelled","cancel")})\n• ${T("Volume","Volume")} ${rupee(dn.reduce((t,o)=>t+orderTotal(o),0))}`)}}}
  // expenses
  if(/\b(kharcha|kharch|expense|expenses|spend|spent)\b/.test(q)&&/\b(kitna|kitne|total|how much)\b/.test(q)&&!/\b(profit|kamaya|munafa)\b/.test(q)){const p=per||"month",r=rangeOf(p),e=IMPL.get_expenses({period:p});
    return done(`${T("Expenses","Kharcha")} · ${pl(p)}: ${rupee(e.total_inr)}`+(Object.keys(e.by_category).length?"\n"+Object.entries(e.by_category).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>`• ${k}: ${rupee(v)}`).join("\n"):""))}
  // which bank is used the most
  if(/\b(kaun sa|konsa|which)\b.*\bbank\b.*\b(zyada|jyada|most)\b.*\b(use|chala|chalta|hua|hota)\b/.test(q)){const u={};orders.filter(o=>o.status==="Completed").forEach(o=>(o.splits||[]).forEach(s=>{u[s.bank]=(u[s.bank]||0)+(+s.amt||0)}));
    const L=Object.entries(u).map(([id,v])=>[(allBanks.find(b=>b.id===id)||{}).name||id,v]).sort((a,b)=>b[1]-a[1]).slice(0,4);
    if(L.length)return done(T("Most used banks (by volume):","Sabse zyada use hue bank (volume):")+"\n"+L.map((x,i)=>`${i+1}. ${x[0]}: ${rupee(x[1])}`).join("\n"))}
  // average rate in a period
  if(/\b(avg|average|aurat|ausat)\b.*\b(buy|sell|kharid|bech|rate)\b|\b(buy|sell)\s*(rate|avg)\b.*\b(avg|average)\b/.test(q)&&!/\b(ad|lagau|lagao)\b/.test(q)){const p=per||(/\b7\b|\bsaat\b/.test(q)?"week":"week"),r=/\b(7|saat)\s*din\b|\blast 7\b/.test(q)?[Date.now()-7*864e5,Date.now()+1]:rangeOf(p),s=stats(orders.filter(o=>inR(o,r)&&o.status==="Completed"));
    if(s.b.avg||s.s.avg){const ws=/\bsell|bech/.test(q),wb=/\bbuy|kharid/.test(q);const lines=[];if((!ws||wb)&&s.b.avg)lines.push(`• ${T("Buy","Kharid")} ₹${s.b.avg.toFixed(2)}`);if((!wb||ws)&&s.s.avg)lines.push(`• ${T("Sell","Bech")} ₹${s.s.avg.toFixed(2)}`);return done(`${T("Average rate","Average rate")} · ${r[0]===rangeOf(p)[0]?pl(p):T("last 7 days","pichle 7 din")}:\n`+lines.join("\n"))}}
  // how many USDT sold / bought in a period
  m=q.match(/\b(kitne|kitna|how many|how much)\s*(usdt|coin|coins)\s*(becha|bech|kharida|kharid|sold|bought)\b/);
  if(m){const p=per||"today",r=rangeOf(p),s=stats(orders.filter(o=>inR(o,r)&&o.status==="Completed")),sold=/becha|bech|sold/.test(m[3]),b=sold?s.s:s.b;
    return done(`${pl(p)[0].toUpperCase()+pl(p).slice(1)}: ${sold?T("sold","becha"):T("bought","kharida")} ${fmt(b.q)} USDT${b.avg?` @ ₹${b.avg.toFixed(2)}`:""}`)}
  // since when is a party due
  var m=q.match(/\b(kitne din|kab se|since when)\b/);
  if(m){const P=LA.party(q);if(P){const dl=pdues.filter(x=>x.party===P.id).sort((a,b)=>a.time-b.time);const due=partyOwed(P.id)-partyPaid(P.id);
    if(due>0.5&&dl.length){const d=Math.floor((Date.now()-dl[0].time)/864e5);return done(`${P.name}: ${rupee(due)} ${T("due","baki")} · ${T("oldest entry","sabse purani entry")} ${d} ${T("days ago","din pehle")}`)}
    if(due<=0.5)return done(`${P.name}: ${T("nothing due","kuch baki nahi")} ✓`)}}
  // night cancellations pattern
  if(/\b(raat|night)\b.*\b(cancel|cancelled)\b.*\b(hote|hota|hue|kitne|zyada)\b|\b(cancel|cancelled)\b.*\b(raat|night)\b.*\b(hote|hota|kitne|zyada)\b/.test(q)&&!/\bkal raat\b/.test(q)){const c=IMPL.get_cancellations_by_hour({days:30});
    const totN=orders.filter(o=>o.time>Date.now()-30*864e5&&new Date(o.time).getHours()<7).length;
    return done(T(`Last 30 days: ${c.night_cancelled_12am_to_7am} of ${totN} night orders (12am–7am) were cancelled. All cancels: ${c.total_cancelled}.`,`Pichhle 30 din: raat (12–7am) ke ${totN} order me se ${c.night_cancelled_12am_to_7am} cancel hue. Kul cancel: ${c.total_cancelled}.`))}
  return false}

// ---------- follow-ups: "aur Amit ka?", "wahi kal ka", "aur is hafte"
function pxFollow(q0){const C=LA.ctx;if(!C||!C.lastQ)return null;const ql=String(q0).toLowerCase().trim().replace(/[?!.]+$/,"").replace(/\s+/g," ");if(ql.split(" ").length>6)return null;
  if(!/^(aur|and|or|wahi|vahi|same|ye bhi|yehi|isi ka|uska bhi|what about|how about)\b/.test(ql))return null;
  const P=LA.party(" "+ql+" "),Tr=LA.trader(" "+ql+" "),B=LA.bank(" "+ql+" "),ent=P||Tr||B,pr=LA.period(" "+ql+" ");let last=C.lastQ;
  if(ent){let sw=false;[C.party,C.trader,C.bank].filter(Boolean).forEach(o=>{if(!sw){const re=new RegExp(esc2(o),"i");if(re.test(last)){last=last.replace(re,ent.name);sw=true}}});return sw?last:ent.name+" ka record"}
  if(pr){const w=PERW[pr];const base=last.replace(/\b(aaj|kal|today|yesterday|is hafte|pichle hafte|is mahine|pichle mahine|hafte|mahine|week|month|total|ab tak)\b/g," ").replace(/\s+/g," ").trim();return w+" "+base}
  return null}

// ---------- one clear rule between "question" and "entry": a question never silently prepares an entry
const QSHAPE=/\?|\b(kitna|kitne|kitni|kya|kaun|kon|kab|kaise|kyu|kyun|batao|bata do|dikhao|dikha|how|what|which|when|why|show|avg|average|sabse|top|history|summary|report|list)\b/;
const TXN=/\b(becha|bech\s*diya|bechna|kharida|kharid\s*liya|kharidna|diya|liya|paid|pay|bheja|transfer|kiya|received|mila|aaye|aaya|add|jod|likh|entry|expense|kharcha\s*(hua|kiya)|udhaar|dena\s*hai\s*\d)\b/;
function guarded(q,out){const ql=" "+String(q).toLowerCase()+" ";
  if(!(QSHAPE.test(ql)&&!TXN.test(ql)))return base(q,out);
  const ac=actionCard,hl=aiHistory.length,cx=Object.assign({},LA.ctx),pn=LA.pend;let acted=false;
  actionCard=function(){acted=true};let ok=false;
  try{ok=base(q,out)}catch(e){console.error(e)}finally{actionCard=ac}
  if(acted){aiHistory.length=hl;Object.assign(LA.ctx,cx);LA.pend=pn;out.innerHTML="";return false}
  return ok}

// ---------- wrap laAnswer: follow-ups → new rules → old brain → self-check warnings
function warns(){const W=[];try{const {bal}=balances();allBanks.filter(b=>(bal[b.id]||0)<-0.5).slice(0,2).forEach(b=>W.push(T(`${b.name} shows a negative balance (${rupee(bal[b.id])}). An entry is probably missing.`,`${b.name} ka balance minus dikha raha hai (${rupee(bal[b.id])}). Koi entry chhoot gayi hogi.`)));
    const un=orders.filter(o=>o.status!=="Cancelled"&&!noBank(o)&&Math.abs(orderTotal(o)-allocated(o))>0.5).length;if(un)W.push(T(`${un} order${un>1?"s have":" has"} no bank assigned, so balances may be off.`,`${un} order ka bank assign nahi hua, isliye balance thoda alag ho sakta hai.`));
    const st=stockLeft();if((st.USDT||0)<-0.0001)W.push(T(`USDT stock is below zero (${fmt(st.USDT)}). Check the opening stock.`,`USDT stock zero se kam hai (${fmt(st.USDT)}). Opening stock check karo.`));
    parties.forEach(p=>{if(partyPaid(p.id)-partyOwed(p.id)>1)W.push(T(`${p.name}: paid ${rupee(partyPaid(p.id)-partyOwed(p.id))} more than owed.`,`${p.name}: dena se ${rupee(partyPaid(p.id)-partyOwed(p.id))} zyada pay ho gaya.`))})}catch(e){}return W.slice(0,3)}
const MONEYQ=/\b(balance|bank|paisa|profit|munafa|kamaya|stock|usdt kitna|bacha|dena|baki|baaki|hisab|hisaab|cash)\b/;
let base=null;
if(typeof laAnswer==="function"){base=laAnswer;laAnswer=function(q,out){
  let q2=q,note="";try{const f=pxFollow(q);if(f){q2=f;note=f}}catch(e){console.error(e)}
  let ok=false;try{ok=pxRules(q2,out)}catch(e){console.error(e)}
  if(!ok)ok=guarded(q2,out);
  if(ok&&out&&!out.dataset.pxc){out.dataset.pxc="1";
    try{if(note)out.insertAdjacentHTML("beforeend",`<div class="pxnote">↪ ${esc(note)}</div>`);
      if(MONEYQ.test(String(q2).toLowerCase())&&!/\b(entry|ready|taiyaar)\b/i.test(out.textContent.slice(0,80))){const W=warns();if(W.length)out.insertAdjacentHTML("beforeend",`<div class="pxchk">${W.map(w=>"⚠ "+esc(w)).join("<br>")}</div>`)}}catch(e){}}
  return ok}}

// ---------- proactive notes ("Needs your attention" list in the chat)
const bi0=typeof brInsights==="function"?brInsights:null;
if(bi0){brInsights=function(){const L=bi0();try{const nz=brSnz(),add=x=>{if(!nz[x.q]&&!L.some(y=>y.q===x.q))L.push(x)};
  const wk=Date.now()-7*864e5;const nc=orders.filter(o=>o.status==="Cancelled"&&o.time>=wk&&new Date(o.time).getHours()<7).length;if(nc>=3)add({t:T(`${nc} orders cancelled at night this week`,`Is hafte raat me ${nc} order cancel hue`),q:"raat me kitne cancel hote hain",k:"a"});
  const {bal}=balances();allBanks.filter(b=>(bal[b.id]||0)<-0.5).slice(0,1).forEach(b=>add({t:T(`${b.name} balance is negative`,`${b.name} ka balance minus hai`),q:"balance",k:"r"}));
  parties.forEach(p=>{const due=partyOwed(p.id)-partyPaid(p.id);if(due>0.5){const d=pdues.filter(x=>x.party===p.id).sort((a,b)=>a.time-b.time)[0];if(d&&Date.now()-d.time>7*864e5)add({t:T(`${p.name}: ${inr(Math.round(due))} due for over a week`,`${p.name}: ${inr(Math.round(due))} ek hafte se baki`),q:`${p.name} ko kitna dena hai`,k:"a"})}});pxAdvice().slice(0,2).forEach(add)}catch(e){}return L.slice(0,6)}}
})();
