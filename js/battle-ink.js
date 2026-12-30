// The portrait strip and the paper cut-in correspond to one turn, not one
// damage number. These use pre-set type so the brushwork survives on mobile.
import { brush, glow, medal, streak, usable, paintCall, paintComic } from "./battle-paint.js?v=97f666ac0abd";

const PI=Math.PI, TAU=2*PI;
const clamp=n=>Math.min(1,Math.max(0,n));
const seg=(a,b,p)=>clamp((p-a)/(b-a));
const seed=t=>{const n=Math.sin(317*t+87.16)*33107;return n-Math.floor(n)};
const font='"STXingkai","Kaiti TC","KaiTi","Songti SC","Noto Serif SC",serif';

export function emblem(c,art,card,x,y,diam,angle=0,flip=1,alpha=1) {
  if(!(alpha>0 && diam>.01))return;
  const asset=art[card.art];
  c.save();c.translate(x,y);c.rotate(angle);c.scale(flip,1);
  c.globalAlpha*=clamp(alpha);
  if(usable(asset)){
    const cols=card.skin?3:4;
    const s=(asset.naturalWidth||asset.width)/cols,margin=card.art==="spirits"?3:1.6;
    c.drawImage(asset,(card.tile%cols)*s+margin,Math.floor(card.tile/cols)*s+margin,s-2*margin,s-2*margin,-diam/2,-diam/2,diam,diam);
  }else{
    // A readable ink crest for a slow or missing atlas.
    c.scale(flip,1);
    c.textAlign="center";c.textBaseline="middle";c.font="900 "+diam*.63+"px "+font;
    c.fillStyle=card.inks[1];c.strokeStyle=card.inks[2];c.lineWidth=diam*.05;
    c.strokeText(card.title[0],0,0);c.fillText(card.title[0],0,0);
  }
  c.restore();
}
function inscription(c,art,card,q){
  const idx=card.index%40,atlas=art["inscriptions"+Math.floor(card.index/40)];
  const pulse=Math.sin(PI*seg(.07,.45,q));
  const span=437;
  c.save();c.translate(210,-10);c.rotate(-.044);
  c.shadowColor="#1a0e07";c.shadowOffsetY=6;c.shadowOffsetX=3;c.shadowBlur=3;
  for(let k=0;k<4;k++){
    const show=1-(1-seg(k*.033,.213+k*.033,q))**3;
    const gain=1+(.85*(1-show))+.049*pulse;
    c.save();c.globalAlpha*=show;
    c.translate((k-1.5)*span/4, (k%2?6:-7)+62*(show-1));
    c.scale(gain,gain);
    if(!card.skin && usable(atlas)){
      const w=(atlas.naturalWidth||atlas.width)/4,h=(atlas.naturalHeight||atlas.height)/10;
      const left=w*(idx%4),y=h*Math.floor(idx/4);
      // Each glyph has its own stagger, without moving the neighbouring strokes.
      c.drawImage(atlas,left+w*k/4+.22,y+.5,w/4-.44,h-1,-span/8,-span*.141,span/4+.6,span*.282);
    }else{
      c.fillStyle=card.inks[1];c.textBaseline="middle";c.textAlign="center";
      c.font="bold 102px "+font;c.fillText(card.title[k],0,0,111);
    }
    c.restore();
  }
  c.restore();
}

function croppedFace(c,img,x,y,r,lift=0) {
  const w=img.naturalWidth||img.width;
  const h=img.naturalHeight||img.height||w;
  c.drawImage(img,1,1,Math.max(1,w-2),Math.max(1,h-2),x-r/2,y-r/2+lift,r,r);
}

function opening(c,art,a,q){
  const {card,who}=a;
  const [main,light,dark]=card.inks, dir=who.side?-1:1;
  const enter=1-(1-seg(0,.23,q))**3,exit=seg(.81,1,q)**2;
  const blink=Math.sin(PI*seg(0,.48,q));
  const offset=(enter-1)*470+exit*590;
  c.globalAlpha*=Math.min(1,2*enter,1-exit);
  c.translate(offset*dir,0);c.rotate(-.049*dir);
  const bg=c.createLinearGradient(0,-138,0,125);
  bg.addColorStop(0,"#141113");bg.addColorStop(.41,dark);bg.addColorStop(.93,"#0e0c10");bg.addColorStop(1,"#150b08");
  brush(c,-1012,-128,2042,266,bg,card.index);
  for(const j of [-1,1]){
    c.fillStyle=light;c.fillRect(-944,j*123,1888,2);
    c.fillStyle=main+"9b";c.fillRect(-944,j*118,1888,1.7);
  }
  glow(c,150,0,251,main,.31+.33*blink);
  for(let i=0;i<42;i++){
    const y=(seed(i*5)-.5)*239;
    const x=((seed(i+card.index)+q*(.33+.54*seed(i)))%1-.5)*1790;
    streak(c,x*dir,y,-233*dir,0,.35+seed(i+42),i%5?light+"25":main+"84");
  }
  medal(c,-45,1,112,dir*q*.45,main+"84");
  // On the four existing hero cut-outs, keep the original silhouette.
  const ace=["zhaolin","jiaxu","zhangjiao","qiantao"].indexOf(card.id);
  c.save();
  c.translate(-242+(enter-1)*98+24*q,-20);c.rotate(.045*dir);
  if(!card.skin && ace>=0 && usable(art.aces)){
    const sw=(art.aces.naturalWidth||art.aces.width)/2,sh=(art.aces.naturalHeight||art.aces.height)/2;
    c.drawImage(art.aces,ace%2*sw+2,Math.floor(ace/2)*sh+2,sw-4,sh-4,[-238,-214,-221,-237][ace],-163,472,315);
  }else if(usable(who.face)){
    c.save();
    c.beginPath();
    c.moveTo(-232,-30);c.lineTo(-172,-151);c.lineTo(-16,-170);c.lineTo(181,-130);
    c.lineTo(161,-103);c.lineTo(204,-108);c.lineTo(144,11);c.lineTo(182,3);
    c.lineTo(126,134);c.lineTo(-223,147);c.lineTo(-159,15);c.closePath();c.clip();
    croppedFace(c,who.face,-4,0,429+q*37,46);
    const g=c.createLinearGradient(-144,-40,21,113);
    g.addColorStop(0,"#17141100");g.addColorStop(.46,"#13121500");g.addColorStop(1,dark+"91");
    c.fillStyle=g;c.fillRect(-235,-177,462,342);
    c.restore();
    for(let j=0;j<6;j++)streak(c,172+seed(j)*46,-128+j*11,-81,133,1+seed(j)*2,light+"b2");
  }else emblem(c,art,card,0,1,254,-.08);
  c.restore();
  brush(c,-544,59,566,68,"#0c0c0ef9",4);
  brush(c,-541,9,309,54,who.side?"#9e2e19":dark,34);
  c.fillStyle="#ffe6ac";c.textAlign="left";c.textBaseline="middle";
  c.font="bold 34px "+font;c.fillText(card.name+" · "+card.school,-444,36,204);
  c.font="bold 30px "+font;
  c.fillStyle="#fff1d6";c.fillText(card.skill+"  /  "+card.about.replace(/[。，].*/,""),-443,90,405);
  c.save();c.translate((1-enter)*125+q*9,0);inscription(c,art,card,q);c.restore();
  const edge=-610+1240*seg(.13,.70,q);
  if(q<.71){glow(c,edge,-122,62,main,.89);streak(c,edge,-122,-350,0,3,light)}
}

function inset(c,art,a,q){
  const {who,card}=a, [main,light,dark]=card.inks;
  const enter=1-(1-seg(0,.19,q))**3,exit=seg(.83,1,q)**2;
  c.translate((1-enter-exit)*1142*(who.side?-1:1),0);c.rotate(.018);
  c.fillStyle="#180f0c";c.fillRect(-1040,-195,2080,390);
  c.beginPath();c.rect(-1040,-185,2080,370);c.clip();
  c.fillStyle="#f4ead3";c.fillRect(-1040,-185,2080,370);
  // A torn two-panel spread. Only the camera and the ink marks move here.
  if(usable(who.face)){
    c.save();c.beginPath();c.moveTo(-53,188);c.lineTo(78,-187);
    c.lineTo(631,-187);c.lineTo(635,190);c.closePath();c.clip();
    const f=620+q*117;
    if("filter" in c)c.filter="grayscale(1) contrast(1.78)";
    croppedFace(c,who.face,267-27*q,5,f,f*.17);
    if("filter" in c)c.filter="none";
    c.globalCompositeOperation="multiply";
    c.fillStyle="#f8e9ca";c.fillRect(-102,-209,745,422);
    for(let i=0;i<73;i++)streak(c,50+i*11,-186,-31-i*.15,31+seed(i+2)**5*166,1.8,"#1d172265");
    c.restore();
  }
  streak(c,80,-201,-147,415,10,"#23150d");
  streak(c,59,-204,-147,415,3,"#5f3228");
  c.save();c.translate(-329+11*enter,-69);c.rotate(-.097);
  medal(c,0,0,123,-.12+q*.6,dark+"5c");
  emblem(c,art,card,7,-2,190+q*41,.095,1,.94);
  c.restore();
  for(let i=0;i<80;i++){
    const z=i%2?1:-1,x=z*(573+seed(i+11)*123-82*q),y=(seed(i*7.84)-.5)*444;
    streak(c,x,y,-z*(119+seed(i*73)*293),-y*.53,.6+seed(i+17)*6,"#25191adc");
  }
  c.save();c.translate(-228+(1-q)*12,72);c.rotate(-.044);
  c.fillStyle="#fff9e9";c.strokeStyle="#241913";c.lineWidth=4;
  c.beginPath();
  for(let i=0;i<48;i++){
    const angle=TAU*i/48,r=i%2?.84:.96+seed(card.index+i)*.18;
    c.lineTo(Math.cos(angle)*r*250,Math.sin(angle)*r*91);
  }
  c.closePath();c.fill();c.stroke();
  c.textAlign="center";c.textBaseline="middle";c.fillStyle="#201917";
  c.font="900 47px "+font;
  const split=card.cry.replace(/[！。]$/,"").split(/[，、]/);
  if(split.length===2){
    c.fillText(split[0]+"，",0,-24,345);
    c.fillText(split[1]+card.cry.slice(-1),0,24,345);
  }else c.fillText(card.cry,0,0,384);
  c.restore();
  const px=408;
  brush(c,px,-202,70,196,"#9c2017",42);
  c.fillStyle="#ffedcc";c.textAlign="center";c.textBaseline="middle";
  c.font="bold 38px "+font;
  for(const [i,ch] of Array.from(card.name).entries())c.fillText(ch,px+32,-142+43*i,47);
  c.fillStyle=main+"a8";c.fillRect(-617,-185,1234,3);
  c.fillStyle=light;c.fillRect(-617,182,1234,2);
}

export function announce(c,art,a,t,w,h) {
  const panel=t>=a.portrait;
  const q=panel?(t-a.portrait)/a.panel:t/a.portrait;
  if(!a.card || !a.card.skin && a.card.model==="dian" && usable(art.comic)){
    if(!panel)paintCall(c,art,a.who,q,w,h);
    else paintComic(c,art.comic,q,w,h);
    return;
  }
  c.save();
  const v=Math.min(w/1000,h/516);
  c.globalAlpha=clamp(Math.min(t/95,(a.lead-t)/91));
  c.fillStyle="#0d0b14a4";c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);
  c.scale(v,v);
  if(panel && a.card.skin)regalia(c,art,a,q);
  else if(panel)inset(c,art,a,q);
  else opening(c,art,a,q);
  c.restore();
}

// A second camera cut for ceremonial gear. Preserve the champion's
// portrait, while the spirit illustration travels on a separate layer.
function regalia(c,art,a,q){
  const {card,who}=a,[color,hi,ink]=card.inks;
  const sweep=1-(1-seg(0,.24,q))**3,exit=seg(.78,1,q)**2;
  c.translate((1-sweep-exit)*985,0);c.rotate(-.048);
  c.save();
  c.beginPath();c.rect(-980,-180,1960,360);c.clip();
  const shade=c.createLinearGradient(-480,0,425,0);
  shade.addColorStop(0,"#080c13");shade.addColorStop(.37,ink);shade.addColorStop(1,"#0c1017");
  c.fillStyle=shade;c.fillRect(-980,-182,1960,364);
  if(usable(who.face)){
    c.save();c.beginPath();c.moveTo(21,-187);c.lineTo(596,-187);
    c.lineTo(540,187);c.lineTo(152,187);c.closePath();c.clip();
    croppedFace(c,who.face,282+q*20,0,548+q*98,71);
    c.restore();
  }
  for(let i=0;i<40;i++)streak(c,600-1400*((q*.47+seed(2+i))%1),-178+seed(4*i)*356,190+seed(45+i)*165,-21,1+2*seed(i),i%5?color+"47":hi+"a3");
  glow(c,-184,1,227,color,.46);
  emblem(c,art,card,-280+q*236,-7+28*Math.sin(q*PI),304+q*128,-.22+.38*q);
  c.restore();
  for(const y of [-180,180])streak(c,-990,y,2911,0,3,hi);
  c.textBaseline="middle";c.textAlign="center";
  brush(c,-498,92,439,69,"#11111df7",17);
  c.fillStyle=hi;c.font="bold 41px "+font;c.fillText(card.name+" · "+card.skin.title,-278,126,380);
}