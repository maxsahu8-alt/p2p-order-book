// ================= FIND DUPLICATE ORDERS (Settings > Data): the same exchange order saved twice
const dsKey=(a,b)=>[a.id,b.id].sort().join("|");
const dsIgnored=()=>{try{return new Set(JSON.parse(pref("dupIgnore")||"[]"))}catch(e){return new Set()}};
function dsOneOff(a,b){const x=normRef(a),y=normRef(b);if(x.length!==y.length||x.length<10)return false;let d=0;for(let i=0;i<x.length&&d<2;i++)if(x[i]!==y[i])d++;return d===1}
function dsFind(){const L=orders.filter(o=>o&&o.id&&!o.deleted),out=[],seen=new Set(),ign=dsIgnored();
  const add=(a,b,why,lvl)=>{const k=dsKey(a,b);if(seen.has(k)||ign.has(k))return;seen.add(k);out.push({a,b,why,lvl})};
  const byEx=new Map(),byU=new Map();
  L.forEach(o=>{const e=normRef(exIdOf(o));if(e.length>=8){if(!byEx.has(e))byEx.set(e,[]);byEx.get(e).push(o)}
    const u=normRef(o.utr);if(u.length>=8&&o.status!=="Cancelled"){if(!byU.has(u))byU.set(u,[]);byU.get(u).push(o)}});
  byEx.forEach(m=>{for(let i=0;i<m.length;i++)for(let j=i+1;j<m.length;j++)add(m[i],m[j],"Same exchange order ID",3)});
  byU.forEach(m=>{for(let i=0;i<m.length;i++)for(let j=i+1;j<m.length;j++)add(m[i],m[j],"Same UTR",2)});
  const A=L.filter(o=>o.status!=="Cancelled").sort((p,q)=>(p.time||0)-(q.time||0));
  for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){const a=A[i],b=A[j];if((b.time||0)-(a.time||0)>30*60e3)break;
    if(a.side!==b.side||a.coin!==b.coin)continue;if(Math.abs(orderTotal(a)-orderTotal(b))>1||Math.abs((+a.qty||0)-(+b.qty||0))>0.02)continue;
    const ea=normRef(exIdOf(a)),eb=normRef(exIdOf(b));
    if(ea&&eb&&ea!==eb&&!dsOneOff(ea,eb))continue;
    add(a,b,ea&&eb?"Exchange order ID differs by one character":"Same amount, quantity and time, one has no order ID",1)}
  return out.sort((p,q)=>q.lvl-p.lvl).slice(0,60)}
const dsRich=o=>(o.splits||[]).length*3+(o.utr?2:0)+(exIdOf(o)?2:0)+(o.shots||[]).length+(o.proofs||[]).length+(o.status==="Completed"?1:0);
function dsMerge(keep,drop){const patch={};
  ["utr","txnId","exId","vpa","payAt","nk","payer","tds","tdsQ","tdsSrc","fee","pv","cp"].forEach(f=>{if((keep[f]==null||keep[f]==="")&&drop[f]!=null&&drop[f]!=="")patch[f]=drop[f]});
  const sh=[...new Set([...(keep.shots||[]),...(drop.shots||[])])];if(sh.length>(keep.shots||[]).length)patch.shots=sh;
  const pr=[...(keep.proofs||[])];(drop.proofs||[]).forEach(x=>{if(!pr.some(y=>JSON.stringify(y)===JSON.stringify(x)))pr.push(x)});if(pr.length>(keep.proofs||[]).length)patch.proofs=pr;
  if(!(keep.splits||[]).length&&(drop.splits||[]).length)patch.splits=drop.splits;
  return patch}
const dsSplitSum=o=>(o.splits||[]).reduce((t,x)=>t+(+x.amt||0),0);
function dsLine(o){const e=exIdOf(o);return`<div class="dsrow"><b>${esc(o.side)} ${esc(fmtQ(o.qty))} ${esc(o.coin||"")}</b> · ${esc(inr(orderTotal(o)))}<br><small>${esc(o.cp||"No name")} · ${esc(new Date(o.time).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))} · ${esc(o.status||"")}<br>ID ${e?esc(String(e).slice(0,6)+"…"+String(e).slice(-6)):"none"} · UTR ${o.utr?esc(String(o.utr).slice(-6)):"none"} · ${(o.splits||[]).length} bank part${(o.splits||[]).length===1?"":"s"} · ${(o.shots||[]).length} screenshot${(o.shots||[]).length===1?"":"s"}</small></div>`}
let dsLast=null;
function dsDraw(){const out=document.getElementById("dupScanOut");if(!out)return;const L=dsFind();
  out.innerHTML=(dsLast?`<div class="dsdone">Merged one pair. <button type="button" class="mini ghost" data-ds="undo">UNDO MERGE</button></div>`:"")+
  (L.length?L.map((d,i)=>{const [a,b]=dsRich(d.b)>dsRich(d.a)?[d.b,d.a]:[d.a,d.b];const both=(a.splits||[]).length&&(b.splits||[]).length;
    return`<div class="dscard" data-i="${i}"><div class="dswhy">${esc(d.why)}${d.lvl<3?" · check before merging":""}</div>${dsLine(a)}<div class="dsmid">and</div>${dsLine(b)}
    <div class="row2"><button type="button" class="mini" data-ds="merge" data-k="${esc(a.id)}" data-d="${esc(b.id)}">KEEP THE FIRST, MERGE THE SECOND IN</button><button type="button" class="mini ghost" data-ds="notdup" data-k="${esc(a.id)}" data-d="${esc(b.id)}">NOT A DUPLICATE</button></div>
    ${both?`<small class="dswarn">Both have bank parts. The removed one's ${esc(inr(dsSplitSum(b)))} is dropped, so your bank balance changes by that amount (it was counted twice).</small>`:""}</div>`}).join(""):`<p class="note">No duplicate orders found.</p>`)}
async function dsClick(e){const btn=e.target.closest("[data-ds]");if(!btn)return;const a=btn.dataset.ds;
  if(a==="notdup"){const A=orders.find(o=>o.id===btn.dataset.k),B=orders.find(o=>o.id===btn.dataset.d);if(A&&B){const s=dsIgnored();s.add(dsKey(A,B));setPref("dupIgnore",JSON.stringify([...s]))}dsDraw();return}
  if(a==="undo"){const ch=dsLast||[];for(const c of [...ch].reverse()){try{if(c.prev)await putRec(c.prev);else await delRec(c.id)}catch(er){}}dsLast=null;riskCache=null;dsDraw();toast("Merge undone");return}
  if(a==="merge"){if(btn.dataset.c!=="1"){btn.dataset.c="1";btn.textContent="TAP AGAIN TO MERGE";setTimeout(()=>{if(btn.isConnected){btn.dataset.c="";btn.textContent="KEEP THE FIRST, MERGE THE SECOND IN"}},3500);return}
    const keep=orders.find(o=>o.id===btn.dataset.k),drop=orders.find(o=>o.id===btn.dataset.d);if(!keep||!drop){dsDraw();return}
    btn.disabled=true;__track=[];try{const patch=dsMerge(keep,drop);if(Object.keys(patch).length)await patchRec(keep.id,patch);if(!__track.some(t=>t.id===drop.id))__track.push({id:drop.id,prev:__snap(drop.id)});await delRec(drop.id);await auditLog(keep,"merge_duplicate",{from:drop.id,fromExId:exIdOf(drop)||"",fromUtr:drop.utr||""})}catch(er){toast("Could not merge")}
    dsLast=__track;__track=null;riskCache=null;dsDraw();toast("Merged")}}
document.addEventListener("click",e=>{if(e.target.closest("#dupScanBtn")){dsLast=null;dsDraw();document.getElementById("dupScanOut").scrollIntoView({block:"nearest"});return}if(e.target.closest("#dupScanOut"))dsClick(e)});
