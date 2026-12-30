// Naval opening orders are one volley across all ranks. Evaluate in simulation
// time, so pause, fast-forward and resize cannot separate arrowheads from hits.
const cap=n=>Math.max(0,Math.min(1,n));
const TAU=2*Math.PI;
function noise(i) {
  const n=Math.sin(i*11.783+8.37)*9304.719;
  return n-Math.floor(n);
}
function glow(c,x,y,r,hot,tint,intensity) {
  if(intensity<=0 || r<=0)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,hot);
  g.addColorStop(.32,tint);
  g.addColorStop(1,"rgba(0,0,0,0)");
  c.fillStyle=g;c.globalAlpha=cap(intensity);
  c.fillRect(x-r,y-r,r*2,r*2);
}

function arrow(c,t,seed,tx,ty,fire,s,w,h) {
  // Follow the tangent of the ballistic arc, including the trailing sparks.
  const spread=noise(seed), launch=.13*spread;
  const hit=.482+.081*noise(seed+11);
  if(t<launch || t>hit+.07)return;
  const p=cap((t-launch)/(hit-launch));
  const sx=-s*(30+140*noise(seed+2)),sy=h*(.34+.46*noise(seed+3));
  const ex=tx+(noise(seed+4)-.5)*s*84,ey=ty+(noise(seed+7)-.5)*s*42;
  const rise=Math.min(.44*h,(ex-sx)*(.19+noise(seed+5)*.22));
  const x=sx+(ex-sx)*p,y=sy+(ey-sy)*p-4*p*(1-p)*rise;
  if(x<0 || x>w+30*s)return;
  const alpha=cap((hit+.07-t)/.07),sz=s*(.62+.55*spread);
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(ey-sy+(8*p-4)*rise,ex-sx));
  c.scale(sz,sz);
  const trail=85+spread*105;
  const g=c.createLinearGradient(-trail,0,0,0);
  g.addColorStop(0,fire?"#ff420000":"#57cdf000");
  g.addColorStop(.68,fire?"#ff530078":"#9ce9ff5e");
  g.addColorStop(1,fire?"#fffcca":"#fffbea");
  c.globalAlpha=alpha;c.fillStyle=g;
  c.beginPath();c.moveTo(-trail,0);c.lineTo(-5,-2.8);c.lineTo(0,0);
  c.lineTo(-5,2.8);c.fill();
  c.fillStyle=fire?"#ffc13b":"#bbeeff";
  c.fillRect(-43,-.8,41,1.6);
  c.beginPath();c.moveTo(-32,0);c.lineTo(-42,-4);c.lineTo(-47,-4);
  c.lineTo(-42,0);c.lineTo(-47,4);c.lineTo(-42,4);c.fill();
  if(fire){
    glow(c,-5,0,16,"#fffde7","#ff6214c8",alpha*.9);
    c.fillStyle="#ffd480";c.globalAlpha=alpha;
    for(let k=0;k<4;k++)c.fillRect(-12-72*noise(seed+20+k),12*(noise(seed+30+k)-.5),3,1.1);
  }
  c.fillStyle="#ffffeb";
  c.beginPath();c.moveTo(2,0);c.lineTo(-9,3);c.lineTo(-7,0);c.lineTo(-9,-3);c.fill();
  c.restore();
}

function impact(c,q,i,x,y,fire,s){
  c.save();c.translate(x,y);c.scale(s,s);
  const fade=(1-q)**2;
  c.save();c.scale(1,.205);
  c.lineWidth=2+4*fade;
  c.globalAlpha=fade*.82;c.strokeStyle=fire?"#ffa639":"#b7edf2";
  c.beginPath();c.arc(0,0,22+95*Math.sqrt(q),0,TAU);c.stroke();
  glow(c,0,0,123,fire?"#ffbc38":"#a6ffff",fire?"#ff5006af":"#3ab9c496",fade);
  c.restore();
  glow(c,0,-22,78+q*28,"#fff4b4",fire?"#ff662c":"#79d5ef",1.18*fade);
  // Wind drags the flame tips sideways. Short, staggered tongues let the
  // formation remain legible beneath the blast and its damage numbers.
  if(fire){
    for(let k=0;k<10;k++){
      const r=noise(i*41+k),v=cap(q*1.22-r*.21);
      const sx=(r-.5)*81, offset=(noise(55+k+i)-.5)*24;
      const length=(34+79*noise(i*73+k+1))*Math.sin(Math.PI*Math.sqrt(v))*(1-v*.55);
      if(!length)continue;
      const shift=length*.36+offset;
      c.fillStyle=k%3===1?"#ffda60":"#ff6515";c.globalAlpha=(1-v)*.72;
      c.beginPath();c.moveTo(sx-10,-3);
      c.bezierCurveTo(sx-19,-length*.42,sx+shift+8,-length*.63,sx+shift,-length);
      c.bezierCurveTo(sx+shift*1.2,-length*.68,sx+6,-length*.48,sx+11,-4);c.fill();
    }
  }
  for(let k=0;k<24;k++){
    const seed=19*k+i*107,r=noise(seed),v=cap(q*1.16-r*.18);
    if(v===0||v===1)continue;
    const vx=196*(noise(seed+1)-.39),vy=-65-174*noise(seed+2);
    const px=vx*v,py=-12+vy*v+183*v*v;
    if(py>10)continue;
    c.strokeStyle=fire?(k%3?"#ffac45":"#ffefba"):"#cffaff";
    c.globalAlpha=(1-v)*.94;c.lineWidth=.8+1.9*r;
    c.beginPath();c.moveTo(px,py);c.lineTo(px-vx*.041,py-(vy+366*v)*.041);c.stroke();
  }
  c.restore();
}
export function paintSalvo(c,a,t,s,w,h){
  if(t<=0||t>=1)return;
  c.save();c.globalCompositeOperation="lighter";
  for(const [i,{u}] of a.targets.entries()){
    const x=u.x,y=u.y-15*s;
    for(let j=0;j<9;j++)arrow(c,t,137*i+29*j,x,y,a.fire,s,w,h);
    if(t>=.5)impact(c,(t-.5)*2,i,x,y,a.fire,s);
  }
  c.restore();
}
