// Jiangling is unlocked by the actual Chibi story record in this campaign.
// Each site is a three-battle arc. No account or clock-based rotation.
import { GENERAL, rowOf, BUILDING } from "./data.js?v=97f666ac0abd";
import { moraleUser } from "./strategy.js?v=97f666ac0abd";
import { xpNeed } from "./formulas.js?v=97f666ac0abd";

export const PORTS=[
  {name:"南津渡",art:"camp",x:17,y:69,work:"修复舟桥",story:"收拢散舟，掩护两岸百姓渡江。"},
  {name:"东粮仓",art:"tower",x:82,y:30,work:"重开粮道",story:"仓中尚有余粮，务必守住运粮的长街。"},
  {name:"临江门",art:"gate",x:53,y:71,work:"加固瓮城",story:"守军退至瓮城，敌军的骑兵已越过护城河。"},
  {name:"郡守府",art:"citadel",x:51,y:24,work:"安定江陵",story:"三路兵马合围，调回精锐，重夺郡治。"},
];

// Positions are read top to bottom. Troops in the back rank still use
// their actual behaviour (piercing strikes, recovery, drums, tactics).
const waves=[
  ["烽烟渡口",16,18,"pw_wei_18",1,["hn_watch","pw_wei_18","hn_bow"],"弓手压阵，曹洪先登。",.84,.90],
  ["夺舟",18,20,"zhouyue",0,["zhouyue","hn_watch","hn_bow"],"张辽抢滩，上路首轮最险。",.91,.95],
  ["截断浮桥",20,23,"pw_wei_54",2,["hn_watch","hn_bow","pw_wei_54","","hn_drum"],"于禁固守下路，鼓手在中军。",.91,.91],
  ["仓前伏兵",23,26,"pw_wei_69",2,["hn_watch","hn_watch","pw_wei_69"],"张郃将连击下路，留意后队。",.98,1.03],
  ["星火燎原",26,29,"jiaxu",0,["hn_reed","hn_bow","hn_watch","jiaxu"],"贾诩躲在盾后，奇袭可压制火计。",.97,.96],
  ["断粮之计",29,32,"pw_wei_72",1,["hn_watch","pw_wei_72","hn_reed","","hn_drum"],"夏侯渊统领精骑，鼓声一起便冲锋。",1,1.03],
  ["列盾",32,36,"lili",0,["lili","hn_bow","hn_watch","","pw_wei_18"],"许褚守在前排，试试以策破盾。",1.02,1.02],
  ["夜袭瓮城",36,40,"pw_wei_63",2,["hn_reed","pw_wei_54","pw_wei_63","","hn_bow"],"徐晃长驱直入，后排同样有危险。",1.04,1.05],
  ["双骑破关",40,44,"pw_wei_84",1,["zhouyue","pw_wei_84","hn_watch","","hn_drum"],"两骑并进，鼓手助阵。先封中路。",1.04,1.08],
  ["危城一线",44,49,"pw_wei_60",2,["hn_reed","pw_wei_54","pw_wei_60","hn_bow","hn_drum"],"典韦持戟先攻，切莫让下路孤军奋战。",1.10,1.08],
  ["帷幄之争",49,54,"pw_wei_81",0,["lili","pw_wei_18","hn_watch","pw_wei_81","hn_bow"],"司马懿伏于上路，须防十面埋伏。",1.12,1.11],
  ["江陵决胜",54,60,"pw_wei_48",1,["pw_wei_69","pw_wei_48","zhouyue","","jiaxu","hn_drum"],"曹仁镇中，贾诩在后。中路列盾，或从上路突阵。",1.16,1.14],
];

export const DEFENSE=waves.map(([name,level,restore,boss,lane,enemy,advice,power,vigor],i)=>
  ({i,name,level,restore,boss,lane,enemy,advice,power,vigor,port:Math.floor(i/3)}));
export const LANE=["上","中","下"];
export const ORDERS=[
  {id:"brace",name:"列盾",desc:"本路我军承伤降低 55%"},
  {id:"rush",name:"突阵",desc:"本路我军伤害 +45%，战法将士气 +75"},
  {id:"cut",name:"奇袭",desc:"本路敌军初始士气归零，伤害降低 40%"},
];
export const portOpen=s=>!!(s.nation&&s.river?.best?.story?.stars);
export const defended=s=>s.jiangling?.stars.length||0;
export const rebuildTarget=s=>DEFENSE[defended(s)-1]?.restore||0;
export const portAvailable=s=>s.region==="jiangling"&&portOpen(s);

// The garrison hands over intact buildings at district milestones. A player
// can defer all work, or bring a manually developed city without losing levels.
const FACILITIES=[
  [2,"market",1],[3,"drill",12],[4,"strategy",20],[5,"granary",10],
  [6,"strategy",30],[7,"strategy",35],[8,"strategy",40],[9,"post",1],
  [10,"strategy",45],[11,"bank",1],[12,"post",3],
];
export function repairPlan(s){
  const held=defended(s),to=rebuildTarget(s);
  if(!portAvailable(s)||!held)return [];
  const levels=new Map([["main",to]]);
  for(const [at,id,level] of FACILITIES)if(held>=at)levels.set(id,level);
  return [...levels].flatMap(([id,target])=>{
    const from=s.buildings[id]||0;
    if(target<=from||BUILDING[id].unlock>Math.max(s.buildings.main,to))return [];
    return [{id,from,target,name:BUILDING[id].name}];
  });
}
export function worksSummary(plan){
  return plan.map(p=>p.name+" "+(p.from?p.from+" → ":"")+p.target+" 级").join(" · ");
}
export function validatePort(s){
  if(s.region==="jiangling"&&!portOpen(s))return false;
  if(s.jiangling===undefined)return true;
  const r=s.jiangling;
  return portOpen(s)&&r?.version===1&&Array.isArray(r.stars)&&r.stars.length<=DEFENSE.length&&
    r.stars.every(n=>Number.isInteger(n)&&n>0&&n<=3);
}
export function portLock(s,wave,lane,order){
  if(!portAvailable(s))return "赤壁获胜后迁入江陵";
  if(!wave||wave.i>defended(s))return "先守住上一阵";
  if(s.pending||s.result)return "请先处理军报与征收";
  if(s.river?.run?.status==="active"||s.raid?.status==="active"||s.operation?.status==="active")return "请先完成当前出征";
  if(!Number.isInteger(lane)||!LANE[lane]||!ORDERS.some(o=>o.id===order))return "选择一路布防";
  if(order!=="cut"&&!Object.entries(s.formation.slots).some(([p,id])=>rowOf(+p)===lane&&s.generals.some(g=>g.id===id&&g.troops>0)))return "我军此路无人，可改用奇袭";
  if(s.res.orders<1)return "军令不足";
  return "";
}

export function portFoes(w,makeNpc){
  const enemies=[];
  w.enemy.forEach((id,i)=>{
    if(!id)return;
    const leader=id===w.boss;
    const u=makeNpc(id,w.level+(leader?1:-1),i+1);
    const pressure=(w.i%3===2?.16:.096)*(w.i<3?.52:1);
    u.hp=u.maxHp=Math.round(u.maxHp*w.vigor*(1+pressure*.64)*(leader?1.18:.85));
    u.outgoing=w.power*(1+pressure)*(leader?1.29:.94);
    u.morale=moraleUser(u)?(leader?100:25):0;
    if(u.skill==="miji")u.traits.ironLimit=1;
    enemies.push(u);
  });
  return enemies;
}
export function applyPortOrder(order,lane,army,foes){
  for(const u of order==="cut"?foes:army){
    if(rowOf(u.pos)!==lane)continue;
    if(order==="cut"){u.outgoing*=.60;u.morale=0;}
    if(order==="brace")u.takenMul*=.45;
    if(order==="rush"){
      u.outgoing*=1.45;
      if(moraleUser(u))u.morale=Math.min(150,u.morale+75);
    }
  }
}
export function portStars(fought){
  if(!fought.win)return 0;
  const men=units=>units.reduce((v,u)=>v+u.hp,0);
  return 1+Number(men(fought.sim.A)>=men(fought.left)*.65)+Number(fought.sim.rounds<=6);
}
// XP from the first win covers exactly the levels of this restoration.
// A new recruit does not instantly inherit a veteran's entire career.
export function portXp(w){
  let n=0;
  for(let level=w.level;level<w.restore;level++)n+=xpNeed(level);
  return n;
}
export function portSpoils(w){
  const boss=w.i%3===2;
  return {silver:1200+w.i*280,food:1400+w.i*540,merit:120+w.i*50,prestige:boss?2800:650,
    gear:boss?["horse_green","seal_yellow","armor_red","weapon_purple"][w.port]:undefined};
}
export function portNote(w,lane,order){
  return LANE[lane]+"路"+ORDERS.find(o=>o.id===order).name+" · "+GENERAL[w.boss].name+"领军";
}
