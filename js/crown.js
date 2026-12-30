// The three banners can be taken in any order. Each first victory is a
// permanent mark. Rematches reuse the original encounter tier, allowing
// players to earn missing stars without giving out another promotion.
import { GENERAL, BUILDING } from "./data.js?v=97f666ac0abd";
import { portAvailable, defended, DEFENSE } from "./jiangling.js?v=97f666ac0abd";
import { moraleUser } from "./strategy.js?v=97f666ac0abd";
import { xpNeed } from "./formulas.js?v=97f666ac0abd";

export const BANNERS=[
  {tag:"魏",place:"白狼山",oath:"北地铁骑",ground:"realm/snow",color:"royal",story:"破两翼，夺牙旗，逼曹操亲临中军。"},
  {tag:"蜀",place:"剑门关",oath:"剑阁天险",ground:"realm/pass",color:"jade",story:"山道容不得千军。先破关张，再和卧龙较量阵法。"},
  {tag:"吴",place:"濡须口",oath:"江东水师",ground:"realm/river",color:"rust",story:"两座水寨遥相策应。擒其前锋，孙权的楼船便无险可凭。"},
  {tag:"群",place:"虎牢关",oath:"群雄会盟",ground:"realm/luoyang",color:"ochre",story:"三家已盟，群雄尽出。击退董卓与贾诩，方能与吕布决胜。"},
];
// The first element is always the captain. Positions are explicit, so a
// strategist can be protected behind a front line without moving the goal.
const companies=[
  ["zhouyue",2,"奇袭白狼","张辽夜袭会清空目标士气，医者可稳住阵脚。",["hn_bow",1,"hn_watch",3,"hn_drum",5],.96],
  ["pw_wei_81",5,"鹰视狼顾","司马懿施计扰乱全军，尽快突破中卫。",["hn_watch",2,"pw_wei_69",1,"hn_bow",3],.82],
  ["pw_wei_87",2,"横槊北望","曹操夺旗，正面杀伤极高。护好前排。",["pw_wei_60",1,"pw_wei_48",3,"pw_wei_78",5,"hn_drum",6],.89],
  ["pw_shu_82",1,"青龙偃月","关羽镇上路，后方有军鼓振奋士气。",["hn_watch",2,"pw_shu_43",3,"hn_drum",4],.98],
  ["pw_shu_76",3,"一喝当关","张飞专攻蓄势之敌，策士不靠士气作战。",["pw_shu_61",2,"hn_reed",1,"hn_bow",5],.95],
  ["pw_shu_88",5,"八阵风雷","诸葛亮伏于将旗之后，注意中路火攻。",["pw_shu_67",1,"hn_watch",2,"pw_shu_70",3,"pw_shu_79",6],.87],
  ["pw_wu_74",2,"百骑破营","甘宁突袭，前有锐骑，后有军鼓。",["hn_bow",1,"hn_reed",3,"hn_drum",6],.96],
  ["pw_wu_89",4,"曲有误","周瑜在上路纵火，切勿屯兵一线。",["pw_wu_77",1,"hn_watch",2,"hn_bow",3],.99],
  ["pw_wu_83",2,"江东旗鼓","孙权居中贯阵。鲁肃擂鼓，孙策压阵。",["suncheng",1,"hn_reed",3,"pw_wu_53",5],.72],
  ["dongzhuo",2,"西凉压境","董卓、徐荣守前阵，先扫清两翼。",["xurong",1,"hn_watch",3,"hn_bow",4,"hn_drum",5],1],
  ["jiaxu",6,"毒士遗策","贾诩居下，张角设伏。速攻胜于久守。",["hn_watch",1,"zhangliang",2,"hn_reed",3,"zhangjiao",5],.81],
  ["qiantao",2,"天下无双","吕布居中突阵，张辽夺气。可借军鼓与之争先。",["zhouyue",1,"pw_wei_60",3,"hn_bow",4,"caiyan",5,"hn_reed",6],.96],
];
export const DUELS=companies.map(([boss,pos,name,hint,line,power],i)=>{
  const army=[[boss,pos]];
  for(let j=0;j<line.length;j+=2)army.push([line[j],line[j+1]]);
  return {boss,pos,name,hint,army,power,i,banner:Math.floor(i/3),chief:i%3===2};
});
export const CROWN_LEVELS=[60,64,68,72,76,80,82,85,90,94,98,101,105];
const gifts={1:[["shop",21]],2:[["drill",32]],3:[["granary",19]],4:[["barracks",20]],
  5:[["strategy",60]],6:[["textile",1]],7:[["drill2",32]],8:[["vault",20]],
  9:[["bank",10]],10:[["textile",3]],11:[["smith",100]],12:[["smith",105]]};
export const seals=s=>s.crown?.marks||[];
export const summitReady=s=>portAvailable(s)&&defended(s)===DEFENSE.length&&s.buildings.main>=60;
export const cityLimit=s=>CROWN_LEVELS[seals(s).length]||60;
export const summitStars=s=>seals(s).reduce((n,m)=>n+m.stars,0);
export const summitMark=(s,i)=>seals(s).find(m=>m.i===i);
export function invitations(s,w){
  if(!w)return "未选战书";
  if(w.banner===3&&seals(s).filter(x=>x.i<9).length!==9)return "先收齐魏、蜀、吴三家盟旗";
  if(w.chief&&(!summitMark(s,w.i-1)||!summitMark(s,w.i-2)))return "先胜本部两翼";
  return "";
}

const guides=["huatuo","pw_wu_53","pw_shu_55"];
export function reinforcements(s,w){
  const used=new Set([...w.army.map(v=>v[0]),...Object.values(s.formation.slots)]);
  return [...guides,...seals(s).map(m=>DUELS[m.i].boss)].filter(id=>!used.has(id));
}
export function validSummit(s){
  if(s.crown===undefined)return true;
  if(!summitReady(s)||s.crown?.version!==1||!Array.isArray(s.crown.marks)||seals(s).length>DUELS.length)return false;
  const seen={crown:{marks:[]}};
  for(const m of seals(s)){
    if(!Number.isInteger(m?.i)||!DUELS[m.i]||!Number.isInteger(m.stars)||m.stars<1||m.stars>3||
      !Number.isInteger(m.rounds)||m.rounds<1||summitMark(seen,m.i)||invitations(seen,DUELS[m.i]))return false;
    seen.crown.marks.push(m);
  }
  return s.buildings.main>=cityLimit(s);
}

export function summonLock(s,w,guest){
  if(!summitReady(s))return "守住江陵十二阵，接管 60 级府城后可会盟";
  if(s.pending||s.result)return "请先结算当前战事或征收";
  if(s.river?.run?.status==="active"||s.raid?.status==="active"||s.operation?.status==="active")return "请先结束当前出征";
  const why=invitations(s,w);
  if(why)return why;
  if(guest!==""&&!reinforcements(s,w).includes(guest))return "请重新选择援将";
  if(s.res.orders<1)return "军令不足";
  return "";
}

export function crownLevel(s,w){
  const n=seals(s).findIndex(x=>x.i===w.i);
  return CROWN_LEVELS[n<0?seals(s).length:n];
}
export function crownGuard(s,w,makeNpc){
  const rank=crownLevel(s,w);
  return w.army.map(([id,pos],j)=>{
    const u=makeNpc(id,rank+(j===0?2:-2),pos,undefined,2);
    const pace=1+(rank-60)*.003;
    u.hp=u.maxHp=Math.round(u.maxHp*(j===0?1.18:.85)*pace);
    u.outgoing=(j===0?1.17:.90)*pace*w.power;
    if(u.skill==="miji")u.traits.ironLimit=1;
    u.morale=moraleUser(u)?(j?30:100):0;
    return u;
  });
}
export function guestUnit(s,w,id,makeNpc){
  if(!id)return null;
  const slot=[5,4,6,8,7,9,2,1,3].find(pos=>!s.formation.slots[pos]);
  if(!slot)return null;
  const u=makeNpc(id,crownLevel(s,w),slot,undefined,3);
  u.uid="guest-"+id;
  u.morale=moraleUser(u)?100:0;
  u.outgoing=1.08;
  return u;
}
export function crownReward(s,w){
  const n=seals(s).length;
  if(summitMark(s,w.i))return null;
  const next=CROWN_LEVELS[n+1];
  let xp=0;
  for(let lv=CROWN_LEVELS[n];lv<next;lv++)xp+=xpNeed(lv);
  const facilities=(gifts[n+1]||[]).filter(([id,l])=>(s.buildings[id]||0)<l)
      .map(([id,target])=>({id,target,name:BUILDING[id].name}));
  return {next,xp,facilities,spoils:{food:8300+300*n,silver:4800,merit:540,prestige:w.chief?5400:1250,jade:w.chief?8:2}};
}
export function crownGrade(fight){
  if(!fight.win)return 0;
  const health=army=>army.filter(u=>!u.uid.startsWith("guest-")).reduce((n,u)=>n+u.hp,0);
  return 1+Number(fight.sim.rounds<=6)+Number(health(fight.sim.A)>=health(fight.left)*.6);
}
export function crownLine(w,guest){
  return BANNERS[w.banner].tag+" · "+GENERAL[w.boss].name+"　"+(guest?"援将 "+GENERAL[guest].name:"本阵独战");
}
