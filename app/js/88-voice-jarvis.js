// Voice screen: a Jarvis-style reactor drawn around the mic. Rings turn, bars move, and the colour and speed follow the state
// (listening, thinking, speaking). It runs only while the voice screen is open, at about 30 frames a second.
(function(){
const S={idle:{hue:[190,100,56],spin:.18,amp:.08,glow:.35},listen:{hue:[190,100,56],spin:.45,amp:.5,glow:.75},think:{hue:[200,100,58],spin:2.4,amp:.15,glow:.6},speak:{hue:[188,100,58],spin:.7,amp:.85,glow:.95}};
const SPH=(()=>{const n=96,o=[],ga=Math.PI*(3-Math.sqrt(5));for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),th=i*ga;o.push([Math.cos(th)*r,y,Math.sin(th)*r])}return o})();
const DP=(()=>{const o=[],rows=74;for(let r=1;r<rows;r++){const ph=Math.PI*r/rows,sn=Math.sin(ph),n=Math.max(8,Math.round(156*sn));for(let k=0;k<n;k++){const th=k/n*Math.PI*2+(r%2?Math.PI/n:0);o.push([Math.cos(th)*sn,Math.cos(ph),Math.sin(th)*sn,th,ph])}}return o})();
const NB=SPH.map((a,i)=>SPH.map((b,j)=>[j,(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2]).filter(x=>x[0]!==i).sort((u,v)=>u[1]-v[1]).slice(0,3).map(x=>x[0]));
function start(box){const orb=box.querySelector(".vaorb");if(!orb||orb.querySelector(".vajv"))return;
  orb.insertAdjacentHTML("beforeend",'<span class="vhl" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="vhr" aria-hidden="true"><b>PEX</b><em id="vhrS">STANDBY</em></span>');
  const cv=document.createElement("canvas");cv.className="vajv";orb.insertBefore(cv,orb.firstChild);
  const dpr=Math.min(4,Math.max(3,window.devicePixelRatio||1)),W=176,g=cv.getContext("2d");let csz=0;
  function fit(){const z=Math.round(cv.clientWidth||W);if(z===csz)return;csz=z;cv.width=cv.height=2048;g.setTransform(2048/W,0,0,2048/W,0,0)} // 2K canvas
  // soft drifting dots over the whole screen
  const bg=document.createElement("canvas");bg.className="vabg";const card=box.querySelector(".vacard")||box;card.insertBefore(bg,card.firstChild);const bx=bg.getContext("2d"),DOTS=Array.from({length:46},()=>({x:Math.random(),y:Math.random(),r:.6+Math.random()*1.6,v:.01+Math.random()*.03,a:.15+Math.random()*.45}));let bw=0,bh=0;
  function fitBg(){const w=Math.round(bg.clientWidth),h=Math.round(bg.clientHeight);if(w===bw&&h===bh)return;bw=w;bh=h;bg.width=Math.round(w*dpr);bg.height=Math.round(h*dpr);bx.setTransform(dpr,0,0,dpr,0,0)}
  const calm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches,cur={h:170,s:60,l:52,spin:.18,amp:.08,glow:.35};
  let t=0,last=0,ang=0,ang2=0,raf=0;
  const lerp=(a,b,k)=>a+(b-a)*k;
  function frame(ts){if(!document.body.contains(box)){return}raf=requestAnimationFrame(frame);if(ts-last<33)return;const dt=Math.min(.08,(ts-last)/1000||.033);last=ts;t+=dt;
    {const e=box.querySelector('#vhrS');const w={idle:'STANDBY',listen:'LISTENING',think:'PROCESSING',speak:'SPEAKING'}[box.dataset.st]||'STANDBY';if(e&&e.textContent!==w)e.textContent=w}
    const st=S[box.dataset.st]||S.idle,k=Math.min(1,dt*5);cur.h=lerp(cur.h,st.hue[0],k);cur.s=lerp(cur.s,st.hue[1],k);cur.l=lerp(cur.l,st.hue[2],k);cur.spin=lerp(cur.spin,st.spin,k);cur.amp=lerp(cur.amp,st.amp,k);cur.glow=lerp(cur.glow,st.glow,k);
    fit();fitBg();
    ang+=cur.spin*dt;ang2-=cur.spin*dt*1.6;const c=W/2,col=a=>`hsla(${cur.h},${cur.s}%,${cur.l}%,${a})`;
    g.clearRect(0,0,W,W);
    bx.clearRect(0,0,bw,bh);DOTS.forEach(d=>{d.y-=d.v*dt*(1+cur.spin*.6);if(d.y<-.02){d.y=1.02;d.x=Math.random()}bx.fillStyle=`hsla(${cur.h},${cur.s}%,${cur.l+8}%,${d.a*(.5+.5*cur.glow)})`;bx.beginPath();bx.arc(d.x*bw,d.y*bh,d.r,0,Math.PI*2);bx.fill()});
    // glow behind the core
    
    // Pex: a hollow bowl of ~7000 crisp round dots on a ring grid. The rim ruffles into layered ribbons that swell with the voice.
    {const stn=box.dataset.st,lvl=stn==="speak"?.45+.55*Math.abs(Math.sin(t*5.7)*Math.sin(t*2.1+1)):stn==="listen"?.35+.3*Math.abs(Math.sin(t*4.3)*Math.sin(t*1.7)):stn==="think"?.3:.14;
      cur.lv=lerp(cur.lv||0,lvl,Math.min(1,dt*8));const amp=.07+cur.lv*cur.amp*.15,R=70,sp=stn==="think"?1.2:stn==="speak"?.5:.28;
      const ay=t*sp*.4,ax=.34+.05*Math.sin(t*.4),cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax),tt=t*(stn==="think"?2.4:1.5);
      const B=[];for(let i=0;i<24;i++)B.push([]);
      for(let i=0;i<DP.length;i++){const q=DP[i],th=q[3],ph=q[4];
        // where this dot sits before it ripples: the open bowl shows the far wall and the near rim only
        const zb=q[1]*sx+(-q[0]*sy+q[2]*cy)*cx;if(zb>.42)continue;const rb=1-Math.abs(zb),fl=1+1.3*rb*rb;
        const w=Math.sin(3*th+tt+ph*2)*.34+Math.sin(5*th-tt*1.3-ph*3)*.26+Math.sin(8*th+tt*.7+ph*5)*.17+Math.sin(ph*13-tt*1.8+th)*.1+Math.sin(2*th+ph*1.2-tt*.8)*.13,rr=1+amp*w*fl;
        const x=q[0]*rr,y=q[1]*rr,z=q[2]*rr,x1=x*cy+z*sy,z1=-x*sy+z*cy,y2=y*cx-z1*sx,z2=y*sx+z1*cx;
        const rim=1-Math.abs(z2),rm=rim*rim*rim,a=(.5+.18*(1-z2)/2+.6*rm)*(.65+.35*cur.glow),al=Math.min(7,Math.max(0,Math.floor(a*8))),sz=rm>.5?2:rm>.15?1:0;
        B[al*3+sz].push(c+x1*R,c+y2*R)}
      const SZ=[.55,.8,1.15];
      for(let k=0;k<24;k++){const L=B[k];if(!L.length)continue;const al=(k/3|0)/7,r=SZ[k%3];
        g.fillStyle=`hsla(${cur.h},${cur.s}%,${52+al*20}%,${.18+.82*al})`;g.beginPath();for(let i=0;i<L.length;i+=2){g.moveTo(L[i]+r,L[i+1]);g.arc(L[i],L[i+1],r,0,6.2832)}g.fill()}}
    if(calm){cancelAnimationFrame(raf);raf=0}}
  raf=requestAnimationFrame(frame);
  if(calm)frame(0)}
if(typeof voiceMode==="function"){const _vm=voiceMode;voiceMode=async function(){const r=_vm.apply(this,arguments);try{const b=document.querySelector("#vaBox");if(b)start(b)}catch(e){console.error(e)}return r}}
window.vaJarvis=start})();
