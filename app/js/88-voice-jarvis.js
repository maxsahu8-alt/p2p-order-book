// Voice screen: a Jarvis-style reactor drawn around the mic. Rings turn, bars move, and the colour and speed follow the state
// (listening, thinking, speaking). It runs only while the voice screen is open, at about 30 frames a second.
(function(){
const S={idle:{hue:[190,100,56],spin:.18,amp:.08,glow:.35},listen:{hue:[190,100,56],spin:.45,amp:.5,glow:.75},think:{hue:[200,100,58],spin:2.4,amp:.15,glow:.6},speak:{hue:[188,100,58],spin:.7,amp:.85,glow:.95}};
const SPH=(()=>{const n=96,o=[],ga=Math.PI*(3-Math.sqrt(5));for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),th=i*ga;o.push([Math.cos(th)*r,y,Math.sin(th)*r])}return o})();
const DP=(()=>{const o=[],rows=74;for(let r=1;r<rows;r++){const ph=Math.PI*r/rows,sn=Math.sin(ph),n=Math.max(8,Math.round(156*sn));for(let k=0;k<n;k++){const th=k/n*Math.PI*2+(r%2?Math.PI/n:0);o.push([Math.cos(th)*sn,Math.cos(ph),Math.sin(th)*sn,th,ph])}}return o})();
const RING=(()=>{const o=[];for(let k=0;k<560;k++){const th=k/560*Math.PI*2;o.push([Math.cos(th),0,Math.sin(th),th,Math.PI/2])}return o})();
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
    
    // Pex: an open bowl of crisp dots seen from inside. Far wall = dim dot lattice; the lip folds over in a bright wavy crease and flares into pleated radial dashes.
    {const stn=box.dataset.st,lvl=stn==="speak"?.45+.55*Math.abs(Math.sin(t*5.7)*Math.sin(t*2.1+1)):stn==="listen"?.35+.3*Math.abs(Math.sin(t*4.3)*Math.sin(t*1.7)):stn==="think"?.3:.14;
      cur.lv=lerp(cur.lv||0,lvl,Math.min(1,dt*8));const amp=.06+cur.lv*cur.amp*.12,R=64,flare=.16+cur.lv*cur.amp*.2,sp=stn==="think"?1.2:stn==="speak"?.5:.28;
      const ay=t*sp*.35,ax=.3+.06*Math.sin(t*.4),cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax),tt=t*(stn==="think"?2.4:1.5);
      const B=[],D=[];for(let i=0;i<24;i++)B.push([]);for(let i=0;i<8;i++)D.push([]);
      const wv=(th,ph)=>Math.sin(3*th+tt+ph*2)*.34+Math.sin(5*th-tt*1.3-ph*3)*.26+Math.sin(8*th+tt*.7+ph*5)*.17+Math.sin(ph*13-tt*1.8+th)*.1+Math.sin(2*th+ph*1.2-tt*.8)*.13;
      const proj=(q,rr)=>{const x=q[0]*rr,y=q[1]*rr,z=q[2]*rr,x1=x*cy+z*sy,z1=-x*sy+z*cy;return[c+x1*R,c+(y*cx-z1*sx)*R,y*sx+z1*cx]};
      for(let i=0;i<DP.length;i++){const q=DP[i],zb=q[1]*sx+(-q[0]*sy+q[2]*cy)*cx;if(zb>.4)continue;const w=wv(q[3],q[4]);
        if(zb<-.03){const p=proj(q,1+amp*w*(1+zb*zb*2)),rm=Math.pow(1-Math.abs(p[2]),3),al=Math.min(7,Math.floor((.5+.2*(1-p[2])/2+.5*rm)*(.7+.3*cur.glow)*8));B[al*3+(rm>.3?1:0)].push(p[0],p[1])}
        else{if(zb>.3||i%2)continue;const u=zb+.03,pl=1+.7*Math.sin(q[3]*7+tt*1.2+q[4]*3),p=proj(q,1+amp*w+flare*u*pl*.9),dx=p[0]-c,dy=p[1]-c,l=Math.hypot(dx,dy)||1,len=1+u*2.6*pl,al=Math.min(7,Math.floor((.6+.35*(1-u/.35))*(.7+.3*cur.glow)*8));D[al].push(p[0],p[1],p[0]+dx/l*len,p[1]+dy/l*len)}}
      for(let i=0;i<RING.length;i++){const q=RING[i],rr=1+amp*wv(q[3],q[4])*1.3+.03*Math.sin(q[3]*6-tt*1.7);B[23].push(c+Math.cos(q[3])*rr*R,c+Math.sin(q[3])*rr*R)}
      const SZ=[.62,.88,1.1];
      for(let k=0;k<24;k++){const L=B[k];if(!L.length)continue;const al=(k/3|0)/7,r=SZ[k%3];
        if(al>.6){g.fillStyle=`hsla(${cur.h},100%,62%,.1)`;g.beginPath();for(let i=0;i<L.length;i+=2){g.moveTo(L[i]+r*2.4,L[i+1]);g.arc(L[i],L[i+1],r*2.4,0,6.2832)}g.fill()}
        g.fillStyle=`hsla(${cur.h},${cur.s}%,${50+al*22}%,${.2+.8*al})`;g.beginPath();for(let i=0;i<L.length;i+=2){g.moveTo(L[i]+r,L[i+1]);g.arc(L[i],L[i+1],r,0,6.2832)}g.fill()}
      g.lineCap="round";g.lineWidth=.8;for(let k=0;k<8;k++){const L=D[k];if(!L.length)continue;const al=k/7;g.strokeStyle=`hsla(${cur.h},100%,${52+al*20}%,${.3+.7*al})`;g.beginPath();for(let i=0;i<L.length;i+=4){g.moveTo(L[i],L[i+1]);g.lineTo(L[i+2],L[i+3])}g.stroke()}}
    if(calm){cancelAnimationFrame(raf);raf=0}}
  raf=requestAnimationFrame(frame);
  if(calm)frame(0)}
if(typeof voiceMode==="function"){const _vm=voiceMode;voiceMode=async function(){const r=_vm.apply(this,arguments);try{const b=document.querySelector("#vaBox");if(b)start(b)}catch(e){console.error(e)}return r}}
window.vaJarvis=start})();
