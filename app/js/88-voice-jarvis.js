// Voice screen: a Jarvis-style reactor drawn around the mic. Rings turn, bars move, and the colour and speed follow the state
// (listening, thinking, speaking). It runs only while the voice screen is open, at about 30 frames a second.
(function(){
const S={idle:{hue:[170,60,52],spin:.18,amp:.08,glow:.35},listen:{hue:[160,80,52],spin:.45,amp:.5,glow:.75},think:{hue:[200,90,58],spin:2.4,amp:.15,glow:.6},speak:{hue:[172,85,60],spin:.7,amp:.85,glow:.95}};
function start(box){const orb=box.querySelector(".vaorb");if(!orb||orb.querySelector(".vajv"))return;
  const core=orb.querySelector(".vcore");if(core&&!core.querySelector(".rbt"))core.insertAdjacentHTML("beforeend",'<span class="rbt" aria-hidden="true"><i class="ant"></i><span class="vis"><i class="re l"></i><i class="re r"></i><b class="rs"></b></span></span>');
  const cv=document.createElement("canvas");cv.className="vajv";orb.insertBefore(cv,orb.firstChild);
  const dpr=Math.min(2,window.devicePixelRatio||1),W=176;cv.width=cv.height=W*dpr;const g=cv.getContext("2d");g.scale(dpr,dpr);
  const calm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches,N=56,cur={h:170,s:60,l:52,spin:.18,amp:.08,glow:.35},bars=new Array(N).fill(.1);
  let t=0,last=0,ang=0,ang2=0,raf=0;
  const lerp=(a,b,k)=>a+(b-a)*k;
  function frame(ts){if(!document.body.contains(box)){return}raf=requestAnimationFrame(frame);if(ts-last<33)return;const dt=Math.min(.08,(ts-last)/1000||.033);last=ts;t+=dt;
    const st=S[box.dataset.st]||S.idle,k=Math.min(1,dt*5);cur.h=lerp(cur.h,st.hue[0],k);cur.s=lerp(cur.s,st.hue[1],k);cur.l=lerp(cur.l,st.hue[2],k);cur.spin=lerp(cur.spin,st.spin,k);cur.amp=lerp(cur.amp,st.amp,k);cur.glow=lerp(cur.glow,st.glow,k);
    ang+=cur.spin*dt;ang2-=cur.spin*dt*1.6;const c=W/2,col=a=>`hsla(${cur.h},${cur.s}%,${cur.l}%,${a})`;
    g.clearRect(0,0,W,W);
    // glow behind the core
    const gr=g.createRadialGradient(c,c,18,c,c,c);gr.addColorStop(0,col(.38*cur.glow));gr.addColorStop(.55,col(.12*cur.glow));gr.addColorStop(1,col(0));g.fillStyle=gr;g.fillRect(0,0,W,W);
    // outer ring with ticks
    g.save();g.translate(c,c);g.rotate(ang);g.strokeStyle=col(.55);g.lineWidth=1;g.beginPath();g.arc(0,0,82,0,Math.PI*2);g.stroke();
    for(let i=0;i<72;i++){const a=i/72*Math.PI*2,l=i%6===0?7:3.5;g.strokeStyle=col(i%6===0?.8:.38);g.lineWidth=i%6===0?1.4:1;g.beginPath();g.moveTo(Math.cos(a)*82,Math.sin(a)*82);g.lineTo(Math.cos(a)*(82-l),Math.sin(a)*(82-l));g.stroke()}g.restore();
    // three bright arcs turning the other way
    g.save();g.translate(c,c);g.rotate(ang2);g.lineCap="round";g.lineWidth=3;g.strokeStyle=col(.9);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3;g.beginPath();g.arc(0,0,68,a,a+Math.PI*.42);g.stroke()}
    g.lineWidth=1;g.strokeStyle=col(.5);g.setLineDash([2,5]);g.beginPath();g.arc(0,0,60,0,Math.PI*2);g.stroke();g.setLineDash([]);g.restore();
    // bars around the core: follow the state
    g.save();g.translate(c,c);g.lineCap="round";g.lineWidth=2.2;
    for(let i=0;i<N;i++){const a=i/N*Math.PI*2-Math.PI/2;let tgt;
      if(box.dataset.st==="think"){const d=((ang*1.7-a)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);tgt=Math.max(.06,1-d/1.4)*.9}
      else{const n=Math.sin(t*5.2+i*.9)*.5+Math.sin(t*3.1+i*1.7)*.5;tgt=cur.amp*(.45+.55*(n*.5+.5))+.04}
      bars[i]=lerp(bars[i],tgt,.35);const r0=40,r1=r0+4+bars[i]*15;g.strokeStyle=col(.35+bars[i]*.6);g.beginPath();g.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);g.lineTo(Math.cos(a)*r1,Math.sin(a)*r1);g.stroke()}
    g.restore();
    if(calm){cancelAnimationFrame(raf);raf=0}}
  raf=requestAnimationFrame(frame);
  if(calm)frame(0)}
if(typeof voiceMode==="function"){const _vm=voiceMode;voiceMode=async function(){const r=_vm.apply(this,arguments);try{const b=document.querySelector("#vaBox");if(b)start(b)}catch(e){console.error(e)}return r}}
window.vaJarvis=start})();
