// Voice screen: a Jarvis-style reactor drawn around the mic. Rings turn, bars move, and the colour and speed follow the state
// (listening, thinking, speaking). It runs only while the voice screen is open, at about 30 frames a second.
(function(){
const S={idle:{hue:[170,60,52],spin:.18,amp:.08,glow:.35},listen:{hue:[160,80,52],spin:.45,amp:.5,glow:.75},think:{hue:[200,90,58],spin:2.4,amp:.15,glow:.6},speak:{hue:[172,85,60],spin:.7,amp:.85,glow:.95}};
const SPH=(()=>{const n=96,o=[],ga=Math.PI*(3-Math.sqrt(5));for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),th=i*ga;o.push([Math.cos(th)*r,y,Math.sin(th)*r])}return o})();
const NB=SPH.map((a,i)=>SPH.map((b,j)=>[j,(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2]).filter(x=>x[0]!==i).sort((u,v)=>u[1]-v[1]).slice(0,3).map(x=>x[0]));
function start(box){const orb=box.querySelector(".vaorb");if(!orb||orb.querySelector(".vajv"))return;
  orb.insertAdjacentHTML("beforeend",'<span class="vhl" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="vhr" aria-hidden="true"><b>PEX</b><em id="vhrS">STANDBY</em></span>');
  const cv=document.createElement("canvas");cv.className="vajv";orb.insertBefore(cv,orb.firstChild);
  const dpr=Math.min(4,Math.max(2,window.devicePixelRatio||1)),W=176,g=cv.getContext("2d");let csz=0;
  function fit(){const z=Math.round(cv.clientWidth||W);if(z===csz)return;csz=z;cv.width=cv.height=Math.round(z*dpr);g.setTransform(cv.width/W,0,0,cv.width/W,0,0)}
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
    const gr=g.createRadialGradient(c,c,18,c,c,c);gr.addColorStop(0,col(.38*cur.glow));gr.addColorStop(.55,col(.12*cur.glow));gr.addColorStop(1,col(0));g.fillStyle=gr;g.fillRect(0,0,W,W);
    // outer ring with ticks
    g.save();g.translate(c,c);g.rotate(ang);g.strokeStyle=col(.55);g.lineWidth=1;g.beginPath();g.arc(0,0,82,0,Math.PI*2);g.stroke();
    for(let i=0;i<72;i++){const a=i/72*Math.PI*2,l=i%6===0?7:3.5;g.strokeStyle=col(i%6===0?.8:.38);g.lineWidth=i%6===0?1.4:1;g.beginPath();g.moveTo(Math.cos(a)*82,Math.sin(a)*82);g.lineTo(Math.cos(a)*(82-l),Math.sin(a)*(82-l));g.stroke()}g.restore();
    // three bright arcs turning the other way
    g.save();g.translate(c,c);g.rotate(ang2);g.lineCap="round";g.lineWidth=3;g.strokeStyle=col(.9);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3;g.beginPath();g.arc(0,0,68,a,a+Math.PI*.42);g.stroke()}
    g.restore();
    // living voice ring: three soft, glowing waves that swell with the voice (calm when idle, big when Pex speaks)
    {const stn0=box.dataset.st,lvl=stn0==="speak"?.55+.45*Math.abs(Math.sin(t*6.1)*Math.sin(t*2.3+1)):stn0==="listen"?.4+.35*Math.abs(Math.sin(t*4.7)*Math.sin(t*1.9)):stn0==="think"?.25:.12;
      cur.lv=lerp(cur.lv||0,lvl,Math.min(1,dt*9));const amp=2+cur.lv*cur.amp*15;
      g.save();g.translate(c,c);g.globalCompositeOperation="lighter";
      for(let l=0;l<3;l++){const hh=cur.h+[0,28,-34][l],sp=[1.3,-1.8,2.3][l];g.beginPath();
        for(let i=0;i<=96;i++){const a=i/96*Math.PI*2,r=55+amp*(.5*Math.sin(3*a+t*sp+l*2.1)+.3*Math.sin(5*a-t*sp*1.4+l)+.2*Math.sin(2*a+t*.8+l*4));const x=Math.cos(a)*r,y=Math.sin(a)*r;i?g.lineTo(x,y):g.moveTo(x,y)}
        g.closePath();g.fillStyle=`hsla(${hh},${cur.s}%,${cur.l}%,${.05+.04*cur.glow})`;g.fill();g.strokeStyle=`hsla(${hh},${cur.s}%,${cur.l+10}%,${.5+.25*cur.lv})`;g.lineWidth=1.5;g.shadowColor=`hsla(${hh},90%,60%,.9)`;g.shadowBlur=6;g.stroke();g.shadowBlur=0}
      g.restore()}
    // Pex core: a sphere of points that turns, breathes, links up while thinking and ripples while speaking
    const stn=box.dataset.st,R=40,P=[];const ay=t*(stn==="think"?1.5:stn==="speak"?.7:.4),ax=.42,cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax);
    const br=stn==="listen"?1+.07*Math.sin(t*2.4):stn==="speak"?1:1+.02*Math.sin(t*1.2);
    for(let i=0;i<SPH.length;i++){const q=SPH[i];let rr=br;if(stn==="speak")rr+=cur.amp*.16*Math.sin(t*9+q[1]*7+q[0]*3);else if(stn==="listen")rr+=.025*Math.sin(t*5+i);
      let x=q[0]*rr,y=q[1]*rr,z=q[2]*rr;const x1=x*cy+z*sy,z1=-x*sy+z*cy,y2=y*cx-z1*sx,z2=y*sx+z1*cx;P[i]=[c+x1*R,c+y2*R,z2]}
    if(stn==="think"){g.lineWidth=.8;for(let i=0;i<SPH.length;i++){const q=P[i],pulse=(Math.sin(t*4-SPH[i][1]*5)+1)/2;for(const j of NB[i]){if(j<i)continue;const o=P[j],d=(q[2]+o[2])/2;g.strokeStyle=col(.1+.35*((d+1)/2)+.3*pulse*((d+1)/2));g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(o[0],o[1]);g.stroke()}}}
    P.map((p,i)=>[p,i]).sort((u,v)=>u[0][2]-v[0][2]).forEach(([p,i])=>{const d=(p[2]+1)/2,ring=stn==="think"?Math.max(0,Math.sin(t*4-SPH[i][1]*5)):0;g.fillStyle=col(.25+.7*d+.2*ring);g.beginPath();g.arc(p[0],p[1],.8+1.5*d+ring*.8,0,Math.PI*2);g.fill()});
    // three small satellites on tilted orbits, with fading trails
    for(let k=0;k<3;k++){const sp=[.9,-.65,1.25][k]*(1+cur.spin*.35),tilt=[.5,-.9,1.3][k],rx=[74,70,78][k],ry=[22,30,16][k];
      for(let j=10;j>=0;j--){const a=t*sp+k*2.1-j*.07,x0=Math.cos(a)*rx,y0=Math.sin(a)*ry,x=c+x0*Math.cos(tilt)-y0*Math.sin(tilt),y=c+x0*Math.sin(tilt)+y0*Math.cos(tilt);g.fillStyle=col(j===0?.95:.5*(1-j/11));g.beginPath();g.arc(x,y,j===0?2.1:1.2*(1-j/14),0,Math.PI*2);g.fill()}}
    // thin ring around the core
    g.strokeStyle=col(.3);g.lineWidth=1;g.beginPath();g.arc(c,c,R+8,0,Math.PI*2);g.stroke();
    if(calm){cancelAnimationFrame(raf);raf=0}}
  raf=requestAnimationFrame(frame);
  if(calm)frame(0)}
if(typeof voiceMode==="function"){const _vm=voiceMode;voiceMode=async function(){const r=_vm.apply(this,arguments);try{const b=document.querySelector("#vaBox");if(b)start(b)}catch(e){console.error(e)}return r}}
window.vaJarvis=start})();
