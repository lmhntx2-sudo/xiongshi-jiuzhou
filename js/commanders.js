// Frame set, row, square width at the nominal 1000×600 tabletop, action.
// One layer is an officer, the remaining cels are individual enlisted troops.
const models={
  zhao:["riders",0,166,"ride"],lu:["riders",1,172,"ride"],guan:["riders",2,165,"ride"],
  cao:["cavalry",0,159,"ride"],lady:["cavalry",1,158,"ride"],mounted:["cavalry",2,156,"ride"],
  sunce:["vanguard",0,148,"lunging"],xu:["vanguard",1,156,"heavy"],
  amazon:["vanguard",2,148,"lunging"],archer:["vanguard",3,134,"bow"],
  fei:["elite",0,155,"heavy"],shield:["elite",1,144,"brace"],
  blade:["elite",2,144,"lunging"],ladybow:["elite",3,144,"bow"],
  kong:["scholars",0,139,"cast"],sima:["scholars",1,141,"cast"],
  zhou:["scholars",2,142,"cast"],jia:["scholars",3,138,"cast"],
  doctor:["allies",0,129,"cast"],dancer:["allies",1,126,"dance"],
  envoy:["allies",2,129,"cast"],drummer:["allies",3,124,"drum"],
};
const modelIds={
  pw_wei_87:"cao",pw_wei_72:"cao",pw_wei_84:"mounted",pw_shu_67:"mounted",
  pw_wei_6:"shield",pw_wu_71:"shield",pw_wei_27:"shield",pw_wei_48:"shield",
  pw_shu_28:"jia",pw_wei_36:"zhou",pw_wu_17:"kong",pw_wei_21:"jia",pw_wei_66:"kong",
  pw_wu_59:"jia",pw_wei_9:"jia",pw_wei_39:"sima",pw_wu_11:"jia",pw_shu_64:"sima",
  pw_shu_22:"zhou",pw_wei_15:"zhou",pw_shu_4:"sima",pw_wei_3:"jia",pw_wu_44:"jia",
  pw_wei_33:"mounted",pw_shu_1:"fei",pw_shu_7:"sunce",pw_wu_14:"sunce",
  pw_shu_46:"sunce",pw_wu_77:"archer",pw_wu_8:"ladybow",pw_wu_41:"xu",pw_wei_69:"blade",
  guanlu:"kong",liru:"sima",chenyuanlong:"blade",zhangjiao:"cao",liubiao:"drummer",qiaoyin:"drummer",
};
const base={shield:"shield",archer:"archer",spear:"sunce",scheme:"jia",infantry:"blade",
  cavalry:"mounted",medic:"doctor",support:"envoy"};
export function costume(card,unit) {
  if(card?.skin){
    const row=card.skin.row;
    return ["ceremony",row,[178,181,180,145,148,161][row],row<3?"ride":row===5?"heavy":"invoke"];
  }
  if(!card || card.model==="dian")return null;
  const id=card.model || (unit.skill==="zhanggu"?"drummer":modelIds[card.id]) || base[unit.klass];
  return models[id]||null;
}
export function leaderFrame(style,p,follow,hold,shock) {
  if(p==null || p<.04)return shock>.52 && style==="brace"?2:0;
  if(hold && p>.55)return style==="bow"?3:2;
  if(follow && p<.17)return 2;
  switch(style){
    case "invoke": return p<.09?0:p<.32?1:p<.64?2:p<.89?3:0;
    case "cast": return p<.085?0:p<.203?1:p<.349?2:p<.65?3:p<.80?1:0;
    case "dance":return p<.129?1:p<.3?2:p<.53?3:p<.7?2:p<.85?1:0;
    case "drum":return p<.11?1:p<.22?2:p<.32?3:p<.44?2:p<.61?3:p<.75?1:0;
    case "bow":return p<.112?1:p<.295?2:p<.607?3:p<.72?1:0;
    case "brace":return p<.21?1:p<.51?2:p<.92?3:0;
    case "ride":return p<.24?1:p<.544?2:p<.79?3:0;
    case "heavy":return p<.11?0:p<.447?1:p<.563?2:p<.838?3:0;
    default:return p<.09?0:p<.379?1:p<.58?2:p<.793?3:0;
  }
}
// Stepping cels show the same costume as its planted attack. Bows and
// musicians never use a charge cycle even when the rank moves under them.
export function strideFor(model) {
  if(!model || model[1]>=3)return null;
  const [key,row]=model;
  if(key==="riders" || key==="cavalry")return ["gallop",row+(key==="cavalry"?3:0)];
  if(key==="elite" || key==="vanguard")return ["sprint",row+(key==="vanguard"?3:0)];
  return null;
}
export function leaderCel(parts,u,model,sheet,solo,clock,art) {
  const [,row,size,style]=model,dir=u.side?-1:1;
  const {phase:p,hit:shock,size:s}=u;
  let frame=leaderFrame(style,p,u.follow,u.hold,shock);
  const t=p??0,active=p!=null;
  const lunge=active && ["ride","heavy","lunging"].includes(style);
  const reach=Math.sin(Math.PI*Math.min(1,Math.max(0,(t-.30)*2.45)));
  const lift=style==="ride" ? u.rush*7 : style==="dance"?Math.sin(t*Math.PI*2)*3:0;
  const breath=Math.sin((clock+u.pos*673)*.0031);
  const dx=(solo?0:14)+(lunge?reach*9-.48*lift:0)-shock*6;
  const y=u.y+(solo?-2:1)*s;
  const charge=!u.follow && !u.retreat && t>.123 && t<.404 && u.rush>.032;
  const steps=(charge || u.retreat) && strideFor(model);
  const run=steps&&art?.[steps[0]];
  let rise=lift,scale=1,heading=dir,offset=dx;
  if(run && run.complete!==false && (run.naturalWidth||run.width)>100 && !run.src?.startsWith?.("data:image/svg")){
    const horse=steps[0]==="gallop";
    const step=Math.floor(Math.max(0,t-(u.retreat?.61:.123))*(horse?19:17))%4;
    sheet=run;
    frame=steps[1]*4+step;
    // Every strip is registered to the grounded hooves. The suspension
    // frames already contain their air gap, so avoid a second artificial hop.
    rise=0;
    scale=horse?[.91,.90,.94,.89,.93,.92][steps[1]]:[.83,.82,.79,.81,.75,.79][steps[1]];
    if(u.retreat){heading=-dir;offset=4}
  }else frame+=row*4;
  parts.push({sheet,frame,x:u.x+offset*dir*s,y:y+s*12,
    foot:y-s*rise,r:size*s*scale*(1+breath*.006+reach*.035),dir:heading,
    alpha:u.dying?1-(u.fade||0):1});
}