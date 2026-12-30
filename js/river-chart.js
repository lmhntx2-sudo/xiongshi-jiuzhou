// Coordinates use the painted river, with a second layout for portrait play.
// Each fork is exclusive. The return path is stored for scoring and replays.
import { GENERAL } from "./data.js?v=97f666ac0abd";

export const RIVER_STEPS=[
  ["dock"],["watch"],["stores","beacon"],["bend"],["locks","gate"],
  ["haven"],["drums","shore"],["vanguard"],["flag"],
];
const chart=[
  ["dock","夏口",9,78,17,87,"pw_wu_89","北军船只首尾相连。先夺江哨，摸清水路。"],
  ["watch","江哨",19,51,48,79,"pw_wu_74","津卫守在中流。趁夜突进，留着火船对付连环舰。",
    14, .95, ["hn_watch","hn_bow","hn_watch"]],
  ["stores","截粮船",31,74,77,69,"pw_wu_53","船上装的都是军粮。夺船后，补给多一份。",
    15, 1, ["hn_reed","pw_wei_30","hn_watch"]],
  ["beacon","拔烽台",29,25,20,69,"pw_wu_74","拔掉烽火，北岸的楼船便收不到军令。此后每战敌军伤害降一成。",
    15, 1.07, ["hn_bow","pw_wei_33","hn_bow"]],
  ["bend","芦苇湾",42,50,48,59,"pw_shu_88","江面起雾，曹军弓弩齐发。要借一船箭，还是让伤兵上岸休整？"],
  ["locks","斩铁索",53,72,78,49,"pw_wu_74","斩断横江铁索，主力可从侧翼切入。此后突击额外加 30 士气。",
    16, 1.12, ["hn_reed","pw_wei_54","hn_reed"]],
  ["gate","破水门",53,24,21,49,"pw_wu_59","水门后有一批干柴和油罐。破门后，加造一艘火船。",
    16, 1.1, ["hn_watch","pw_wei_18","hn_bow","hn_drum"]],
  ["haven","南屏山",64,48,48,39,"pw_wu_59","末将愿驾火船为前锋。借东风一举破敌，抑或趁夜补船再战？"],
  ["drums","焚战鼓",75,73,76,29,"pw_wu_53","焚掉敌军鼓楼，帅舰将失去鼓手。此处的鼓手会压制我军战法。",
    17, 1.15, ["hn_reed","pw_wei_69","hn_watch","hn_drum"]],
  ["shore","断援兵",73,23,20,29,"pw_wu_77","切断乌林援军，敌方前锋与帅舰的兵力各减两成。",
    17, 1.15, ["pw_wei_30","pw_wei_63","hn_bow"]],
  ["vanguard","先锋舰",85,49,48,19,"pw_wu_89","张辽临江列阵。若我军战损过半，可先补给，再谋强攻。",
    18, 1.18, ["hn_reed","zhouyue","hn_bow","hn_watch"]],
  ["flag","曹操帅舰",91,18,79,9,"pw_wu_89","旗舰就在眼前。东风正劲时放出火船，让火势沿着铁索蔓延。",
    19, 1.24, ["pw_wei_48","pw_wei_87","lili","hn_drum"]],
];
export const RIVER_SITES=Object.fromEntries(chart.map(([id,name,x,y,mx,my,guide,story,level,power,foes])=>
  [id,{id,name,x,y,mx,my,guide,story,level,power,foes,step:RIVER_STEPS.findIndex(row=>row.includes(id))}]));
export const RIVER_MODES={
  story:{name:"演义",limit:14,perfect:11,stars:7.5,health:1.055,damage:1.04,tickets:3,soul:30},
  veteran:{name:"鏖战",limit:12,perfect:10,stars:8.5,health:1.055,damage:1.12,tickets:5,soul:50},
};
export const WINDS=[
  {id:"mist",name:"江雾",hint:"掩护承伤减 50%",fire:25,guard:50},
  {id:"head",name:"逆风",hint:"火船难以前行",fire:12,guard:27},
  {id:"east",name:"东风",hint:"火攻先伤敌军 45%",fire:45,guard:27},
];
export function riverWind(a,offset=0) {
  const n=a.turn+offset;
  return a.eastUntil>n?WINDS[2]:WINDS[n%3];
}
export function nextSites(a) {
  return a.status==="active" ? RIVER_STEPS[a.path.length] || [] : [];
}
export function fleetCount(a) {
  const hp=a.army.reduce((n,u)=>n+u.hp,0),max=a.army.reduce((n,u)=>n+u.maxHp,0);
  return {hp,max,pct:hp>0?Math.max(1,Math.floor(hp*100/max)):0};
}
export function campaignStars(a){
  return a.status==="won" ? 1+Number(a.turn<=RIVER_MODES[a.mode].perfect)+Number(fleetCount(a).pct>=60) : 0;
}

export function validRiver(s){
  const r=s.river;
  if(r==null)return true;
  const obj=v=>v && typeof v==="object"&&!Array.isArray(v);
  const n=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
  if(!obj(r)||r.version!==1||!n(r.trips,0,1e8)||!obj(r.best)||!Object.entries(r.best).every(([mode,b])=>
    Object.hasOwn(RIVER_MODES,mode)&&obj(b)&&n(b.stars,1,3)&&n(b.turn,8,RIVER_MODES[mode].limit)&&
    n(b.pct,1,100)&&n(b.wins,1,r.trips)&&Array.isArray(b.visited)&&b.visited.length<=chart.length&&b.visited.every(id=>Object.hasOwn(RIVER_SITES,id))))return false;
  const a=r.run;
  if(a==null)return true;
  if(!obj(a)||!Object.hasOwn(RIVER_MODES,a.mode)||(a.mode==="veteran"&&!r.best.story))return false;
  const max=RIVER_MODES[a.mode].limit;
  if(!n(a.turn,0,max)||!n(a.food,0,4)||!n(a.fire,0,4)||!n(a.eastUntil,0,max+3)||!["active","won","lost"].includes(a.status)
    ||!Array.isArray(a.path)||!a.path.length||a.path.length>9||a.path.length>a.turn+1||!a.path.every((id,i)=>RIVER_STEPS[i].includes(id))
    ||(a.status==="won")!==(a.path.length===9)||(a.status==="active"&&a.turn===max)
    ||!["","arrows","rest"].includes(a.bend)||!["","wind","supplies"].includes(a.haven)
    ||!!a.bend!==a.path.includes("bend")||!!a.haven!==a.path.includes("haven")
    ||!Array.isArray(a.log)||a.log.length!==a.turn||!a.log.every(x=>typeof x==="string"&&x.length<130)
    ||!Array.isArray(a.earned)||!a.earned.every(x=>typeof x==="string"&&x.length<80)
    ||!Array.isArray(a.army)||!n(a.army.length,1,5))return false;
  const owned=new Set(s.generals.map(g=>g.id));
  const keys=new Set(),seats=new Set();
  for(const u of a.army){
    if(!obj(u)||!Object.hasOwn(GENERAL,u.id)||!owned.has(u.id)||u.uid!==u.id||keys.has(u.id)||!n(u.pos,1,9)||seats.has(u.pos)||
      !n(u.maxHp,1,1e8)||!n(u.hp,0,u.maxHp)||!n(u.morale,0,250)||![u.gear,u.tech,u.traits,u.troop,u.form].every(obj)||
      ![u.level,u.lead,u.courage,u.intel,u.outgoing,u.takenMul].every(x=>Number.isFinite(x)&&x>=0))return false;
    keys.add(u.id);seats.add(u.pos);
  }
  return a.status!=="active"||fleetCount(a).hp>0||a.food>0;
}
