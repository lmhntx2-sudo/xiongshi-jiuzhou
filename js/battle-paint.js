import { leaderCel } from "./commanders.js?v=97f666ac0abd";

// Shared 2D battle renderer. Poses are drawn cels. Each foot has a registered
// floor line and the paths are clocked by the replay, never by monitor refresh.
const PI=Math.PI, tau=PI*2;
const clamp01=n=>Math.max(0,Math.min(1,n));
const mix=(a,b,u)=>a+(b-a)*u;
const ramp=(a,b,u)=>clamp01((u-a)/(b-a));
const ease=x=>x*x*(3-2*x);
const noise=i=>{const f=Math.sin(34.189*i+9.1701)*19541.148;return f-Math.floor(f);};
const tint={gold:"#ffcc60",ice:"#8ffaff",red:"#ff7136",jade:"#7dffb9",paper:"#fff7dc"};
const crestFont='"STXingkai","Kaiti TC","KaiTi","BiauKai","Songti SC","Noto Serif SC",serif';
const bodyFont='"Kaiti TC","KaiTi","BiauKai","Songti SC","Noto Serif SC",serif';

function sheetFor(type) {
  if (type==="cavalry") return "cav";
  if (["archer","scheme","spear"].includes(type)) return "special";
  if (["support","medic","mechanic"].includes(type)) return "";
  return "inf";
}

function usable(sprite) {
  return !!sprite && sprite.complete!==false && (sprite.naturalWidth || sprite.width)>100 &&
    !sprite.src?.startsWith?.("data:image/svg");
}

function cel(c,sheet,frame,x,foot,width,dir=1) {
  const q=(sheet.naturalWidth || sheet.width)/4;
  const ix=(frame%4)*q+.5, iy=Math.floor(frame/4)*q+.5;
  if (dir===1) c.drawImage(sheet,ix,iy,q-1,q-1,x-width/2,foot-.977*width,width,width);
  else {
    c.save();
    c.translate(x,foot);
    c.scale(-1,1);
    c.drawImage(sheet,ix,iy,q-1,q-1,-width/2,-.977*width,width,width);
    c.restore();
  }
}

function shadow(c,x,y,w) {
  c.beginPath();
  c.ellipse(x,y,w*.36,w*.058,-.047,0,tau);
  c.fillStyle="rgba(31,20,15,.28)";
  c.fill();
}
function soldierPose(type,j,p,t,mode,side,shock) {
  const idle=mode==="stand";
  const gallop=mode==="march" || mode==="return";
  if (type==="cavalry") {
    if (shock>0) return shock>.54?15:14;
    if (gallop) return (Math.floor(t/54)+j*3)%8;
    if (idle) return (t+j*368)%2680<350?13:12;
    if (p<.16) return 8;
    if (p<.41) return (Math.floor(t/53)+j*3)%8;
    if (p<.71) return p<.45?9:p<.50?10:11;
    return p<.86?13:12;
  }
  if (type==="scheme" || type==="archer") {
    const base=type==="scheme"?4:0;
    if (idle) return base;
    const release=type==="archer" ? .26:.34;
    return base+(p<.08?0:p<.17?1:p<release?2:p<.62?3:p<.76?1:0);
  }
  if (type==="spear") {
    if (shock>0) return 9;
    if (gallop || (!idle && p>.15 && p<.4)) return 12+(Math.floor(t/72)+j)%4;
    return idle || p>.8?8:p<.42?9:p<.48?10:p<.64?11:9;
  }
  if (shock>0) return shock>.64?10:9;
  if (gallop || (!idle && p>.15 && p<.385)) return (Math.floor(t/72)+j)%4;
  if (idle) return side?12:8;
  return p<.08?4:p<.385?9:p<.45?5:p<.503?6:p<.63?(side?15:7):p<.79?4:8;
}

function warriorPose(p,follow) {
  // Plant the leading foot between blows. The backswing belongs to the
  // second strike, so a one-hit finish can recover straight from pose six.
  if (follow) return p<.12?6:p<.39?7:p<.51?8:p<.68?9:p<.84?10:11;
  return p<.09?1:p<.23?2:p<.36?3:p<.44?4:p<.505?5:p<.73?6:p<.88?10:11;
}

// At a given replay instant build a depth-sorted list of individual soldiers.
// The delayed back rank arrives just behind the leading foot, then fans out.
function companyCels(parts,u,art,t) {
  const {klass:type,x,y,size:s,side,phase:p,hit:shock,dying}=u;
  const dir=side?-1:1, sheet=art[(side?"red-":"")+sheetFor(type)];
  const model=u.costume, officer=model && art[model[0]];
  const featured=!!model && usable(officer);
  const solo=featured && ["scheme","medic","support"].includes(type);
  if(solo){leaderCel(parts,u,model,officer,true,t,art);return true;}
  if (!usable(sheet)) return false;
  const horse=type==="cavalry", mage=type==="scheme", spear=type==="spear";
  const leader=!featured && u.id==="pw_wei_60" && usable(art.warrior);
  const deep=type==="archer" || spear;
  const count=mage?1:horse?featured?3:4:leader||featured?4:6;
  const frac=u.maxHp>0 ? u.hp/u.maxHp : 1;
  const loss=frac<.22?3:frac<.5?2:frac<.72?1:0;
  const live=Math.max(1,count-loss);
  const file=horse||leader||featured?2:3;
  const scale=horse?72:mage?89:spear?60:55;
  const ride=u.rush||0;
  const spin=(u.pos*5+side*3)*227;
  for(let i=0;i<count;i++) {
    const j=count-1-i;
    const fading=i>=live;
    if (fading && (u.fade==null || u.fade>=1 || i>=u.priorCount)) continue;
    const rank=i%file,col=Math.floor(i/file);
    const delay=(col*.033+rank*.012);
    const clock=t+spin+173*j;
    const q=p==null ? 0 : Math.max(0,p-delay);
    const mode=p==null?"stand":u.retreat?"return":"attack";
    const radius=mage?0:rank-(file-1)*.5;
    const v=i*3.17+u.pos*1.6;
    const swaying=Math.sin(clock/359)*.008;
    const wobble=mode==="stand" ? swaying : (horse ? .042:.025)*Math.sin(clock/36);
    const fx=x+dir*s*((horse?42:30)*(.5-col)-radius*(horse?17:10)-(leader?19:featured?horse?27:18:0)-ride*delay*105+Math.cos(v)*1.6);
    const fy=y+s*(radius*(horse?21:16)-col*(horse?12:9)-(horse?13:mage?4:17)+Math.sin(v)*1.6);
    const dyingPose=(fading || dying) && !mage && !horse && !deep;
    const frame=dyingPose && shock>.2 ? 11:soldierPose(type,j,q,clock,mode,side,shock);
    const h=s*scale*(1-.056*col);
    const lift=(dyingPose?shock*.09:0)+(mode==="stand"?0:Math.max(0,wobble));
    parts.push({sheet,frame,x:fx-dir*shock*s*(j%3)*3,y:fy,foot:fy-h*lift,r:h,dir,
      alpha:(fading?1-u.fade:1)*(dying?1-(u.fade||0):1)*(col===2 ? .91:1)});
  }
  if(featured)leaderCel(parts,u,model,officer,false,t,art);
  if(leader){
    const h=s*111;
    const running=ride>.06 && p!=null && p<.344 && !u.follow && usable(art.dash);
    const stride=8*ramp(.112,.344,p||0);
    const charge=running ? Math.floor(stride)%8 : 0;
    const phase=p==null?0:(u.hold && p>.57?6:warriorPose(p,u.follow));
    const jump=running ? .033*h*(1+Math.cos((stride+.5)*PI/2)) : 0;
    parts.push({sheet:running?art.dash:art.warrior,frame:running?charge:phase,
      x:x+17*s*dir,y:y+6*s,foot:y-jump,r:running ? h*.91:h,dir,alpha:dying?1-(u.fade||0):1});
  }
  return true;
}

function drawArmy(c,parts) {
  parts.sort((a,b)=>a.y-b.y);
  for(const a of parts) {
    c.globalAlpha=a.alpha;
    shadow(c,a.x,a.y,a.r);
  }
  for(const a of parts) {
    c.globalAlpha=a.alpha;
    cel(c,a.sheet,a.frame,a.x,a.foot,a.r,a.dir);
  }
  c.globalAlpha=1;
}

function glow(c,x,y,r,color,alpha=1) {
  if (r<=0 || alpha<=0) return;
  const old=c.globalAlpha;
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(.24,color+"96");grad.addColorStop(1,color+"00");
  c.globalAlpha=old*alpha;
  c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
  c.globalAlpha=old;
}
function streak(c,x,y,dx,dy,w,color) {
  const norm=w/(Math.hypot(dx,dy)||1);
  const bx=x+dx*.16,by=y+dy*.16;
  c.fillStyle=color;
  c.beginPath();c.moveTo(x,y);c.lineTo(bx-dy*norm,by+dx*norm);
  c.lineTo(x+dx,y+dy);c.lineTo(bx+dy*norm,by-dx*norm);c.fill();
}

function sparks(c,x,y,r,q,color,n=17) {
  if(q<0||q>=1)return;
  c.save();
  for(let i=0;i<n;i++){
    const a=noise(i+1)*tau, v=r*(.57+noise(i+9.4)*.78);
    const dt=clamp01(q*(1+.78*noise(i+2)));
    if(dt>=1)continue;
    const vx=Math.cos(a)*v,vy=(Math.sin(a)-.48)*v;
    const dist=dt*(2-dt);
    const dx=vx*dist,dy=vy*dist+dt*dt*r*.72;
    c.globalAlpha=1-dt*dt;
    streak(c,x+dx,y+dy,-vx*.22*(1-dt),-(vy*(1-dt)+dt*r*.72)*.22,r*.014*(1.4-dt),i%3?color:"#ffffed");
  }
  c.restore();
}

// The tail runs on the blade's elliptical path, with independent leading
// and trailing edges. A quick second stroke cuts in the opposite direction.
function crescent(c,x,y,r,q,dir,reverse=false,color=tint.gold) {
  if(q<0||q>1)return;
  c.save();
  c.translate(x,y);c.scale(dir,reverse?-1:1);c.rotate(-.41);
  const head=-2.85+4.45*(1-Math.pow(1-clamp01(q*1.48),2));
  const tail=-2.85+4.45*ease(ramp(.06,1,q));
  const grow=Math.sin(PI*q)**.48;
  c.globalAlpha*=1-ramp(.68,1,q);
  for(let j=0;j<5;j++){
    const radius=(1+(j>=3 ? .018*j:0))*r;
    const thickness=[.36,.19,.084,.024,.013][j]*grow*r;
    c.fillStyle=[color+"45",color,"#fffdef","#fff7cc",color][j];
    c.beginPath();
    c.ellipse(0,0,radius,radius*.48,0,tail,head);
    for(let k=22;k>=0;k--){
      const v=k/22;
      const a=tail+v*(head-tail),d=radius-thickness*Math.sin(v*PI)*(.35+.8*v);
      c.lineTo(d*Math.cos(a),d*.48*Math.sin(a));
    }
    c.fill();
  }
  c.restore();
}

function fire(c,x,y,r,age) {
  if(age<0 || age>=1)return;
  c.save();
  const high=Math.sin(Math.pow(age,.62)*PI);
  const flick=age*age;
  for(let i=0;i<11;i++){
    const v=noise(i+30);
    const px=x+r*((v-.5)*1.17+.22*flick),py=y-r*age*(.45+noise(i)*1.15);
    glow(c,px,py,r*(.21+.29*age),i%2?"#4e3c39":"#392a2c",.83*high);
  }
// Draw one continuous front with a dark edge and hotter, shorter cores.
  // All tongues use a shared wind phase, but their burn rates are staggered.
  const gust=Math.sin(8*age)*.11+flick*.25;
  c.translate(x,y);
  c.scale(r,r);
  glow(c,0,-.23,.94*high,"#f43c06",.47*high);
  for(let j=0;j<3;j++) {
    const height=[1,.77,.43][j]*high;
    const grad=c.createLinearGradient(0,.06,0,-height*1.32);
    const shades=[
      ["#c60f04b5","#e32201cf","#ef3e03b0","#cf240434"],
      ["#ff6116fc","#ff8705fa","#f73702df","#ff611685"],
      ["#fffde2ff","#fff963fc","#ffbc12ec","#ff900a75"]
    ][j];
    for(let k=0;k<4;k++)grad.addColorStop([0,.22,.56,1][k],shades[k]);
    c.fillStyle=grad;
    c.globalAlpha=Math.min(1,high*1.44);
    const n=9, radi=.68-.09*j;
    c.beginPath();c.moveTo(-radi,0);
    for(let i=0;i<n;i++) {
      const a=i/n, l=(2*a-1)*radi, d=2*radi/n;
      const wave=age*(11+3*noise(i))+i*9.41+j*.29;
      const falloff=.35+.65*Math.sin((i+.5)/n*PI);
      const h=height*falloff*(.56+.55*noise(i+7.5)+.22*Math.sin(wave*1.52));
      const fork=d*(.34+Math.sin(wave)*.57)+gust*h;
      const mid=l+d*.54, end=mid+fork;
      const trough=i===n-1?0:-(.18+.05*Math.sin(i*3+wave))*height*falloff;
      c.bezierCurveTo(l+d*.05,-h*.64,mid+fork*1.48,-h*.66,end,-h*1.23);
      c.bezierCurveTo(end+d*.53,-h*.68,mid+d*.19+fork*.53,-h*.51,l+d,trough);
    }
    c.quadraticCurveTo(0,.092,-radi,0);
    c.fill();
  }
  c.globalAlpha=1;c.globalCompositeOperation="lighter";
  glow(c,0,-.16,high*.7,"#ff9e27",.65*high);
  for(let i=0;i<15;i++){
    const a=(noise(i+91)+age*1.32)%1;
    const px=(noise(i*2.31)-.5)*1.4+a*gust, py=-a*(.91+noise(i+22));
    c.globalAlpha=high*Math.sin(a*PI);
    streak(c,px,py,gust*.21+.1*Math.sin(9*age+3*i),-.05-noise(2*i)*.13,.013,i%2?"#ffbd31":"#ff6309");
  }
  c.restore();
}

function thunder(c,x,y,size,p) {
  if(p<0||p>1)return;
  c.save();
  const flash=Math.sin((p+.04)*PI)**2;
  const frame=Math.floor(p*8);
  function path(px,py,tx,ty,n,seed,weight,fork) {
    const dx=tx-px,dy=ty-py;
    c.beginPath();c.moveTo(px,py);
    const splits=[];
    for(let i=1;i<=n;i++){
      const q=i/n, jit=(noise(i+seed)-.5)*size*(fork?26:52)*Math.sin(q*PI);
      const ex=px+dx*q+jit,ey=py+dy*q;
      c.lineTo(ex,ey);
      if(!fork && (i===4 || i===9))splits.push([ex,ey]);
    }
    c.lineJoin="round";
    for(const [w,tone] of [[19,"#3a82ff38"],[9,"#54bbffa2"],[3.5,"#c8fbff"],[1.7,"#ffffff"]]) {
      c.lineWidth=w*weight*size;c.strokeStyle=tone;c.stroke();
    }
    for (let i=0;i<splits.length;i++) {
      const [bx,by]=splits[i];
      path(bx,by,bx+(i?-58:60)*size,by+72*size,7,seed*3+i,.4,true);
    }
  }
  c.globalAlpha=(.66+.34*flash)*(1-ramp(.62,1,p));
  path(x+size*55,y-size*340,x,y,18,frame,1,false);
  c.globalCompositeOperation="lighter";
  glow(c,x,y,72*size,"#56c9ff",.82);
  c.restore();
}

function arrow(c,x,y,angle,s,large) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
  const len=large?71:39;
  const g=c.createLinearGradient(-2*len,0,0,0);
  g.addColorStop(0,"#fff4b300");g.addColorStop(1,"#fff5cabb");
  c.fillStyle=g;c.fillRect(-2*len,-2,2*len,4);
  c.fillStyle="#371e13";c.fillRect(-len,-1,len,2);
  streak(c,-len,0,11,0,3,"#bf5527");streak(c,-9,0,13,0,large?6:3.2,"#302831");
  streak(c,-9,-.4,13,0,1.3,"#ffeeac");
  c.restore();
}

function salvo(c,src,dst,s,p,fireball=false) {
  const bolt=src.klass==="mechanic";
  const dx=dst.x-src.x;
  const dir=Math.sign(dx)||1;
  const count=fireball?3:bolt?1:6;
  for(let i=0;i<count;i++) {
    const jitter=noise(i+4)*2-1;
    const release=(fireball ? .29:.232)+i*.011;
    const q=(p-release)/(.484+i*.007-release);
    if(q<0||q>1)continue;
    const x=src.x+s*dir*23,y=src.y-s*(fireball?58:44)+s*jitter*16;
    const vx=dst.x-x+s*27*jitter, vy=dst.y-32*s-y+s*11*jitter;
    const arc=s*(bolt?18:fireball?84:51)*(1+jitter*.46);
    const xx=x+vx*q,yy=y+vy*q-arc*4*q*(1-q);
    if(fireball) {
      for(let l=8;l>=0;l--) {
        const z=Math.max(0,q-.018*l);
        glow(c,x+vx*z,y+vy*z-arc*4*z*(1-z),s*(22-l*1.9),"#ff5313",1-l*.105);
      }
      glow(c,xx,yy,s*12,"#fff6a0");
      streak(c,xx,yy,-vx*.054,-(vy-4*arc*(1-2*q))*.054,4*s,"#fff6b2");
    } else arrow(c,xx,yy,Math.atan2(vy-4*arc*(1-2*q),vx),s,bolt);
  }
}

function halo(c,x,y,r,q,color) {
  if(q<0||q>=1)return;
  c.save();c.translate(x,y);
  c.globalAlpha=Math.sin(q*PI);
  glow(c,0,-r*.49,r,color,.46);
  for(let j=0;j<3;j++){
    const w=(.52+.49*q-.075*j)*r;
    c.beginPath();c.ellipse(0,-r*.28*j*q,w,.26*w,0,0,tau);
    c.strokeStyle=j?color:"#ffffec";c.lineWidth=(j?1:2.4)*r/63;c.stroke();
  }
  for(let j=0;j<16;j++){
    const dx=Math.cos(j*2.65)*r*.72;
    streak(c,dx,-r*(q*1.3+noise(j)*.5),r*.028,r*(.22+.47*noise(2*j)),1.7,color);
  }
  c.restore();
}

function wake(c,x,y,s,dir,p) {
  for(let j=0;j<11;j++){
    const age=p*1.96-(j/11);
    if(age<0||age>1)continue;
    glow(c,x-dir*age*s*(24+j*5),y-s*(4+age*19+8*noise(j)),s*(15+age*26),
      j%2?"#dfbc83":"#f4e4b1",.61*Math.sin(PI*age));
  }
}

function shadeFor(a) {
  if(a.heal)return tint.jade;
  if(a.fire)return tint.red;
  if(a.indirect || a.src.klass==="cavalry")return tint.ice;
  return a.src.side?"#ff9162":tint.gold;
}

function paintStrike(c,a,p,s) {
  const {src,targets,ranged,heal,fire:hot,indirect,main,follow}=a;
  const dir=src.side?-1:1, accent=shadeFor(a);
  const spell=!!main.skill;
  const active=spell||main.kind==="crit";
  if(indirect && p<.54){
    const q=ramp(.02,.5,p);
    halo(c,src.x,src.y-2*s,54*s,q,accent);
    glow(c,src.x+dir*29*s,src.y-s*55,34*s,accent,Math.sin(q*PI));
  }
  for(const {u,e} of targets) {
    const x=u.x-dir*12*s,y=u.y-36*s;
    const hit=(p-.5)/.48;
    const miss=e.kind==="miss", guard=e.kind==="block";
    if(heal) {
      halo(c,x,u.y-4*s,76*s,ramp(.1,.96,p),accent);
      continue;
    }
    if(hot || (ranged&&!indirect))salvo(c,src,u,s,p,hot);
    if(indirect && !hot && !miss)thunder(c,x,y,s,(p-.42)/.32);
    if(!ranged && !guard) {
      const q=(p-.372)/.36;
      const r=(src.id==="pw_wei_60"?111:active?94:66)*s;
      crescent(c,x-dir*r*.46,y,r,q,dir,follow,accent);
      if (active) crescent(c,x-dir*r*.31,y+s*9,r*.73,q-.075,dir,follow,"#fffed2");
    }
    if (miss||hit<0||hit>=1) continue;
    if (hot) fire(c,x,u.y-6*s,s*(spell?104:66),hit);
    if (guard) halo(c,x,u.y,68*s,hit,"#c6eeff");
    sparks(c,x,y,(active?88:61)*s,hit,guard?"#bfeaff":accent,active?23:11);
    if (hit<.58) {
      const k=1-hit/.58;
      const r=(guard?42:active?78:47)*s*k;
      c.save();c.globalCompositeOperation="lighter";
      glow(c,x,y,r,accent,k*.9);glow(c,x,y,r*.6,"#fff4b3",k);
      c.globalAlpha=k;
      for(let j=0;j<6;j++){
        const phi=PI*j/3-.17;
        streak(c,x,y,r*(j%3?1:1.78)*Math.cos(phi),r*Math.sin(phi),3*s*k,"#fff9d8");
      }
      c.restore();
    }
  }
}

function wind(c,w,h,t,rich=false) {
  const leaf=Math.max(1,w/700);
  for(let i=0;i<(rich?29:11);i++){
    const a=t*.000081*(.48+noise(i));
    const px=((a+noise(i+7))%1)*1.14-.07;
    const py=((a*1.35+noise(i+21.24))%1)*1.12-.06;
    const x=px*w+Math.sin(a*28+i)*.025*w,y=py*h+Math.sin(17*a+i)*leaf*6;
    const len=leaf*(1.1+3.4*noise(i*7));
    c.save();c.translate(x,y);c.rotate(18*a+4*i);
    c.globalAlpha=.39+.37*noise(i);
    c.fillStyle=i%2?"#ab4120":"#cb6823";c.beginPath();
    c.ellipse(0,0,len,Math.abs(Math.sin(39*a+i))*len*.56+.1,0,0,tau);c.fill();
    c.restore();
  }
}

const keywords="连斩 夺旗 撞阵 喝退 敛阵 夜袭 侧击 合击 设伏 冲阵 夺气 死战 惊营 夹击 追击 趁乱 潜行 死士 驰突 反斩 三击 隐击 奋击 盛击 鼓舞 擂鼓 救治 纵火 施法 战法 雷击 火矢".split(" ");
function titleInk(c,art,word,x,y,width) {
  if (word==="连斩" && usable(art.tradCut)) {
    const h=width*art.tradCut.height/art.tradCut.width;
    c.drawImage(art.tradCut,x-width/2,y-h/2,width,h);
    return;
  }
  const i=keywords.indexOf(word);
  c.save();
  c.translate(x,y);
  if (i>=0 && usable(art.letters)) {
    const sw=(art.letters.naturalWidth||art.letters.width)/4, sh=sw/2;
    const stamp=off=>c.drawImage(art.letters,(i%4)*sw,Math.floor(i/4)*sh,sw,sh,-width/2,-width/4+off,width,width/2);
    c.shadowColor="#150804";c.shadowBlur=2;c.shadowOffsetX=width*.009;c.shadowOffsetY=width*.018;
    stamp(0);
  } else {
    c.font=`900 ${width*.41}px ${crestFont}`;
    c.textBaseline="middle";c.textAlign="center";c.lineWidth=width*.012;
    c.fillStyle=tint.paper;c.strokeStyle="#2a0d08";
    c.strokeText(word,0,0,width);c.fillText(word,0,0,width);
  }
  c.restore();
}

// Two broken lines of dry brush fibres make a ragged ink edge even at 3×.
function brush(c,x,y,w,h,color,seed=1) {
  c.beginPath();c.moveTo(x,y+h*.1);
  for (let i=1;i<=53;i++) {
    const cy=y+(noise(seed+i)-.5)*h*.084;
    c.lineTo(x+i*w/53,cy);
  }
  for(let j=0;j<18;j++) c.lineTo(x+w*(.92+.08*noise(seed+j)),y+j*h/18);
  for (let i=53;i>=0;i--) c.lineTo(x+i*w/53,y+h*(.93+noise(seed+37+i)*.072));
  c.closePath();c.fillStyle=color;c.fill();
  for(let j=0;j<13;j++) {
    const ky=y+(j%2?h:-.02*h)+(noise(j+seed)-.5)*h*.09;
    c.fillRect(x+noise(111+j)*.31*w,ky,w*(.24+noise(j)*.41),h*.008);
  }
}

function medal(c,x,y,r,angle,col) {
  c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle=col;c.fillStyle=col;
  for(const m of [1,.947,.785,.74]) {
    c.beginPath();c.arc(0,0,r*m,0,tau);c.lineWidth=r*.014;c.stroke();
  }
  for (let j=0;j<30;j++) {
    c.rotate(tau/30);
    c.lineWidth=r*.018;c.beginPath();
    c.moveTo(-r*.09,-r*.81);c.lineTo(-r*.09,-r*.91);c.lineTo(r*.061,-r*.91);
    c.lineTo(r*.061,-r*.84);c.lineTo(-r*.018,-r*.84);c.lineTo(-r*.018,-r*.875);c.stroke();
  }
  c.restore();
}

const lines={
  "典韦":"此门有我，谁敢再进！","贾诩":"借东风一瞬，焚尽敌阵。","赵云":"随我冲阵，直取敌旗！",
  "吕布":"挡我者，破之！","张角":"伏兵已至，起！","张辽":"夜深，正好破营。","黄忠":"弦响之时，胜负已分。",
  "张梁":"合兵一处，破其阵脚！","曹操":"此战，我自有计。"
};
function paintCall(c,art,who,q,w,h,variant="") {
  if(q<0||q>=1)return;
  const {name,face,spell,skill,side}=who;
  const ace=["赵云","贾诩","张角","吕布"].indexOf(name);
  const custom=name==="典韦" && usable(art.shout);
  const dir=side?-1:1, magic=spell==="施法";
  const color=magic?"#69efff":side?"#ff8b4e":"#f9ca62";
  const enter=1-Math.pow(1-ramp(0,.24,q),3), out=Math.pow(ramp(.82,1,q),2);
  const light=Math.sin(Math.PI*ramp(0,.45,q));
  const zoom=Math.min(w/1000,h/421);
  c.save();
  c.globalAlpha*=Math.min(1,enter*2,1-out);
  c.fillStyle="#100f16a8";c.fillRect(0,0,w,h);
  c.translate(w*.5,h*.5);c.scale(zoom,zoom);
  c.rotate(-.057);
  const slide=(1-enter)*-440*dir+out*685*dir;
  c.translate(slide,0);
  const rw=w/zoom;
  const ink=c.createLinearGradient(0,-127,0,134);
  ink.addColorStop(0,"#050a0e");ink.addColorStop(.45,magic?"#163649":side?"#4d1710":"#303132");ink.addColorStop(1,"#07090b");
  brush(c,-rw*.76,-115,rw*1.56,236,ink);
  for (const j of [-1,1]){
    c.save();c.globalAlpha*=.9;
    c.fillStyle=color;c.fillRect(-rw*.8,114*j,rw*1.6,2);
    c.fillStyle="#ffebaa80";c.fillRect(-rw*.8,109*j,rw*1.6,1);
    c.restore();
  }
  for(let i=0;i<39;i++){
    const y=(noise(i+43)-.5)*228;
    const x=(((noise(i+100)+q*.74)%1)-.5)*1350;
    streak(c,x,y,-240*dir,0,.6+noise(i+6),i%6?"#f4e2c417":"#f6e19a5a");
  }
  glow(c,50,0,203,color,.25+.37*light);
  medal(c,50,-2,119,q*.29,color+"a4");
  c.save();
  c.translate(-221-71*(1-enter)+31*q,-27);
  c.rotate(.057);
  if(custom){
    c.scale(-1,1);c.drawImage(art.shout,-274,-163,506,337);
  } else if (ace>=0 && usable(art.aces)) {
    const sw=(art.aces.naturalWidth||art.aces.width)/2,sh=(art.aces.naturalHeight||art.aces.height)/2;
    c.drawImage(art.aces,(ace%2)*sw+1,Math.floor(ace/2)*sh+1,sw-2,sh-2,
      [-264,-198,-229,-248][ace],-157,482,321);
  } else if (usable(face)) {
    // Crop officers into the moving brush instead of a second card.
    c.beginPath();c.moveTo(-186,-118);c.lineTo(107,-143);c.lineTo(172,-65);
    c.lineTo(128,106);c.lineTo(-207,123);c.lineTo(-173,35);c.lineTo(-187,16);c.clip();
    c.drawImage(face,-188,-151,360,360);
    const shade=c.createLinearGradient(0,-115,0,124);
    shade.addColorStop(0,"#211c1300");shade.addColorStop(.66,"#14131312");shade.addColorStop(1,"#0d0e0ffe");
    c.fillStyle=shade;c.fillRect(-211,-150,430,306);
  } else {
    c.fillStyle=tint.paper;c.textAlign="center";c.textBaseline="middle";
    c.font=`bold 110px ${crestFont}`;c.fillText(name.slice(0,1),0,-16);
  }
  c.restore();
  brush(c,-564,48,588,68,"#140f0ef5",9);
  brush(c,-530,9,262,47,magic?"#115268":side?"#952614":"#9f3017",14);
  c.fillStyle=tint.paper;c.textAlign="left";c.textBaseline="middle";
  c.font=`bold 31px ${bodyFont}`;c.fillText(`${who.tradName||name} · ${variant||spell}`,-446,34,171);
  c.font=`bold 30px ${bodyFont}`;
  c.fillText(who.cry || lines[name] || (magic?"听我号令，破阵！":"全军听令，进！"),-442,83,432);
  c.save();c.translate(207+(1-enter)*130+q*12,0);
  const pop=1+.43*(1-enter)+.063*light;
  c.scale(pop,pop);c.rotate(-.036);
  glow(c,0,6,145,color,.39*light);
  titleInk(c,art,skill,0,-8,398);
  c.restore();
  if(q<.6) {
    const x=mix(-570,580,q/.60);
    streak(c,x,-109,-360*dir,0,2.1,"#ffeda9");glow(c,x,-109,52,color,.87);
    streak(c,-x,114,412*dir,0,1.6,"#ffe7a0");glow(c,-x,114,38,color,.83);
  }
  c.restore();
}

function paintComic(c,img,q,w,h,caption="守住此门！") {
  if (!usable(img)||q<0||q>=1) return;
  const enter=1-Math.pow(1-ramp(0,.18,q),3), leave=ease(ramp(.84,1,q));
  c.save();
  c.translate(w/2,h/2);
  const s=Math.min(w/1000,h/420);
  c.scale(s,s);c.rotate(-.037);
  c.translate(1160*(1-enter-leave),0);
  c.fillStyle="#181111";c.fillRect(-824,-201,1648,403);
  c.beginPath();c.rect(-819,-194,1638,388);c.clip();
  c.fillStyle="#fffaf1";c.fillRect(-822,-196,1644,395);
  const f=1+Math.pow(q,.68)*.145;
  c.drawImage(img,87-658*f,-312*f,1316*f,877*f);
  for(let i=0;i<44;i++) {
    const y=(noise(13+i)-.5)*510;
    const x=-786+noise(i)*179-150*(q%0.22);
    streak(c,x,y,370+noise(21+i)*338,-.42*y,noise(i+5)*8.1,"#231e1b");
  }
  c.translate(-245+(1-q)*14,29);c.rotate(-.042);
  c.fillStyle="#fff9eb";c.strokeStyle="#1e1715";c.lineWidth=3;
  c.beginPath();
  for(let i=0;i<42;i++){
    const a=tau*i/42,r=i%2 ? .85:1+noise(i)*.23;
    c.lineTo(Math.cos(a)*r*214,Math.sin(a)*r*88);
  }
  c.closePath();c.fill();c.stroke();
  c.fillStyle="#2b201d";c.font=`900 50px ${caption.includes("門")?bodyFont:crestFont}`;
  c.textAlign="center";c.textBaseline="middle";c.fillText(caption,2,2,310);
  c.restore();
}

export { sheetFor, usable, cel, shadow, soldierPose, warriorPose, companyCels, drawArmy, wind, paintCall, paintComic, paintStrike, wake, sparks, crescent, glow, streak, fire, thunder, titleInk, brush, medal };
