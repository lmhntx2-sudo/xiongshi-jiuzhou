// A short, interruptible scene for a single earned officer. The lottery and
// save have completed before the scene is mounted. This renderer owns no RNG.
import { GENERAL, portraitSrc } from "./data.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";
import { grade } from "./tavern.js?v=97f666ac0abd";

const PI=Math.PI, TAU=2*PI;
const clip=x=>Math.min(1,Math.max(0,x));
const span=(x,a,b)=>clip((x-a)/(b-a));
const ease=x=>1-(1-clip(x))**3;
const smooth=x=>clip(x)**2*(3-2*clip(x));
const rand=n=>{const v=Math.sin(n*533.911+13.72)*9173.99;return v-Math.floor(v);};
const brush='"STXingkai","Kaiti TC","KaiTi","BiauKai","STKaiti","Noto Serif SC",serif';
const gold=["#ffe8b0","#ffad35","#f66929"], purple=["#f5e5ff","#c595ff","#8558ed"];
const ready=image=>image?.complete!==false && (image?.naturalWidth||image?.width)>16 && !image.src?.startsWith("data:image/svg");
const legendary=id=>grade(id).key==="ssr";
const shotSrc=id=>"assets/art/tavern/arrival-"+id+".webp";

export function entranceMarkup(show){
  const {cards,index,preview}=show, {id}=cards[index], card=signature(id);
  const src={
    gate:"assets/art/tavern/lion-gate.webp",sky:"assets/art/tavern/pass-at-dusk.webp",
    face:portraitSrc(id),letters:"assets/art/motion/inscriptions"+Math.floor(card.index/40)+".webp",
    crest:"assets/art/motion/"+card.art+".webp"
  };
  if(legendary(id))src.hero=shotSrc(id);
  const label=grade(id).name+" · "+card.name+" · "+card.title;
  const btn=(key,name)=>`<button type="button" class="ji-btn" data-act="inn-${key}">${name}</button>`;
  return `<section class="ji-scene" tabindex="-1" role="dialog" aria-modal="true" aria-label="${label}" data-grade="${grade(id).key}">
    <div hidden>${Object.entries(src).map(([key,file])=>`<img data-layer="${key}" alt="" src="${file}">`).join("")}</div>
    <canvas aria-label="${label}">${label}</canvas>
    <div class="ji-scene-top"><span>${preview?"登场预览":cards.length===1?"群英来投":`群英来投　${index+1} / ${cards.length}`}</span>
    ${btn("skip",preview?"返回":index+1<cards.length?"全部跳过":"跳过")}</div>
    <div class="ji-stage-end">${preview?btn("again","重播登场"):btn("next",index+1<cards.length?"下一位  ›":"查看招募结果  ›")}</div>
    <i class="ji-film-progress"></i></section>`;
}

function halo(c,x,y,r,col,power,flat=1) {
  if(r<=0||power<=0)return;
  c.save();c.translate(x,y);c.scale(1,flat);c.globalCompositeOperation="lighter";
  c.globalAlpha*=clip(power);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,col);g.addColorStop(.29,col+"7a");g.addColorStop(1,col+"00");
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
}
function backdrop(c,art,w,h,t,tall,lux){
  const sky=art.sky;
  if(ready(sky)){
    const ratio=(sky.naturalWidth||sky.width)/(sky.naturalHeight||sky.height);
    const H=Math.max(h,w/ratio)*(1.12-.095*t),W=H*ratio;
    c.drawImage(sky,(w-W)*(tall?.23:.38),.5*(h-H),W,H);
  }
  if(!lux){c.fillStyle="#34136657";c.fillRect(0,0,w,h);}
  const shade=c.createLinearGradient(0,0,tall?0:w,tall?h:0);
  shade.addColorStop(0,"#08060835");shade.addColorStop(.42,"#09071112");
  shade.addColorStop(.68,lux?"#0d090adf":"#0e081edf");shade.addColorStop(1,"#050613c4");
  c.fillStyle=shade;c.fillRect(0,0,w,h);
}

// Each leaf pivots around its own fixed hinge. Project narrow strips in
// depth so the studs recede with the wood as the doors swing in.
function gates(c,img,w,h,t,col){
  const sweep=smooth(span(t,.155,.37)),close=smooth(span(t,0,.32));
  if(sweep===1)return;
  const angle=sweep*PI*.50,half=w/2,focal=w*1.15;
  const dw=Math.max(w,h*1.51)*(1+.145*close),dh=dw/1.5;
  const strip=angle>0?Math.min(64,Math.ceil(w/23)):1;
  const W=img?.naturalWidth||img?.width||1,H=img?.naturalHeight||img?.height||1;
  const halfSource=W*half/dw;
  for(const side of [-1,1]){
    c.save();c.translate(half-side*half,h/2);c.scale(side,1);
    // World coordinates in each pass start on the outer edge.
    const project=u=>focal/(focal+u*half*Math.sin(angle));
    const extent=project(1)*half*Math.cos(angle);
    if(ready(img)){
      for(let i=0;i<strip;i++){
        const u=i/strip,v=(i+1)/strip,k=project(u),l=project(v);
        const x=u*half*Math.cos(angle)*k,x1=v*half*Math.cos(angle)*l;
        const height=dh*(k+l)/2,src=side===1?W*.5-halfSource*(1-u):W*.5+halfSource*(1-v);
        c.save();
        if(side===-1){c.translate(x+x1,0);c.scale(-1,1);}
        c.drawImage(img,src,0,halfSource/strip,H,x,-height/2,x1-x+1.1,height);
        c.restore();
      }
    }else{
      c.fillStyle="#45160e";c.fillRect(0,-h*.5,extent,h);
    }
    const shadow=c.createLinearGradient(0,0,Math.max(1,extent),0);
    shadow.addColorStop(0,"#060406c8");shadow.addColorStop(1,"#10050505");
    c.fillStyle=shadow;c.fillRect(0,-h*.5,extent,h);
    c.fillStyle="#08050acc";c.globalAlpha=1-.95*smooth(span(t,0,.085))+.2*sweep;
    c.fillRect(0,-h*.5,extent,h);
    const power=smooth(span(t,.042,.174))*(1-sweep**2);
    c.globalAlpha=power;
    c.fillStyle=col[0];c.fillRect(extent-1.5,-h*.5,3,h);
    halo(c,extent,0,h*.81,col[1],power*.26,1);
    c.restore();
  }
  const crack=smooth(span(t,.055,.175))*(1-sweep);
  halo(c,half,.49*h,w*.43,col[0],crack,.024);
  halo(c,half,.49*h,h*.25,col[1],crack,.29);
}

function constellation(c,x,y,r,p,t,col,seed){
  if(p<=0)return;
  c.save();c.translate(x,y);c.rotate(-.31+t*.31+seed*.145);
  c.globalAlpha=.77*p;c.strokeStyle=col[0];c.lineWidth=Math.max(.65,r*.0032);
  for(const radius of [.805,.833,.983,1]){
    c.beginPath();c.arc(0,0,r*radius,-PI*.5,-PI*.5+TAU*p);c.stroke();
  }
  for(let j=0;j<72*p;j++){
    const long=j%9===0;
    c.rotate(TAU/72);
    c.beginPath();c.moveTo(0,r*.975);c.lineTo(0,r*(long?.84:j%3===0?.908:.949));c.stroke();
    if(long){
      c.save();c.translate(0,r*.884);c.rotate(PI/4);
      c.fillStyle=col[0];c.fillRect(-.015*r,-.015*r,.03*r,.03*r);c.restore();
    }
  }
  c.restore();
}
function flight(c,w,h,t,colors,seed){
  const size=Math.min(w,h)/700,burst=span(t,.15,.68),phase=1-(1-burst)**2.75;
  c.save();c.globalCompositeOperation="lighter";
  for(let j=0;j<128;j++){
    const n=j*7+seed,depth=rand(n+1),rad=(.42+3*depth**3)*size;
    const lift=rand(n+4)+t*(.17+depth*.5),a=(rand(n+5)+.09*t)*TAU;
    const pulse=j<70 && t>=.15&&burst<1;
    const x=pulse?w*(.5+Math.cos(a)*phase*(.15+.72*depth)):
      (rand(n+3)+t*.08+Math.sin(lift*6)*.046)%1*w;
    const y=pulse?h*(.5+Math.sin(a)*phase*(.19+.65*depth)+.1*burst*burst):
      (1-(lift%1))*h;
    c.globalAlpha=pulse?Math.sin(PI*burst)**.6:Math.sin(PI*(lift%1))**2*(.24+depth*.55);
    c.fillStyle=colors[j%3];
    c.save();c.translate(x,y);c.rotate(pulse?a:a+t*7);
    c.fillRect(-rad,-rad*.5,rad*(pulse?2+7*(1-phase):2.65),rad);
    c.restore();
  }
  c.restore();
}
function officerPainting(c,art,w,h,t,tall,lux,col,card) {
  const enter=ease(span(t,.235,.495)),arrive=smooth(span(t,.27,.425));
  if(enter<=0)return;
  const cutout=lux&&ready(art.hero),face=cutout?art.hero:art.face;
  const size=tall?Math.min(w*1.15,h*.78):Math.min(w*.746,h*1.33);
  const x=w*(tall?.48:.31),y=h*(tall?.339:.52);
  const drift=1+.055*(t-.5);
  const wide=size*(1.35-.35*enter)*drift;
  const radius=size*(tall?.34:.323);
  halo(c,x,y-radius*.21,radius*1.35,col[1],enter*.45);
  constellation(c,x,y,radius*(1.27-.27*enter),ease(span(t,.213,.559)),t,col,card.index);
  // The same crest and school used in an officer's battle cut-in.
  if(ready(art.crest)){
    const tile=card.tile,S=(art.crest.naturalWidth||art.crest.width)/4;
    c.save();c.translate(x+radius*.69,y-radius*.33);
    c.rotate(-.34*(1-enter)+.045*Math.sin(t*4));c.globalAlpha=.58*enter;
    const L=radius*(1.58-.38*enter);
    c.drawImage(art.crest,(tile%4)*S+3,Math.floor(tile/4)*S+3,S-6,S-6,-L/2,-L/2,L,L);
    c.restore();
  }
  c.save();
  c.translate(x-(1-enter)*w*.18+size*.024*(t-.5),y+size*.057*(1-enter));
  c.globalAlpha=enter;
  if(ready(face)){
    if(cutout){
      c.drawImage(face,-wide/2,-wide/3,wide,wide*2/3);
    }else{
      const r=wide*.248;
      c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
      c.drawImage(face,-r,-r,2*r,2*r);
      const g=c.createRadialGradient(0,0,r*.59,0,0,r);
      g.addColorStop(0,"#12111c00");g.addColorStop(1,"#190d2cb5");c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
      c.strokeStyle=col[0];c.lineWidth=r*.009;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
    }
  }
  c.restore();
  const foreground=c.createLinearGradient(0,0,0,h);
  foreground.addColorStop(0,"#03030a22");foreground.addColorStop(tall?.378:.68,"#09050d00");
  foreground.addColorStop(tall?.60:.92,lux?"#10080bd9":"#0d071ed9");foreground.addColorStop(1,"#08070bfa");
  c.fillStyle=foreground;c.fillRect(0,0,w,h);
  // Sweeping weapon glint, in the officer's own palette.
  const stroke=span(t,.289,.53);
  if(stroke>0&&stroke<1){
    c.save();c.translate(x,y+size*.09);c.rotate(-.29);c.globalCompositeOperation="lighter";
    const k=Math.sin(stroke*PI)**2,head=(stroke-.45)*size*1.65;
    const g=c.createLinearGradient(head-.76*size,0,head,0);
    g.addColorStop(0,card.inks[0]+"00");g.addColorStop(.85,card.inks[0]);g.addColorStop(1,"#fffbe6");
    c.fillStyle=g;c.globalAlpha=k;
    c.beginPath();c.moveTo(head,0);c.quadraticCurveTo(head-size*.36,16,head-size*.75,0);
    c.quadraticCurveTo(head-size*.29,-6,head,0);c.fill();
    halo(c,head,0,size*.45,card.inks[1],k,.021);
    halo(c,head,0,size*.092,card.inks[0],k,.6);c.restore();
  }
  if(arrive<1){c.fillStyle=`rgba(12,5,8,${(1-arrive)*.64})`;c.fillRect(0,0,w,h);}
}
function lettering(c,card,letters,unit,t){
  const i=card.index%40;
  for(let j=0;j<4;j++){
    const k=ease(span(t,.429+.029*j,.59+.029*j));
    if(k<=0)continue;
    const size=unit*(1.52-.52*k);
    c.save();c.globalAlpha*=k;c.translate((j-1.5)*unit,unit*(j%2?.03:-.035)-(1-k)*unit*.42);
    if(ready(letters)){
      const W=(letters.naturalWidth||letters.width)/4,H=(letters.naturalHeight||letters.height)/10;
      c.drawImage(letters,W*(i%4)+j*W/4+.24,H*Math.floor(i/4)+.5,W/4-.48,H-1,-size/2,-size*.57,size+.35,size*1.14);
    }else{
      c.fillStyle="#fff3d4";c.font="bold "+size+"px "+brush;c.fillText(card.title[j],0,0);
    }
    c.restore();
  }
}

function title(c,card,art,w,h,t,tall,col){
  if(t<=.32)return;
  const s=tall?Math.min(w/405,h/740):Math.min(w/1110,h/620);
  const center=w*(tall?.5:.759),y=h*(tall?.689:.486);
  const gold=grade(card.id).key==="ssr";
  c.save();c.translate(center,y);c.scale(s,s);c.textAlign="center";c.textBaseline="middle";
  const progress=ease(span(t,.33,.47));
  const scale=tall?.79:1;
  c.scale(scale,scale);
  c.globalAlpha=progress;
  c.shadowColor="#0e0609";c.shadowBlur=8;
  // Grade and unit are typeset separately so the two- and three-character
  // names keep the same character height on both wide and narrow screens.
  const label=grade(card.id).name+"　·　"+GENERAL[card.id].troop;
  c.font="bold 23px "+brush;c.fillStyle=col[0];c.fillText(label,0,-131,186);
  for (const dir of [-1,1]){
    c.save();c.scale(dir,1);
    const ink=c.createLinearGradient(94,0,212,0);ink.addColorStop(0,col[0]);ink.addColorStop(1,col[1]+"00");
    c.fillStyle=ink;c.fillRect(96,-132,117*progress,1);
    c.translate(96,-131);c.rotate(.785);c.fillRect(-3,-3,6,6);c.restore();
  }
  const unit=card.name.length>2?101:112;
  c.font="bold "+unit+"px "+brush;
  const sheen=c.createLinearGradient(0,-106,0,2);
  sheen.addColorStop(0,col[0]);sheen.addColorStop(.42,"#fffdec");sheen.addColorStop(.69,col[0]);sheen.addColorStop(1,col[1]);
  for(const [i,ch] of [...card.name].entries()){
    const p=ease(span(t,.329+i*.026,.502+i*.026));
    if(p<=0)continue;
    c.save();c.translate((i-(card.name.length-1)/2)*unit*.98-15,-50+(i%2?3:-1));
    const zoom=1+.52*(1-p);
    c.globalAlpha*=p;c.scale(zoom,zoom);c.rotate(-.04+.14*(p-1));
    c.shadowBlur=8;c.shadowOffsetY=4;c.fillStyle=sheen;
    c.fillText(ch,0,0);c.restore();
  }
  const stamp=ease(span(t,.514,.593));
  if(stamp>0){
    c.save();c.translate(card.name.length*unit*.5+2,-32);c.rotate(.092);c.scale(1.5-.5*stamp,1.5-.5*stamp);
    c.globalAlpha*=stamp;c.fillStyle=gold?"#ad2917":"#662d94";c.fillRect(-14,-26,28,52);
    c.strokeStyle=col[0];c.lineWidth=1.15;c.strokeRect(-12,-24,24,48);c.font="bold 19px "+brush;c.fillStyle="#fff1cb";
    c.fillText(card.school[0],0,-10);c.fillText(card.school[1],0,11);c.restore();
  }
  // Ink and foil behind the four individually revealed calligraphic glyphs.
  const sweep=ease(span(t,.409,.564));
  if(sweep){
    c.save();c.translate(0,54);c.rotate(-.042);
    const ink=c.createLinearGradient(-186,0,188,0);
    ink.addColorStop(0,"#05030300");ink.addColorStop(.29,gold?"#67180cbd":"#34135cbb");
    ink.addColorStop(.75,gold?"#88260eb8":"#542890b8");ink.addColorStop(1,"#05030300");
    c.shadowBlur=0;c.fillStyle=ink;
    for(let n=0;n<20;n++)c.fillRect(-190+rand(n)*31,-27+n*2.87,(337+rand(n+13)*39)*sweep,2.8+rand(n+6)*4.5);
    c.shadowBlur=3;c.shadowOffsetY=3;lettering(c,card,art.letters,55,t);c.restore();
  }
  const quote=smooth(span(t,.56,.706));
  c.globalAlpha=quote;c.font="bold 22px "+brush;c.fillStyle=col[0];
  c.fillText("「"+card.cry+"」",0,134+(1-quote)*13,405);c.restore();
}

export function paintArrival(c,art,id,t,w,h){
  const card=signature(id),lux=legendary(id),col=lux?gold:purple,tall=w<h*1.075;
  c.save();c.fillStyle="#08060c";c.fillRect(0,0,w,h);
  if(t>.147){
    backdrop(c,art,w,h,t,tall,lux);
    officerPainting(c,art,w,h,t,tall,lux,col,card);
    title(c,card,art,w,h,t,tall,col);
  }
  if(t<.37)gates(c,art.gate,w,h,t,col);
  const pulse=Math.sin(PI*span(t,.131,.306))**2;
  if(pulse>.001){
    halo(c,w/2,h/2,Math.max(w,h)*.72,col[1],pulse*.94);
    halo(c,w/2,h/2,w*.66,col[0],pulse,.06);
    halo(c,w/2,h/2,w*.23,col[0],pulse*.97,1.4);
  }
  flight(c,w,h,t,col,card.index*71);
  const border=Math.min(h*.053,w*.048)*smooth(span(t,0,.09));
  c.fillStyle="#050408";c.fillRect(0,0,w,border);c.fillRect(0,h-border,w,border);
  c.restore();
}
// Mount only the active shot. A slow image can delay the start briefly but
// never block the result. Time stops while the tab is hidden or suspended.
export function playArrival(node,show,advance){
  const canvas=node.querySelector("canvas"), c=canvas.getContext("2d",{alpha:false});
  const bar=node.querySelector(".ji-film-progress");
  const art=Object.fromEntries([...node.querySelectorAll("img[data-layer]")].map(el=>[el.dataset.layer,el]));
  const id=show.cards[show.index].id;
  const duration=(legendary(id)?4250:3300)*(show.index>0?.74:1);
  let paused=document.hidden,disposed=false,frame=0,last=0,elapsed=0,started=false,done=false;
  let timer=0;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  function paint(){
    if(disposed||!c||!node.isConnected)return;
    const w=node.clientWidth,h=node.clientHeight;
    if(w<2||h<2)return;
    const dpr=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1850000/(w*h)));
    const x=Math.round(w*dpr),y=Math.round(h*dpr);
    if(canvas.width!==x||canvas.height!==y){canvas.width=x;canvas.height=y;}
    c.setTransform(x/w,0,0,y/h,0,0);
    const p=reduced.matches?1:clip(elapsed/duration);
    paintArrival(c,art,id,p,w,h);
    node.classList.toggle("arrived",p>.63);bar.style.transform="scaleX("+p+")";
  }
  function draw(time){
    frame=0;
    if(disposed || paused || done || !node.isConnected)return;
    if(last)elapsed+=Math.min(96,time-last);
    last=time;
    paint();
    if(elapsed>=duration || reduced.matches || !c){
      done=true;
      if(!show.preview)advance();
    } else frame=requestAnimationFrame(draw);
  }
  function wake(){
    if(disposed||started)return;
    clearTimeout(timer);started=true;
    if(!paused)frame=requestAnimationFrame(draw);
  }
  function visibility(){
    paused=document.hidden;last=0;
    cancelAnimationFrame(frame);frame=0;
    if(!paused&&started&&!done)frame=requestAnimationFrame(draw);
  }
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("resize",paint);
  timer=setTimeout(wake,700);
  const loads=Object.values(art).map(im=>im.decode?.());
  Promise.allSettled(loads).then(()=>{wake();if(done&&!disposed)paint();});
  node.focus({preventScroll:true});
  return ()=>{
    disposed=true;clearTimeout(timer);cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange",visibility);
    window.removeEventListener("resize",paint);
  };
}
