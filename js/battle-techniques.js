// Per-turn choreography. Use the recorded source, targets and clock exclusively.
// Both armies use the same right-facing coordinates in this module. The mirror
// around the caster's feet keeps a long cut or a missile on its actual target.
import { glow, streak, crescent, sparks, fire, thunder, usable } from "./battle-paint.js?v=47f978d959d2";
import { emblem } from "./battle-ink.js?v=47f978d959d2";

const {PI,cos,sin,abs,hypot,atan2}=Math, tau=2*PI;
const unit=n=>Math.max(0,Math.min(1,n));
const seg=(a,b,p)=>unit((p-a)/(b-a));
const bell=t=>t>=1||t<=0?0:sin(PI*t);
const smooth=t=>t*t*(3-2*t), out=t=>1-(1-t)**3;
const rand=i=>{const v=Math.sin(i*37.833+1.5)*40573.869;return v-Math.floor(v)};
const crestFont='"Kaiti TC","KaiTi","STXingkai","Noto Serif SC",serif';
function stroke(c,pts,width,col,closed=false) {
  c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
  if(closed)c.closePath();
  c.lineWidth=width;c.strokeStyle=col;c.lineJoin="round";c.lineCap="round";c.stroke();
}
function fill(c,pts,col) {
  c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
  c.closePath();c.fillStyle=col;c.fill();
}
function arc(c,x,y,r,squash,tilt,w,col,from=0,to=tau){
  if(!(r>0) || !(squash>0))return;
  c.beginPath();c.ellipse(x,y,r,r*squash,tilt,from,to);
  c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function flash(c,x,y,r,col,alpha=1) {
  if(alpha<=0)return;
  c.save();c.translate(x,y);c.globalAlpha*=unit(alpha);
  glow(c,0,0,r*1.24,col,.8);
  c.globalCompositeOperation="lighter";
  for(let i=0;i<8;i++){
    c.rotate(PI/4);
    streak(c,0,0,r*(i%2?.47:i===1||i===5?1.4:1.04),0,r*(i%2?.055:.09),i%2?col:"#fff8d7");
  }
  glow(c,0,0,r*.47,"#fff9cb");c.restore();
}
// Continuous ribbon: the tail closes along its own normals instead of drawing
// a polyline of circular glows. Width and colour change along the arc.
function trail(c,path,t,tail,width,inks) {
  const a=Math.max(0,t-tail),b=Math.min(1,t);
  if(a>=b)return;
  const points=[];
  for(let j=0;j<=18;j++){
    const q=j/18, time=a+q*(b-a);
    const [x,y]=path(time),[nx,ny]=path(time+.001);
    const vx=nx-x,vy=ny-y;
    const m=(q**.62)*width/(hypot(vx,vy)||1);
    points.push([x,y,-vy*m,vx*m]);
  }
  for(const [k,col] of [[1.42,inks[0]+"36"],[.74,inks[0]+"bd"],[.23,inks[1]]]){
    c.beginPath();
    for(const [x,y,vx,vy] of points)c.lineTo(x+vx*k,y+vy*k);
    for(let j=points.length-1;j>=0;j--){
      const [x,y,vx,vy]=points[j];c.lineTo(x-vx*k,y-vy*k);
    }
    c.fillStyle=col;c.fill();
  }
}
function rosette(c,x,y,r,t,inks,n=8,flat=.47) {
  if(r<=1)return;
  c.save();c.translate(x,y);c.scale(1,flat);c.rotate(t);
  const [col,hi,deep]=inks;
  for(let i=0;i<n;i++){
    c.rotate(tau/n);
    const d=i%2?.707:1;
    fill(c,[[-r*.13,0],[0,-r*d],[r*.15,0],[0,r*.06]],i%2?col+"75":col+"ba");
    fill(c,[[0,-r*d],[r*.15,0],[0,r*.06]],i%2?hi:deep+"cf");
  }
  c.restore();
}
function seal(c,x,y,r,t,inks,kind="star",flat=.39) {
  if(r<2)return;
  const [col,hi,deep]=inks;
  c.save();c.translate(x,y);c.scale(1,flat);c.rotate(t);
  c.fillStyle=deep+"74";c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  c.strokeStyle=col;
  for(const n of [1,.92,.63,.565])arc(c,0,0,r*n,1,0,n===1?3:1.75,n===1?hi:col);
  for(let i=0;i<8;i++){
    c.rotate(PI/4);
    if(kind==="trigrams"){
      for(let k=0;k<3;k++){
        const yy=-(.70+.075*k)*r;
        c.fillStyle=hi;
        if(i&(1<<k)){c.fillRect(-r*.17,yy,r*.34,r*.04)}
        else{for(let j of [-.17,.035])c.fillRect(r*j,yy,r*.135,r*.04)}
      }
    }else{
      fill(c,[[-r*.068,-.78*r],[0,-r*.93],[r*.068,-.78*r],[0,-r*.63]],i%2?col:hi);
      stroke(c,[[0,-r*.93],[r*.1,-r*.74],[r*.3,-r*.74]],2,col);
    }
  }
  if(kind==="trigrams"){
    c.fillStyle=hi;c.beginPath();c.arc(0,0,r*.46,0,tau);c.fill();
    const m=r*.46;
    c.fillStyle=deep;c.beginPath();c.arc(0,0,m,-PI/2,PI/2);c.arc(0,m/2,m/2,PI/2,1.5*PI);c.arc(0,-m/2,m/2,PI/2,-PI/2,true);c.fill();
    for(const sign of [-1,1]){c.fillStyle=sign===1?hi:deep;c.beginPath();c.arc(0,sign*m/2,m*.11,0,tau);c.fill()}
  }else rosette(c,0,0,r*.65,-t*1.7,inks,8,1);
  c.restore();
}
function pennant(c,x,y,s,q,inks,name,dir=1){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.15+q*.27);
  stroke(c,[[0,-126],[0,0]],4,"#553425");
  stroke(c,[[-1,-126],[-1,0]],1.35,inks[1]);
  streak(c,0,-111,0,-27,5,inks[1]);
  const ripple=8*sin(10*q+x*.21);
  fill(c,[[2,-115],[58+ripple,-119],[51,-93],[64-ripple,-62],[2,-52]],inks[2]);
  stroke(c,[[3,-112],[54+ripple,-116],[47,-93],[58-ripple,-65],[3,-56]],2,inks[0]);
  c.fillStyle=inks[1];c.font="900 36px "+crestFont;c.textAlign="center";c.textBaseline="middle";c.translate(26,-84);c.scale(dir,1);c.fillText(name[0],0,0,43);
  c.restore();
}
function boat(c,x,y,s,q,inks) {
  c.save();c.translate(x,y);c.rotate(.05*sin(21*q+x*.01));c.scale(s,s);
  const [col,hi,deep]=inks;
  const wood=c.createLinearGradient(0,-21,0,5);wood.addColorStop(0,"#c5833d");wood.addColorStop(.5,"#582011");wood.addColorStop(1,"#1b1411");
  fill(c,[[-70,-23],[-24,-14],[39,-17],[79,-36],[55,1],[-49,2]],wood);
  stroke(c,[[-70,-23],[-24,-14],[39,-17],[79,-36]],3,hi);
  for(let i=-1;i<=1;i++){
    const dx=i*35,dy=i?-77:-107;
    stroke(c,[[dx,-15],[dx,dy]],3,"#43211b");
    fill(c,[[dx,dy],[dx+15,dy+4],[dx,dy+9]],col);
    const left=dx-22,top=dy+12;
    fill(c,[[dx,top],[left,top+8],[left-9,-27],[dx+8,-24],[dx+5,(top-24)/2]],i?deep:col);
    for(let j=0;j<5;j++){
      const t=j/5,yy=top+6+(-31-top)*t;
      stroke(c,[[left-t*9,yy+1],[dx+6,yy-3]],2,hi);
    }
  }
  for(let i=0;i<8;i++)stroke(c,[[i*12-42,-10],[i*12-53+sin(16*q)*9,12]],2.5,"#ffc379");
  for(let j=0;j<4;j++){
    const q2=(q*4+.24*j)%1;
    streak(c,58+q2*26,1-q2*6,-110-q2*101,7,2+q2*2,"#edfaff");
  }
  c.restore();
}
function constellation(c,x,y,r,t,inks) {
  const star=[[-1,-.52],[-.58,-.43],[-.4,-.07],[-.12,.1],[.34,.12],[.51,.58],[-.097,.47],[-.12,.1]];
  c.save();c.translate(x,y);c.rotate(t*.28-.14);
  const path=star.slice(0,1+Math.ceil(t*7)).map(([u,v])=>[u*r,v*r]);
  if(path.length>1)stroke(c,path,2.4,inks[1]);
  for(const [u,v] of path)flash(c,u,v,r*.16,inks[0]);
  c.restore();
}
function chime(c,x,y,size,t,inks){
  c.save();c.translate(x,y);c.rotate(sin(t*13)*.33);c.scale(size,size);
  c.beginPath();c.arc(0,-18,5,0,tau);c.strokeStyle=inks[1];c.lineWidth=2;c.stroke();
  c.beginPath();c.arc(0,-6,11,PI,2*PI);c.lineTo(16,10);c.lineTo(-16,10);c.closePath();
  c.fillStyle=inks[2];c.fill();c.stroke();
  arc(c,0,9,16,.23,0,3,inks[0]);flash(c,3,11,7,inks[0]);c.restore();
}
function chainLine(c,ax,ay,bx,by,sag,t,inks){
  const n=Math.max(3,Math.min(20,Math.round(hypot(bx-ax,by-ay)/13)));
  const m=hypot(bx-ax,by-ay)/n*.71;
  for(let i=0;i<n;i++){
    const q=i/n, x=ax+q*(bx-ax),y=ay+q*(by-ay)+sag*sin(PI*q);
    const r=atan2(by-ay+sag*PI*cos(PI*q),bx-ax);
    arc(c,x,y,m,i%2?.24:.57,r,5,inks[2]);arc(c,x,y,m,i%2?.24:.57,r,2,inks[i%2]);
  }
}
function spray(c,x,y,r,t,inks,n,style) {
  const [col,hi,deep]=inks;
  c.save();
  for(let i=0;i<n;i++){
    const k=seg(rand(i)*.21,.68+rand(i+1)*.35,t); if(k===0 || k===1)continue;
    const a=(i*2.4-.6), v=(.6+.61*rand(i+72))*r, d=1-(1-k)**2;
    const drift=style==="petals" || style==="feathers" || style==="dew";
    const xx=x+cos(a)*v*d+(drift?sin(k*7+i)*19:0);
    const yy=y+(sin(a)*.72-.87)*v*d+k*k*v*(drift?.82:1.58);
    const b=rand(i*7+1)*.6+.52;
    c.save();c.translate(xx,yy);c.rotate(a+k*(i%2?5:-7));c.scale(b,b);
    c.globalAlpha*=1-seg(.63,1,k);
    if(style==="petals"){
      c.fillStyle=i%2?"#ffe4ea":col;
      c.beginPath();c.moveTo(0,-11);c.bezierCurveTo(-13,-3,-8,8,0,9);c.bezierCurveTo(5,6,11,-6,0,-11);c.fill();
      streak(c,0,7,-1,-14,1.1,"#d76f91");
    }else if(style==="feathers"){
      fill(c,[[0,-27],[6,-17],[3,-8],[6,-12],[5,2],[0,16],[-5,4],[-2,-5],[-6,-2],[-4,-17]],i%2?hi:col);
      stroke(c,[[0,-19],[0,20]],1.4,deep);
    }else if(style==="dew"){
      glow(c,0,0,10,col);arc(c,0,0,3.6,1.4,0,2,hi);
    }else{
      fill(c,[[0,-10],[12,-3],[8,7],[-8,10],[-10,-3]],deep);
      fill(c,[[0,-10],[12,-3],[-4,1],[-10,-3]],i%2?col:"#d6a880");
    }
    c.restore();
  }
  c.restore();
}


// A painting supplies the material detail. Wet foam, lightning, smoke,
// blades, sparks and calligraphy remain independent moving layers around it.
function motif(c,art,n,x,y,w,tilt=0,flip=1,alpha=1) {
  if(!usable(art.omens))return false;
  if(w<=1||alpha<=0)return true;
  const tile=(art.omens.naturalWidth||art.omens.width)/4;
  const pad=2.8;
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(flip,1);c.globalAlpha*=unit(alpha);
  c.drawImage(art.omens,tile*(n%4)+pad,tile*(n>>2)+pad,tile-2*pad,tile-2*pad,-w*.5,-w*.5,w,w);
  c.restore();
  return true;
}
// Recurring symbols are built in local space so their perspective and travel
// are the same at phone and desktop resolution.
function moon(c,x,y,r,t,inks,black=false) {
  const [col,hi,deep]=inks;
  c.save();c.translate(x,y);c.rotate(-.88+t*.62);
  glow(c,0,0,r*1.9,col,.61);
  c.beginPath();c.arc(0,0,r,0,tau);
  c.fillStyle=black?"#150f24":deep+"db";c.fill();
  c.clip();
  const b=r*(black?.13:.62);
  c.beginPath();c.arc(0,0,r,0,tau);c.moveTo(r+b,0);c.arc(b,0,r,0,tau,true);
  c.fillStyle=hi;c.fill("evenodd");
  arc(c,0,0,r*.986,1,0,3,col);c.restore();
}
function fortress(c,x,y,r,t,inks) {
  const [col,hi,deep]=inks;
  c.save();c.translate(x,y);c.scale(r/90,r/90);
  for(let i=-2;i<=2;i++) {
    const q=out(seg(.06*abs(i),.45+.065*abs(i),t));if(!q)continue;
    const dx=i*37,dy=17-4*i*i;
    const h=(i===0?104: i%2===0?83:57)*q;
    c.save();c.translate(dx,dy);c.globalAlpha*=q*.89;
    fill(c,[[-19,0],[-17,-h],[14,-h],[20,0]],deep);
    fill(c,[[-19,0],[-17,-h],[-9,-h],[-13,0]],col+"84");
    stroke(c,[[-19,0],[-17,-h],[14,-h],[20,0]],1.6,col);
    for(let j=0;j<3;j++)stroke(c,[[-16,-h*.26*(j+1)],[15,-h*.26*(j+1)]],1,col+"7e");
    if(i%2===0){
      fill(c,[[-26,-h+3],[0,-h-15*q],[26,-h+3]],deep);
      stroke(c,[[-27,-h-2],[-19,-h],[0,-h-15*q],[19,-h],[27,-h-2]],3,hi);
      for(let k=-1;k<=1;k++)streak(c,k*8,-h+9,0,h*.31,1.8,hi);
    }else for(let k=-1;k<=1;k++)stroke(c,[[k*12-5,-h],[k*12-5,-h-6],[k*12,-h-6],[k*12,-h]],2,hi);
    c.restore();
  }
  c.restore();
}
function scroll(c,x,y,t,inks,title,dir) {
  const [col,hi,deep]=inks;
  c.save();c.translate(x,y);c.scale(dir,1);c.rotate(-.09+.145*t);
  const w=5+123*out(seg(0,.35,t))*(1-smooth(seg(.61,1,t)));
  const paper=c.createLinearGradient(-w,0,w,0);
  for(const [n,k] of [[0,"#8c5030"],[.18,"#fff0c6"],[.62,"#fff8dd"],[1,"#dbaa63"]])paper.addColorStop(n,k);
  c.fillStyle=paper;c.fillRect(-w,-41,w*2,82);
  for(let i of [-1,1]){
    const a=i*w;
    stroke(c,[[-w,36*i],[w,36*i]],3,deep);
    stroke(c,[[a,-52],[a,52]],11,"#492214");
    stroke(c,[[a-1.5,-46],[a-1.5,46]],3,hi);
    for(let j of [-1,1])streak(c,a,49*j,0,12*j,5,col);
  }
  c.beginPath();c.rect(-w+4,-34,Math.max(1,w*2-8),68);c.clip();
  c.fillStyle=deep;c.font="900 48px "+crestFont;c.textAlign="center";c.textBaseline="middle";
  c.fillText(title,0,3,209);c.restore();
}
function wave(c,x,y,r,t,inks) {
  const [col,hi,deep]=inks;
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  for(let i=0;i<3;i++){
    c.save();c.translate(-29*i,i*6);c.scale(1,1-i*.22);
    c.beginPath();c.moveTo(-103,12);c.bezierCurveTo(-30,-2,-44,-96,45,-102);
    c.bezierCurveTo(88,-108,96,-64,62,-47);c.bezierCurveTo(51,-91,19,-21,65,6);
    c.quadraticCurveTo(-15,28,-103,12);c.fillStyle=i===1?deep:col+"bd";c.fill();
    c.strokeStyle=hi;c.lineWidth=3;c.stroke();
    for(let j=0;j<6;j++){
      const k=(t*1.6+rand(i*9+j))%1;
      streak(c,30+k*71,-100-sin(PI*k)*33+j*2,k*11,14*k-9,3*(1-k),hi);
    }
    c.restore();
  }
  c.restore();
}
function radiate(c,x,y,r,t,inks,flat=.39,n=3){
  for(let i=0;i<n;i++){
    const q=seg(i*.12,.74+i*.12,t);if(q<=0||q>=1)continue;
    c.save();c.globalAlpha*=bell(q)**.64;
    arc(c,x,y,r*out(q),flat,0,10-7*q,inks[0]+"ad");
    arc(c,x,y,r*out(q),flat,0,3-2*q,inks[1]);
    c.restore();
  }
}
function thorn(c,x,y,r,tilt,inks,metal=false){
  if(r<=1)return;
  const [col,hi,deep]=inks;
  c.save();c.translate(x,y);c.rotate(tilt);
  const w=r*(metal?.108:.168);
  fill(c,[[-w,0],[-w,-r*.54],[0,-r],[w,-r*.6],[w,0]],deep);
  fill(c,[[0,0],[-w,-r*.54],[0,-r],[w,-r*.6]],col);
  fill(c,[[0,0],[0,-r],[w,-r*.6]],hi);
  stroke(c,[[-w,0],[-w,-r*.54],[0,-r],[w,-r*.6],[w,0]],1.3,hi);
  if(metal) stroke(c,[[-w*1.4,-r*.49],[w*1.4,-r*.49]],3,"#ae7331");
  c.restore();
}
function bough(c,x,y,r,i,t,inks,bamboo) {
  const [col,hi,deep]=inks;
  const dir=i>0?1:-1;
  const path=q=>[x+q*dir*19+sin(q*7+i)*7,y-q*r];
  const max=out(seg(abs(i)*.04,.54+abs(i)*.06,t));
  if(!max)return;
  c.save();c.translate(x,y);c.rotate(.15*i);c.translate(-x,-y);
  const top=path(max);
  if(bamboo){
    stroke(c,[[x,y],top],10,deep);stroke(c,[[x+3,y],[top[0]+3,top[1]]],3,col);
    for(let j=1;j<=5;j++){
      const q=j*.18;if(q>max)break;
      const xx=x+(top[0]-x)*q/max, yy=y-r*q;
      stroke(c,[[xx-5,yy],[xx+5,yy]],2.6,hi);
      const f=(j%2?1:-1)*dir;
      for(const h of [17,35])fill(c,[[xx,yy],[xx+f*11,yy-15],[xx+f*h,yy-19],[xx+f*10,yy-6]],col);
    }
  }else{
    const pts=Array.from({length:16},(_,k)=>path(max*k/15));
    stroke(c,pts,12,deep);stroke(c,pts,3,col);
    for(let j=1;j<=3;j++){
      const [a,b]=path(j*max/4);
      streak(c,a,b,(j%2?dir:-dir)*23,-25,4,col);
    }
  }
  c.restore();
}

// At p=.5 the writing hand and the simulated record meet. The second part of
// a charge and successive cuts start at the previous contact point.
function journey(c,art,a,X,Y,p,dir) {
  const {card,follow}=a, {route,inks}=card;
  const [col,hi,deep]=inks;
  const t=seg(.07,.50,p), u=smooth(t), low=Math.min(Y,0);
  const metal=card.art==="relics" && card.tile<12;
  const ins=(x,y,diam,angle=0,flip=1,alpha=1)=>emblem(c,art,card,x,y,diam,angle,flip,alpha);
  function send(path,time,size,tail=.35,width=8,alpha=1,spin=0) {
    if(time<=0||time>1.4)return;
    trail(c,path,time,tail,width,inks);
    if(size===0)return;
    const v=unit(time),[x,y]=path(v),[b,d]=path(v+.002);
    const direction=atan2(d-y,b-x);
    const rot=metal?direction+PI/4:Math.sin(direction)*.33;
    const fade=seg(0,.13,time)*(1-seg(1,1.17,time));
    const r=size*(.74+.26*v);
    glow(c,x,y,r*.61,col,alpha*fade*.52);
    ins(x,y,r,rot+spin,metal||b>x?1:-1,fade*alpha);
  }
  const line=q=>[q*X,q*Y];
  const lob=q=>[q*X,q*Y-sin(PI*q)*104];
  const wind=q=>[q*X,q*Y+sin(tau*q)*58];
  const angle=atan2(Y,X);
  if(follow){
    const flip=a.order%2?-1:1;
    const arcBack=q=>[X-5-108*cos(PI*q),Y+flip*69*sin(tau*q)];
    const v=seg(.1,.8,p);
    send(arcBack,v,metal?125:90,.47,13,.9,metal?PI*v:0);
    crescent(c,X-25,Y,130,(p-.26)/.59,1,flip<0,col);
    return;
  }
  switch(route) {
    case "seven": { // Six after-images draw the eye into the seventh point.
      for(let i=0;i<7;i++) {
        const j=(i===6?0:(i%2?1:-1)*(3-(i>>1)));
        const v=(p-.02-i*.033)/(.43-i*.014);
        const path=q=>[q*X+abs(j)*7*sin(PI*q),q*Y+sin(PI*q)*j*44+(1-q)*j*13];
        send(path,v,j?93:181,.39,j?5:12,j?.69:1);
      }
      break;
    }
    case "vault": {
      const path=q=>[q*X+29*sin(PI*q),Y*q-168*sin(PI*q)];
      for(let i=3;i>=0;i--) {
        const v=Math.max(0,t-i*.041),[x,y]=path(v);
        ins(x,y,i?150:208,metal?-.67+2.48*v:.47*(2*v-1),1,i?.16:1);
      }
      trail(c,path,t,.54,16,inks);
      crescent(c,X-34,Y-28,143,(p-.354)/.36,1,false,col);
      break;
    }
    case "roar": {
      const v=out(seg(0,.39,p));
      const size=207*v;
      glow(c,48,-66,115*v,col,.54);
      ins(48,-35-44*v,size,-.13+.18*t);
      for(let i=0;i<4;i++){
        const q=seg(.11+i*.063,.49+i*.043,p);
        if(!q || q>=1)continue;
        const [x,y]=line(q);
        c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=bell(q)**.6;
        for(let j=0;j<2;j++)arc(c,0,0,37+q*72,.34,PI/2,9-j*6,j?hi:col,-PI*.795,-.205*PI);
        c.restore();
      }
      break;
    }
    case "bulwark": {
      seal(c,0,36,104*out(t),p*.49,inks,"star");
      for(let i=-2;i<=2;i++){
        const v=out(seg(.026*abs(i),.40+.026*abs(i),p));
        if(!v)continue;
        const x=i*42,y=46-abs(i)*5-95*v,r=44*v;
        fill(c,[[x-20,y],[x,y-12],[x+20,y],[x+17,y+r],[x,y+r+17],[x-17,y+r]],deep+"bf");
        stroke(c,[[x-20,y],[x,y-12],[x+20,y],[x+17,y+r],[x,y+r+17],[x-17,y+r]],2,hi,true);
        rosette(c,x,y+18,r*.4,.14,inks,4,1);
      }
      ins(0,-43-39*u,152*out(t),-.05);
      break;
    }
    case "ambush": {
      const path=q=>[q*X+sin(q*PI)*41,q*Y+sin(q*PI)*41];
      moon(c,X-36,Y-80,88*out(seg(0,.36,p)),t,inks,true);
      for(let i=0;i<6;i++){
        const b=rand(i)*68;
        const x=(X+100)*t-i*33;
        streak(c,x,Y*t-b+19,-97,-10,i%2?3:7,i%2?hi:deep);
      }
      send(path,t,166,.46,13);
      crescent(c,X,Y,118,(p-.36)/.35,-1,true,col);break;
    }
    case "pincer": {
      for(const j of [-1,1]){
        const path=q=>[X-155*cos(PI*q/2)*j,Y-189*(1-q)+j*18*sin(q*PI)];
        send(path,t,135,.55,10);
        crescent(c,X,Y,108,(p-.35)/.35,j,false,col);
      }
      break;
    }
    case "volley": {
      for(let i=0;i<9;i++){
        const h=62+abs(i-4)*26;
        const path=q=>[q*X+(i-4)*16*q,q*Y-h*4*q*(1-q)+i*5-18];
        send(path,(p-.04-i*.018)/(.45-.014*i),i===4?124:53,.30,i===4?8:3,.94);
      }
      break;
    }
    case "stampede": {
      for(const j of [-1,1,0]){
        const v=seg(.02+abs(j)*.085,.5+abs(j)*.1,p);
        const x=v*X-35*abs(j),y=v*Y+42*j-25;
        if(card.finish==="banners" && j)pennant(c,x-19,y+29,.96,t,inks,card.name,dir);
        else ins(x,y-abs(sin(tau*v*2.5))*16,j?121:170,metal?.78*PI*v:.072*sin(30*v),1,j?.78:1);
        for(let k=0;k<4;k++){
          const q=(v*3+k*.25)%1;
          glow(c,x-100*q,y+45-q*15,16+37*q,col,(1-q)*.67);
        }
      }
      break;
    }
    case "flank": {
      for(const j of [-1,1]){
        const path=q=>[X*(q+.29*sin(PI*q)),Y*q+j*121*sin(PI*q)];
        const [x,y]=path(t);
        if(card.finish==="banners")pennant(c,x,y,.86,t,inks,card.name,dir);
        else if(card.finish==="inferno")fire(c,x,y+27,57,.33+.24*sin(tau*t));
        send(path,t,113,.47,10);
      }
      break;
    }
    case "plunge": {
      const v=seg(.10,.5,p);
      const path=q=>[X-135*(1-q),Y-239*(1-q*q)];
      const [x,y]=path(v);
      if(p<.25)seal(c,X,Y+34,78*t,4*t,inks);
      send(path,v,176,.5,12);
      for(let i=-2;i<=2;i++)streak(c,x+i*21,y+8, -51,-113,3,col);
      break;
    }
    case "tempest": {
      seal(c,X,Y+35,141*out(t),-p*2.2,inks,"trigrams");
      const path=q=>[X*q+51*sin(tau*q),Y*q-136*sin(PI*q)];
      send(path,t,201,.64,18);
      for(let i=-1;i<=1;i++)thunder(c,X+i*69,Y+9,.72,(p-.295-.069*abs(i))/.33);
      break;
    }
    case "battery": {
      for(const i of [-1,0,1]){
        const q=seg(.093*abs(i)+.03,.32,p);
        const x=24+i*18,y=i*29-14;
        rosette(c,x,y,34*q,t*5,inks,12,1);
        arc(c,x,y,24*q,1,0,4,hi);
        const path=v=>[v*X+x*(1-v),Y*v+y];
        send(path,(p-.185-i*.036)/.303,i?101:150,.54,7);
      }
      break;
    }
    case "coil": {
      const v=seg(.05,.5,p);
      for(const j of [-1,1]){
        const path=q=>[q*X+13*cos(5*PI*q),q*Y-j*sin(q*PI*5)*(56-32*q)-27];
        send(path,v,j===1?163:0,.68,j===1?13:6);
      }
      for(let i=0;i<4;i++){
        const k=seg(.25+i*.031,.54,p);
        arc(c,X,Y+27-31*i,62*k,.31,.21*sin(7*t+i),4,col);
      }
      break;
    }
    case "pierce": {
      const v=seg(.218,.5,p);
      const path=q=>[q*X,(1-q)*(-16)+q*Y];
      const [x,y]=path(v);
      for(const j of [-1,1]) {
        c.save();c.translate(16,-16);c.rotate(angle);
        const d=sin(PI*seg(0,.36,p));
        stroke(c,[[36,-67*j],[58,0],[36,67*j]],2,col);
        stroke(c,[[36,67*j],[36-d*69,0]],1.2,hi);
        c.restore();
      }
      if(v===0)ins(16,-15,160,metal?angle+PI/4:0);
      else send(path,v,160,.8,9);
      for(let i=-1;i<=1;i++)arc(c,x-27*i,y+9*i,48, .23,angle+PI/2,3-i,hi,.5,5.6);
      break;
    }
    case "rush": {
      const path=q=>[X*q,Y*q-17*sin(PI*q)];
      for(let i=3;i>=0;i--){
        const k=unit(t-.084*i),[x,y]=path(k);
        ins(x-20,y-18,i?119:159,metal?PI/4+angle:0,1,i?.19:.92);
        streak(c,x,y+25-i*18,-116+10*i,-angle*112,5-i,i%2?hi:col);
      }
      trail(c,path,t,.55,8,inks);break;
    }

    case "dive": {
      const path=q=>[X*q-18*sin(PI*q),Y*q-115*sin(PI*q)];
      for(let i=1;i<7;i++){
        const [x,y]=path(unit(t-i*.036));
        streak(c,x-6*i,y,-i*13,-48,6,(i%2?col:hi)+"a0");
      }
      send(path,t,164,.26,17);
      if(p>.32)spray(c,X,Y-21,112,(p-.32)/.5,inks,14,"feathers");break;
    }
    case "swerve": {
      send(wind,t,153,.49,11);
      for(let j of [-1,1])trail(c,q=>[X*q,Y*q+sin(tau*q)*63+13*j],t,.61,2.7,inks);
      break;
    }
    case "reap": {
      const path=q=>[q*X,q*Y-72*sin(q*PI)];
      const v=seg(.02,.50,p);
      if(metal){
        const [x,y]=path(v);
        ins(x,y,191,2.88*(v-.62),1,1);
        trail(c,path,t,.38,12,inks);
      }else send(path,v,201,.51,14);
      crescent(c,X-62,Y,183,(p-.29)/.51,1,false,col);
      crescent(c,X-37,Y,149,(p-.36)/.45,1,true,hi);
      break;
    }
    case "cyclone": {
      const [x,y]=line(t);
      motif(c,art,7,x,y-23,203*out(t),.22*sin(t*14),1,.91);
      for(let j=0;j<7;j++){
        const h=21*j;
        const rad=19+j*11+6*sin(p*17+j);
        const r=t*10-j;
        arc(c,x,y+25-h,rad,.29,.12*sin(p*9+j),5+j*.39,j%2?col:hi,r,r+PI*1.47);
        streak(c,x+rad*cos(r),y+25-h+rad*.29*sin(r),21,9,3,hi);
      }
      ins(x+33*cos(t*7),y-58,126,metal?t*11:t*.68-.3);
      break;
    }
    case "tide": {
      const [x,y]=line(t);
      if(!motif(c,art,0,x-4,y-26,194*out(t),.14*sin(t*5)))wave(c,x,y+22,128*out(t),t,inks);
      ins(x+16,y-66*sin(t*PI),131,metal?angle+.83:-.36+.5*t);
      spray(c,x,y+45,112,t*.74,inks,16,"dew");break;
    }
    case "cross": {
      for(const j of [-1,1]){
        const v=seg(.15+.048*j,.5+.024*j,p);
        const path=q=>[X+(q-.5)*211,Y+j*(q-.5)*171];
        send(path,v,120,.71,14);
      }
      break;
    }
    case "wheel": {
      const [x,y]=line(t),rot=t*2.4*PI;
      for(let j=0;j<3;j++)arc(c,x,y,75+j*7,.95,.17,5-1.5*j,j%2?hi:col,rot+j,rot+3+j);
      ins(x,y,160,metal?rot:.39*sin(rot));break;
    }
    case "mirror": {
      for(const j of [-1,0,1]){
        const path=q=>[q*X,Y*q+81*sin(PI*q)*j];
        send(path,t,j?125:155,.33,7,j?.63:1);
      }
      if(p<.36){
        const [x,y]=line(t);
        for(const j of [-1,1])arc(c,x,y+j*64,80*bell(t),.33,angle,2,hi);
      }
      break;
    }
    case "drain": {
      const v=seg(.04,.495,p);
      send(lob,v,165,.6,11);
      for(let i=0;i<5;i++){
        const q=seg(.27+i*.027,.6+i*.019,p);
        arc(c,X,Y,77*(1-q),.84,1,5-q*2,col,q*8+i,q*8+i+2);
      }
      break;
    }
    case "music": {
      for(let j=-2;j<=2;j++){
        const path=q=>[q*X+56*sin(PI*q),q*Y+19*j+13*sin(t*15-q*10+j*.75)];
        const pts=Array.from({length:24},(_,k)=>path(k/23*out(t)));
        stroke(c,pts,4,deep);stroke(c,pts,j%2?2:3,j%2?hi:col);
        const [x,y]=path((t+j*.2+1)%1);
        flash(c,x,y,19,col,t);
      }
      send(q=>[q*X+57*sin(PI*q),q*Y-103*sin(PI*q)],t,142,.2,5);
      break;
    }
    case "needles": {
      ins(X,Y-58-48*t,146*out(t),-.19);
      for(let i=0;i<7;i++){
        const a0=PI*(.13+.12*i),r=40+(1-u)*154,d=cos(a0),h=-sin(a0);
        const x=X+r*d,y=Y+r*h;
        streak(c,x,y,-49*d,-49*h,1.6,hi);streak(c,x,y,d*17,h*17,3,"#ffd857");
        flash(c,x,y,11,col);
      }
      seal(c,X,Y+28,78*out(t),p*1.1,inks);
      break;
    }
    case "drums": {
      const reach=Math.max(182,hypot(X,Y));
      const size=112*out(t)+19*abs(sin(3*PI*t));
      ins(0,-64,size,.05*sin(31*p));
      radiate(c,0,8,reach,p*1.61,inks,.52,3);
      for(let j of [-1,1]){
        const x=j*28,y=-107-t*18;
        stroke(c,[[x,y],[j*89,y-35-36*sin(t*PI*4)]],9,deep);
        stroke(c,[[x,y],[j*89,y-35-36*sin(t*PI*4)]],5,hi);
        flash(c,x,y,27,col,abs(sin(t*PI*3)));
      }
      break;
    }
    case "scroll": {
      const [x,y]=lob(u);
      scroll(c,x,y-35,p*1.17,inks,card.title,dir);
      ins(x,y-106,97*out(t),-.22);
      for(let i=0;i<10;i++){
        const k=(t+i*.10)%1;
        streak(c,x+45*sin(tau*k),y-34-98*k,12,-18,3,hi);
      }
      break;
    }
    case "edict": {
      const k=seg(.1,.5,p);
      const x=X,y=Y-172+166*k**3;
      const size=162*out(t);
      for(let j of [-1,1]){
        streak(c,x+j*55,y,0,-98,7,col);
        streak(c,x+j*69,y-5,0,-53,2,hi);
      }
      ins(x,y,size,-.14+.14*k);
      seal(c,x,Y+27,77*out(t),-.46*t,inks,"trigrams");
      break;
    }
    case "stars": {
      const cx=X*.54+17,cy=low-92;
      const r=Math.max(108,Math.min(171,abs(X)*.43));
      ins(16,-48-66*t,133*out(t),-.47+.66*t);
      constellation(c,cx,cy,r,seg(.00,.358,p),inks);
      const v=seg(.29,.5,p);
      const path=q=>[cx+q*(X-cx)+38*sin(q*PI),cy+q*(Y-cy)-sin(q*PI)*31];
      const [x,y]=path(v);
      trail(c,path,v,.67,13,inks);if(v>0)flash(c,x,y,46,col);
      seal(c,X,Y+27,97*out(t),p*2.7,inks,card.finish==="bagua"?"trigrams":"star");
      break;
    }
    case "meteor": {
      const k=seg(.04,.50,p)**1.73;
      const [x,y]=[X-123*(1-k),Y-307*(1-k)];
      for(let i=7;i>=0;i--){
        glow(c,x-i*12,y-i*21,84-7*i,col,.64);
        streak(c,x+32*sin(i*74),y+8,-55-8*i,-127-25*i,5,i%2?hi:col);
      }
      ins(x,y,159,t*1.42-.6);
      break;
    }
    case "swirl": {
      for(const j of [-1,1]){
        const path=q=>[q*X+72*j*sin(tau*q),q*Y-42*j*sin(tau*q*2)-51*sin(q*PI)];
        send(path,t,116,.46,10);
      }
      break;
    }
    case "maze": {
      const r=126*out(t);
      seal(c,X,Y+30,r,u*1.7,inks,"trigrams",.52);
      for(let i=0;i<8;i++){
        const theta=.7854*i-t*.89;
        const x=X+r*cos(theta),y=Y+27+r*.48*sin(theta);
        pennant(c,x,y,.6*out(t),t,inks,card.name,dir);
      }
      ins(X,Y-16-53*bell(t),125*out(t),.12*sin(3*t));
      break;
    }
    case "bloom": {
      const [x,y]=wind(t);
      for(let i=0;i<9;i++){
        const k=i*tau/9,s=sin(k),d=cos(k);
        c.save();c.translate(X,Y);c.rotate(k+u*.79);
        c.beginPath();c.ellipse(0,-50*u,19*u,50*u,0,0,tau);
        c.fillStyle=i%2?hi+"91":col+"b1";c.fill();
        c.restore();
        glow(c,X+71*d*u,Y+59*s*u,22,col,.57);
      }
      ins(x,y-37,143,-.34+.51*t);break;
    }
    case "fortress": {
      if(!motif(c,art,3,0,11-52*out(t),228*out(t)))fortress(c,0,31,115,t,inks);
      for(const j of [-1,1])pennant(c,j*79,-25,.78*out(t),t,inks,card.name,dir);
      ins(0,-60-38*u,128*out(t));break;
    }
    case "rain": {
      for(let i=0;i<27;i++){
        const k=(t*1.65+rand(i*2))%1;
        const x=X+rand(i*5)*171-91,y=Y-202+232*k;
        streak(c,x+23*(1-k),y,4,-37,i%2?1.74:3,i%2?col:hi);
        if(k>.76)arc(c,x,Y+33,(k-.76)*118,.27,0,2,hi);
      }
      ins(X,Y-115-19*bell(t),154*out(t));
      break;
    }
    case "eclipse": {
      const x=X-21,y=Y-92;
      glow(c,x,y,222,deep,.97);
      moon(c,x,y,97*out(t),t,inks,true);
      for(let j=0;j<8;j++){
        const k=t*2+PI/4*j;
        const r=117-53*t;
        const ex=x+cos(k)*r,ey=y+sin(k)*r;
        streak(c,ex,ey,39*sin(k),-39*cos(k),6,deep);
        flash(c,ex,ey,12,col);
      }
      ins(x,y+42*t,131*out(t),-.21+.26*t);
      if(t>.44)streak(c,x,y,(X-x)*t,(Y-y+58)*t,18,hi);
      break;
    }
    case "broadside": {
      const fireShip=card.finish!=="tide";
      for(let i=0;i<3;i++){
        const k=unit(t-.092*i);
        const x=X*k-i*52-34,y=Y*k+(i-1)*41;
        if(i===0)ins(x+23,y-109-26*k,155*out(t),-.17);
        const blaze=fireShip && k>.43;
        if(!motif(c,art,blaze?4:5,x,y-7,153-21*i,.067*sin(19*p+i)))boat(c,x,y+44,.95-.08*i,p,inks);
        if(fireShip && k>.16)fire(c,x-24,y+19,54,.23+.21*sin(7*k+i));
        if(k>.13){
          const v=seg(.14,.50,p);
          const path=q=>[x+(X-x)*q,y+(Y-y)*q-86*sin(PI*q)];
          trail(c,path,v,.53,6,inks);
          const [sx,sy]=path(v);flash(c,sx,sy,16,fireShip?"#ff7925":col);
        }
      }
      break;
    }
    case "gate": {
      const r=145*out(t);
      for(let j=0;j<8;j++){
        const k=j*PI/4+.9*t;
        const ex=X+r*cos(k),ey=Y+r*.52*sin(k)-17;
        c.save();c.translate(ex,ey);c.rotate(k+.42);
        c.fillStyle="#ffda8a";c.fillRect(-14,-43,28,65);
        stroke(c,[[-6,-34],[7,-34],[4,-26],[-6,-12],[8,-5],[0,14],[0,-24]],3,"#9c2419");
        c.restore();
        if(t>.42)fire(c,ex,ey,43,t-.36);
      }
      seal(c,X,Y+21,r*.73,-1.52*t,inks,"trigrams");
      ins(X,Y-40,132*out(t),-.16+.22*t);break;
    }
    case "link": {
      if(card.finish==="petals"){
        for(let j of [-1,1])send(q=>[q*X+76*sin(q*PI),q*Y+j*49*sin(PI*q)-56],t,124,.52,6);
        spray(c,X,Y+35,125,t*.9,inks,18,"petals");
      }else{
        chainLine(c,0,0,X*u,Y*u,41*bell(t),t,inks);
        ins(X*u,Y*u-41*bell(t),155,-.28+.4*t);
      }
      break;
    }
    // Dian Wei has a dedicated series of axe poses and textures.
    case "twin": break;
  }
}

// The landing is drawn for actual recipients only. Keep it smaller when a
// whole formation is struck so a player can still read individual losses.
function landing(c,art,card,t,dir) {
  const {inks,finish}=card;
  const [col,hi,deep]=inks;
  const r=106*out(t);
  const burst=out(seg(0,.37,t));
  const paint=(i,size,tilt=0,fade=1)=>motif(c,art,i,0,44-size*.35*burst,size*burst,tilt,dir,fade);
  switch(finish) {
    case "bagua":
      seal(c,0,19,117*out(seg(0,.33,t)),t*1.3,inks,"trigrams",.59);
      for(let j=0;j<8;j++){
        const q=t*1.3+j*PI/4;
        fire(c,103*cos(q),18+61*sin(q),44,t);
      }
      break;
    case "bamboo": case "roots":
      if(!paint(finish==="bamboo"?8:9,189,.065*sin(8*t))) {
        for(let i=-2;i<=2;i++)bough(c,19*i,41,118+rand(i+4)*72,i,t,inks,finish==="bamboo");
      }
      spray(c,0,26,93,t,inks,10,"rocks");break;
    case "banners":
      for(let i=-1;i<=1;i++){
        const v=out(seg(.08*abs(i),.42,t));
        if(v)pennant(c,i*68-21,49-15*abs(i)+46*(1-v),v*(i?.86:1.16),t,inks,card.name);
      }
      radiate(c,0,39,128,t,inks,.42,2);break;
    case "bells":
      for(let i=0;i<6;i++) {
        const k=tau*i/6+2*t;
        const x=r*cos(k),y=r*.48*sin(k)-31;
        chime(c,x,y,1+.31*sin(k),t+i*.1,inks);
        arc(c,x,y+15,20*abs(sin(8*t)),.31,0,2,col);
      }
      break;
    case "blades":
      if(!paint(11,202,-.44*(1-burst)))for(let i=-2;i<=2;i++)thorn(c,i*18,34,128*out(seg(.042*abs(i),.42,t)),i*.42,inks,true);
      crescent(c,-12,-20,111,t,1,true,col);break;
    case "chains":
      for(let i=0;i<3;i++){
        const tilt=(i-1)*.72+.14;
        const k=119-30*out(t);
        c.save();c.rotate(tilt);
        chainLine(c,-k,0,k,0,43*(1-t),t,inks);c.restore();
      }
      rosette(c,0,14,30*out(t),t,inks,8,1);break;
    case "claw":
      for(let i=0;i<3;i++) {
        const v=seg(i*.076,.42+i*.06,t);
        const path=q=>[i*36-92+102*q,-97+140*q];
        trail(c,path,v,.85,11,inks);
        sparks(c,-27+36*i,-11,69,t-i*.07,col,7);
      }
      break;
    case "petals": case "dew": case "feathers":
      if(finish==="petals")motif(c,art,15,-49*dir,-67,211*burst,.09*sin(6*t),dir,.87);
      spray(c,0,22,124,t,inks,24,finish);
      radiate(c,0,33,94,t,inks,.35,2);
      break;
    case "dome":
      arc(c,0,38,116,1,0,3,hi+"d4",PI,tau);
      for(let i=-2;i<=2;i++){
        const k=i*.49;
        arc(c,0,38,116,Math.max(.01,abs(sin(k+t*.92))),0,2,col,PI,tau);
      }
      radiate(c,0,38,121,t,inks,.35,2);break;
    case "dust":
      for(let i=0;i<13;i++){
        const a=i*2.4;
        glow(c,r*cos(a),19-t*47+r*.34*sin(a),23+41*t,i%2?"#deb283":deep,.77);
      }
      for(let j=0;j<3;j++)arc(c,0,-11*j,83+17*j,.32,-.14,6,col,j+t*7,j+2.8+t*7);
      break;
    case "edict": {
      c.save();c.translate(0,-8);c.rotate(-.14);c.scale(.94+.39*(1-t)**6,1);
      c.fillStyle="#941a11bc";c.fillRect(-56,-56,112,112);
      for(const w of [55,48])stroke(c,[[-w,-w],[-w,w],[w,w],[w,-w]],2.5,hi,true);
      for(let i=0;i<4;i++){
        c.font="900 40px "+crestFont;c.fillStyle=hi;c.textAlign="center";c.textBaseline="middle";
        c.fillText(card.title[i],i<2?21:-21,i%2?22:-20,42);
      }
      c.restore();break;
    }
    case "embers":
      for(let i=0;i<16;i++){
        const v=out(seg(rand(i)*.22,1,t));
        const x=153*cos(i*2.4)*v,y=34-v*(134+35*sin(i));
        streak(c,x,y,9+6*sin(t*8+i),26,4,col);
        glow(c,x,y,17,"#ff921a");
      }
      fire(c,0,41,73,t);break;
    case "flames":
      for(let i=-1;i<=1;i++)fire(c,i*49,28,i?80:126,t-abs(i)*.09);
      break;
    case "frost": case "spikes": {
      const ice=finish==="frost";
      if(!paint(ice?1:10,192,.04*sin(t*10)))for(let i=-3;i<=3;i++){
        const v=out(seg(.039*abs(i),.37+.043*abs(i),t));
        const len=ice?170+7*sin(i*8)-abs(i)*25:104+42*cos(i*5.3);
        thorn(c,18*i,45,v*len,ice?i*.27:.29,inks,!ice);
      }
      if(ice)for(let j=0;j<11;j++)flash(c,cos(2.4*j)*r,-121*t+sin(j*2.4)*r*.57,11+8*rand(j),hi,bell(t));
      break;
    }
    case "gears":
      for(let i=0;i<3;i++){
        const x=(i-1)*63,y=i%2?-32:15;
        rosette(c,x,y,53,(i%2?1:-1)*t*3.1,inks,16,1);
        for(let r of [15,31,41])arc(c,x,y,r,1,0,4,hi);
      }
      break;
    case "inferno":
      motif(c,art,6,8*sin(t*7),29-115*t,177*burst,-.4+t*.68,dir,.84);
      for(let i=-2;i<=2;i++){
        const v=t-.071*abs(i);
        if(v>=0)fire(c,41*i+11*sin(v*9),29+sin(i*2)*11,132-abs(i)*23,v);
      }
      arc(c,0,29,r*1.2,.34,0,5,"#ffab51");break;
    case "lotus":
      if(!paint(13,202,.07*sin(t*7)))for(let j=0;j<11;j++){
        const k=(j-5)*.29;
        c.save();c.translate(0,48);c.rotate(k*out(t));
        const h=(j%2?102:127)*out(seg(.03*abs(j-5),.59,t));
        if(h>1) {
          c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-h*.29,-h*.31,-h*.23,-h*.77,0,-h);
          c.bezierCurveTo(h*.24,-h*.66,h*.28,-h*.38,0,0);
          c.fillStyle=j%2?col+"bb":deep+"c4";c.fill();c.strokeStyle=hi;c.lineWidth=2.7;c.stroke();
        }
        c.restore();
      }
      spray(c,0,13,108,t,inks,18,"dew");break;
    case "maze":
      seal(c,0,15,127,1.51*t,inks,"trigrams",.54);
      for(let i=0;i<8;i++){
        const a=i*PI/4+1.51*t,x=119*cos(a),y=16+62*sin(a);
        streak(c,x,y,0,-121*bell(t),5,i%2?col:hi);
        glow(c,x,y,25,col);
      }
      break;
    case "moon":
      if(!paint(14,178,.44*(1-t)-.25))moon(c,5,-26,93*out(seg(0,.4,t)),t,inks);
      crescent(c,-27,-12,127,t,1,false,col);break;
    case "quake":
      radiate(c,0,32,142,t,inks,.44);
      spray(c,0,18,116,t,inks,24,"rocks");break;
    case "rampart":
      if(!paint(3,220))fortress(c,0,51,124,t,inks);
      spray(c,0,27,92,t,inks,10,"rocks");break;
    case "razors":
      for(let i=0;i<4;i++){
        c.save();c.rotate(i*1.48+.37);
        crescent(c,17,-9,81,(t-i*.072)*1.38,1,i%2===1,i%2?hi:col);
        c.restore();
      }
      break;
    case "rift":
      for(let j=0;j<7;j++){
        const path=[[0,36]];
        for(let i=0;i<7;i++) {
          const k=out(seg(i*.042,.39+i*.043,t))*i*24;
          const theta=j*tau/7+.273*rand(17*i+j);
          path.push([cos(theta)*k,36+.42*sin(theta)*k]);
        }
        stroke(c,path,9,deep);stroke(c,path,3.6,col);stroke(c,path,1.4,hi);
      }
      motif(c,art,2,0,12,181*burst,.11*t,dir,.96);
      streak(c,0,35,0,-234*(1-t*t),16*(1-t),hi);spray(c,0,21,83,t,inks,11,"rocks");break;
    case "rings":radiate(c,0,21,155,t,inks,.64,3);radiate(c,0,42,115,t,inks,.27,2);break;
    case "ships":
      if(!motif(c,art,4,21*t*dir,36*t-53,157+32*t,t*.27*dir,dir))boat(c,21*t,37+36*t,.97-.19*t,t,inks);
      for(let j of [-1,1])fire(c,j*36+16*t,22,104,t);break;
    case "splinters":
      for(let i=0;i<13;i++){
        const x=cos(i*2.4)*r,y=11+sin(i*2.4)*r-t*(1-t)*126;
        streak(c,x,y,33*sin(i+7*t),51*cos(i+7*t),6,i%2?hi:deep);
      }
      spray(c,0,21,111,t,inks,16,"rocks");break;
    case "stars":constellation(c,5,-30,122,t,inks);radiate(c,0,31,103,t,inks);break;
    case "thunder":
      motif(c,art,12,4,-115-17*t,253,t*.11-.08,dir,.74*bell(t)**.48);
      thunder(c,0,13,1.09,t);
      for(let j of [-1,1])thunder(c,j*54,14,.54,t-.13);
      break;
    case "tide":
      if(!motif(c,art,0,dir*(t-.39)*82,-26,204*burst,.41*(t-.47)*dir,dir))wave(c,11*t,34,126*bell(t)**.55,t,inks);
      spray(c,0,22,116,t,inks,23,"dew");break;
    case "wisps":
      for(let i=0;i<8;i++){
        const k=.785*i+4*t;
        const path=v=>[64*cos(k+v*2),21-135*v+28*sin(k+v*2)];
        trail(c,path,t,.45,6,inks);const [x,y]=path(t);flash(c,x,y,17,col);
      }
      break;
  }
}

export function paintTechnique(c,art,a,p,s) {
  if(p<=0 || p>=1)return;
  const {src,card,targets}=a, dir=src.side?-1:1;
  const {inks,route}=card,[col,hi,deep]=inks;
  c.save();c.translate(src.x,src.y-41*s);c.scale(dir*s,s);
  const local=u=>[(u.x-src.x)*dir/s,(u.y-src.y)/s];
  const marks=targets.map(({u,e})=>{
    const [x,y]=local(u);
    return {x,y,e,slip:e.kind==="miss",stop:e.kind==="block"};
  });
  const primary=marks.find(m=>!m.slip)||marks[0];
  const X=primary?.x??0, Y=primary?.y??0;
  if(!a.follow && p<.56) {
    const k=seg(0,.56,p);
    c.save();c.globalAlpha*=bell(k)**.64;
    if(a.indirect||card.help)seal(c,0,36,92*out(k),p*3,inks,a.indirect?"trigrams":"star");
    else {
      arc(c,0,32,77*out(k),.36,0,3,col,p*4,4.8+p*4);
      glow(c,11,-6,108*bell(k),col,.56);
    }
    c.restore();
  }
  if(p<.71) {
    c.save();
    c.globalAlpha*=seg(0,.067,p)*(1-seg(.46,.706,p));
    journey(c,art,a,X,Y,p,dir);
    for(const m of marks){
      if(m===primary)continue;
      const {x,y}=m;
      const path=q=>[X*(1-q)+x*q,Y*(1-q)+y*q-55*sin(q*PI)];
      const q=seg(.23,.5,p);
      if(route==="link")chainLine(c,X,Y,...path(q),21*bell(q),q,inks);
      else if(route==="tempest")thunder(c,x,y,.71,(p-.338)/.29);
      else {
        trail(c,path,q,.52,8,inks);
        const [x1,y1]=path(q);flash(c,x1,y1,24,col,bell(q));
      }
    }
    c.restore();
  }
  const t=(p-.5)*2;
  if(t>=0) {
    if(route==="drain" && !primary?.slip){
      for(let j of [-1,1]) {
        const path=q=>[X*(1-q),Y*(1-q)+j*42*sin(q*PI)];
        trail(c,path,t,.45,9,inks);
        flash(c,...path(t),27,hi,bell(t));
      }
    }
    if(route==="drums"){
      for(const u of a.chorus||[]){
        const [x,y]=local(u);
        radiate(c,x,y+31,71,t,inks,.36,2);
      }
    }
    for(const m of marks) {
      if(m.slip)continue;
      c.save();c.translate(m.x,m.y);
      const f=marks.length>=4?.68:marks.length>1?.83:1;
      c.scale(dir*f,f); // keep characters upright even when the enemy casts
      if(m.stop) {
        radiate(c,0,0,72,t,inks,.97,2);sparks(c,0,0,64,t,"#afeaff",12);
      }else{
        c.globalAlpha=1-seg(.62,1,t);
        landing(c,art,card,t,dir);
        if(!a.heal)sparks(c,0,0,98,t,col,16);
        flash(c,0,0,a.heal?43:92,col,(1-seg(0,.41,t))**2);
      }
      c.restore();
    }
  }
  c.restore();
}
