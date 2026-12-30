// Robes own only paint. Replays bring the same targets, hit and miss events
// as an unequipped army. All trajectories land at the replay impact, p = .5.
import { glow, streak, sparks, crescent, thunder, fire } from "./battle-paint.js?v=97f666ac0abd";
import { emblem } from "./battle-ink.js?v=97f666ac0abd";

const {PI,sin,cos}=Math,TAU=2*PI;
const range=(p,a,b)=>Math.min(1,Math.max(0,(p-a)/(b-a)));
const fade=(p,a,b)=>sin(range(p,a,b)*PI);
const lead=(p,a,b)=>1-(1-range(p,a,b))**3;
function orbit(c,x,y,r,aspect,rot,color,width=2) {
  if(r<=0)return;
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  c.ellipse(x,y,r,r*aspect,rot,0,TAU);c.stroke();
}
function star(c,x,y,r,main,light){
  glow(c,x,y,r*1.7,main,.86);
  streak(c,x-r,y,r*2,0,2,light);streak(c,x,y-r*1.5,0,r*3,1.55,light);
}
function surge(c,x,y,p,main,light) {
  // Five independent wave fronts enter, crest, then dissolve at the target.
  for(let i=0;i<5;i++){
    const q=range(p,.14+i*.045,.64+i*.045);
    if(q===0||q===1)continue;
    const dx=x*q*1.6,dy=y*q*1.6+20+i*5;
    c.beginPath();c.moveTo(dx-280,dy+2);
    c.bezierCurveTo(dx-142,dy+40,dx-88,dy-128,dx+1,dy-78+i*5);
    c.quadraticCurveTo(dx-59,dy-87,dx+3,dy+9);
    c.closePath();c.fillStyle=main+"38";c.fill();c.lineWidth=2;
    c.strokeStyle=i===1?light:main+"a1";c.stroke();
    for(let k=0;k<8;k++)glow(c,dx+36*sin(k*21+i)-k*4,dy-78+i*6-32*sin(k*q),4+k%4,light,.84);
  }
}
function frosts(c,x,y,p,main,light){
  for(let i=-3;i<=3;i++){
    const q=range(p,.18+.027*Math.abs(i),.56+.025*Math.abs(i)),v=q*q;
    const a=x*v,b=(y+i*3)*v+(1-v)*i*18-27*sin(PI*q);
    if(q>0&&q<1){
      streak(c,a,b,-98-142*v,22-i*9,5,main);
      streak(c,a+2,b,-143,14-i*6,1.65,light);
      star(c,a,b,8,main,light);
    }
    const r=fade(p,.48+.02*Math.abs(i),.97);
    if(r>.001) {
      const X=x+26*i,Y=y+39,tip=Y-r*(172-Math.abs(i)*28);
      c.fillStyle=main+"bc";c.beginPath();c.moveTo(X-13,Y);
      c.lineTo(X+18*i,tip);c.lineTo(X+15,Y);c.fill();
      streak(c,X+18*i,tip,X-(X+18*i),Y-tip,4,light);
    }
  }
}
function seven(c,x,y,p,main,light){
  const pts=[[-127,-51],[-67,-119],[8,-103],[42,-42],[91,-31],[125,25],[101,93]];
  const show=lead(p,.01,.4),spin=p*.66;
  c.save();c.translate(x,y-27);c.rotate(spin);c.scale(show,show);
  orbit(c,0,0,168,.88,.04,main+"a7");orbit(c,0,0,157,.95,.48,light+"5c");
  for(const [i,[a,b]] of pts.entries()){
    const q=range(p,.06+.024*i,.44+.021*i);
    if(!q)continue;
    if(i)streak(c,...pts[i-1],a-pts[i-1][0],b-pts[i-1][1],2,light);
    star(c,a,b,(18+4*cos(p*14+i))*show,main,light);
    if(q<1)streak(c,a+(1-q)*138,b-(1-q)*270,105,-200,q*6,light);
    else streak(c,a,b,-a*range(p,.43,.66),-b*range(p,.43,.66),1.7,main+"ca");
  }
  c.restore();
}

export function flourish(c,art,a,p,s){
  if(p<=0||p>=1||!s)return;
  const {src,targets,card}=a,dir=src.side?-1:1,[main,light,dark]=card.inks;
  const marks=targets.map(({u,e})=>({x:(u.x-src.x)*dir/s,y:(u.y-src.y)/s,miss:e.kind==="miss"}));
  const first=marks.find(m=>!m.miss)||marks[0]||{x:146,y:0};
  const x=first.x,y=first.y-(first.miss?91:0);
  const drive=range(p,.103,.5),q=drive*drive*(3-2*drive),decay=range(p,.5,.88);
  const flash=fade(p,.43,.68),charge=fade(p,.02,.5);
  const width=lead(p,0,.27)*(1-range(p,.72,.94)),amplitude=1-range(p,.69,1);
  c.save();c.translate(src.x,src.y-41*s);c.scale(dir*s,s);c.globalAlpha*=amplitude;
  glow(c,0,-25,172,main,charge*.54);
  orbit(c,0,34,113*charge,.32,.02,light+"84",2);
  const spell=(X,Y,d,angle,alpha=1)=>emblem(c,art,card,X,Y,d*width,angle,1,alpha);
  switch(card.skin.row){
    case 0: {
      const high=sin(q*PI);
      glow(c,x*q,y*q-106*high,145,main,.57);
      spell(x*q-60+140*decay,y*q-32-88*high-58*decay,239+75*q,-.33+.51*q);
      frosts(c,x,y,p,main,light);
      break;
    }
    case 1: {
      const xx=x*.61,yy=y-142,r=63*lead(p,.02,.29)*(1-range(p,.55,.86));
      glow(c,xx,yy,r*2.26,"#ff4e16",.98);
      if(r>.5){c.fillStyle="#2c0c12";c.beginPath();c.arc(xx,yy,r,0,TAU);c.fill();orbit(c,xx,yy,r,1,0,light,3);}
      for(let i=-3;i<=3;i++){
        const t=range(p,.16+.026*Math.abs(i),.50+.026*Math.abs(i));
        if(t>0&&t<1){
          const ax=x+i*26-140*(1-t),ay=y-334*(1-t);
          streak(c,ax,ay,-100,-200,11,main);streak(c,ax,ay,-72,-153,4,light);
          glow(c,ax,ay,36,"#ff970b",.95);
        }
      }
      spell(x*.38+q*x*.62-59+124*decay,y-156+q*127,256+40*drive,.04+.23*drive);
      if(!first.miss && p>.46)fire(c,x,y+38,111,range(p,.46,1));
      break;
    }
    case 2: {
      const rush=lead(p,.21,.55);
      for(let i=0;i<3;i++){
        const t=(p-.22-i*.074)*1.97;
        if(t>0&&t<1){
          orbit(c,x,y,73+129*t,.93,-.2+i*.51,main+"94",2.3);
          crescent(c,x,y,125+i*36,t,1,i===1,main);
        }
      }
      spell(x-163+146*rush,y-113+86*rush,298,-1.36+1.97*rush);
      break;
    }
    case 3:
      spell(19+x*.59,y*.62-80,244+98*drive,p*1.2-.7,.90);
      seven(c,x,y,p,main,light);
      if(p>=.38)streak(c,x,y+34,8,-374,37*flash,light);
      break;
    case 4: {
      const high=sin(q*PI);
      glow(c,x,y-114,124,light,.63);
      orbit(c,x,y-114,72*width,1,0,light+"d4",4);
      surge(c,x,y,p,main,light);
      spell(x*q-32+212*decay,y*q-68-45*high-120*decay,238+45*q,-.11+high*.18-.59*decay);
      break;
    }
    case 5:
      spell(x*q-63+76*decay,y*q-48-58*sin(q*PI),254+76*q,-.32+.23*q);
      for(let i=-1;i<=1;i+=2){
        const hit=fade(p,.34+(i+1)*.03,.79);
        if(hit>.01) {
          streak(c,x-i*108,y-152,i*217,278,24*hit,main);
          streak(c,x-i*108,y-152,i*217,278,8*hit,light);
        }
        crescent(c,x,y,132,(p-.27-i*.045)*2,1,i===1,main);
      }
      break;
  }
  for(const m of marks){
    if(m.miss)continue;
    if(card.skin.row===5&&p>.32&&p<.9)thunder(c,m.x,m.y,.91,range(p,.32,.9));
    glow(c,m.x,m.y,131,dark,flash*.55);
    glow(c,m.x,m.y,84,light,flash*.97);
    if(p>.47)sparks(c,m.x,m.y,147,range(p,.47,.97),main,24);
    if(flash>0){
      streak(c,m.x-103,m.y,202,0,flash*5,light);
      streak(c,m.x,m.y-93,0,181,flash*4,light);
    }
  }
  c.restore();
}
