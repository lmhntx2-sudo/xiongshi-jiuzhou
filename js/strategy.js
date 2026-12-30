import { GENERAL, FORMATION } from "./data.js?v=97f666ac0abd";
import { prestigeSlots, deployCap } from "./formulas.js?v=97f666ac0abd";
import { SKILL } from "./tuning.js?v=97f666ac0abd";

// Visual order and action priority are deliberately separate.
export const HOME_GRID = [7,4,1,8,5,2,9,6,3];
export const AWAY_GRID = [1,4,7,2,5,8,3,6,9];
export const SHAPES = {
  yulin:   [2,5,1,3,8],
  changshe:[2,5,8,4,6],
  fengshi: [2,4,6,7,9],
  yanyue:  [1,3,4,6,8],
  zhuixing:[1,5,3,8,9],
  bagua:   [5,1,3,7,9],
  qixing:  [1,5,6,7,8],
  yanxing: [2,4,6,8,9],
};
export function seatsFor(id) { return SHAPES[id] || SHAPES.yulin; }
export function rankPrestige(s) { return Math.max(s.res.prestige,s.peakPrestige||0); }
export function fieldLimit(s,id=s.formation.id) { return deployCap(s.forms[id],rankPrestige(s)); }
export function reserveLimit(s) { return Math.max(0,prestigeSlots(rankPrestige(s))-5); }
export function nextField(s,id=s.formation.id) {
  const n=fieldLimit(s,id), p=rankPrestige(s), level=s.forms[id];
  if(n===5) return p<70000?"威望达 7 万可带一名后备":p<190000?"威望达 19 万可带两名后备":"五将出阵，二将候援";
  const wants=[0,0,2,5,10][n], rank=[0,0,0,100,15000][n];
  return [level<wants?FORMATION[id].name+"升至 "+wants+" 级":"",p<rank?"威望达 "+rank:""].filter(Boolean).join("、")+"可上阵 "+(n+1)+" 人";
}

export function refreshReserves(s,prefer=[]) {
  const field=new Set(Object.values(s.formation.slots)), owned=new Set(s.generals.map(g=>g.id));
  const candidates=[...prefer,...(s.formation.reserves||[]),...owned];
  s.formation.reserves=[...new Set(candidates)].filter(id=>owned.has(id)&&!field.has(id)).slice(0,reserveLimit(s));
}
export function reserveFirst(s,id) {
  if (!reserveLimit(s)) return {ok:false,error:"威望达 7 万解锁援军"};
  if (!s.generals.some(g=>g.id===id)||Object.values(s.formation.slots).includes(id)) return {ok:false,error:"请点选未出阵的将领"};
  refreshReserves(s,[id]);
  return {ok:true,text:GENERAL[id].name+" 将率先补位"};
}

// A legacy army may have occupied a forbidden square or used six/seven seats.
// Preserve each officer and all gear. Prefer keeping legal positions on migration.
export function alignFormation(s,id=s.formation.id) {
  const form=s.formation, mask=seatsFor(id), cap=fieldLimit(s,id);
  const old=Object.entries(form.slots), field={}, waiting=[];
  for(const [pos,gid] of old){
    if(mask.includes(+pos)&&Object.keys(field).length<cap)field[pos]=gid;
    else waiting.push(gid);
  }
  while(waiting.length && Object.keys(field).length<cap){
    const p=mask.find(k=>!field[k]);
    if(!p) break;
    field[p]=waiting.shift();
  }
  form.slots=field;
  form.id=id;
  refreshReserves(s,waiting);
}

export function moraleUser(u) {
  return (u.role==="tactic" || u.role==="scheme") && u.skill!=="none" && !!SKILL[u.skill] && u.skill!=="huoji" && u.ironsLeft!==0;
}
export function dancePool(allies) {
  return allies.filter(u=>u.hp>0 && moraleUser(u) && !u.backwater && (u.morale||0)<100).sort((a,b)=>a.pos-b.pos);
}
export function school(g) {
  if (g.role==="scheme" && g.skill==="huoji") return "scheme";
  if(g.skill==="zhanggu") return "drum";
  if (["drum","support","medic"].includes(g.role)) return g.role;
  if (g.role==="mechanic" || g.klass==="mechanic") return "mechanic";
  return moraleUser(g) ? "tactic" : "line";
}
export const SPECIALTY = {
  tactic:["先登","开战时士气 +32","施放战法后保留 16 点士气"],
  scheme:["知微","计策命中率提高 10 个百分点","每次命中削去目标 18 点士气"],
  support:["清商","鼓舞成功率提高 10 个百分点","优先鼓舞本轮尚未出手的将领"],
  drum:["擂阵","每次击鼓使友军额外获得 4 点士气","每次击鼓额外压低敌军 5 点士气"],
  medic:["青囊","救治疗效提高 25%","同时给另一名伤员施以一半疗效"],
  mechanic:["破甲","器械普攻伤害提高 12%","穿透能越过空位，且伤害提高 25%"],
  line:["锐锋","普通攻击伤害提高 12%","普攻命中后削去敌方 18 点士气"],
};
export const GUARD = ["磐石","每战首次受击减伤 45%","每战第二次受击也减伤 45%"];
export function doctrine(g) { return g.path==="guard" ? GUARD : SPECIALTY[school(GENERAL[g.id]||g)]; }
export function wakePrice(g) {
  return g.awake===2 ? null : g.awake===1 ? {level:20,soul:68,merit:680} : {level:10,soul:24,merit:240};
}
export function awaken(s,id,path) {
  const g=s.generals.find(g=>g.id===id);
  if(!g || !["art","guard"].includes(path)) return {ok:false,error:"请先选将及觉醒方向"};
  const price=wakePrice(g);
  if(!price) return {ok:false,error:"此将已完成二重觉醒"};
  if(g.awake && path!==g.path) return {ok:false,error:"二重觉醒须沿用当前方向"};
  if(g.level<price.level) return {ok:false,error:"武将达到 "+price.level+" 级可觉醒"};
  if((s.res.soul||0)<price.soul || s.res.merit<price.merit) return {ok:false,error:"将魄或军功不足，突飞猛进和通关军团副本可积累将魄"};
  s.res.soul-=price.soul;
  s.res.merit-=price.merit;
  g.awake=(g.awake||0)+1;
  g.path=path;
  return {ok:true,text:GENERAL[id].name+" · "+doctrine(g)[0]+" "+(g.awake===1?"初醒":"二重")};
}
export function changePath(s,id) {
  const g=s.generals.find(g=>g.id===id);
  if(!g?.awake) return {ok:false,error:"此将尚未觉醒"};
  g.path=g.path==="art"?"guard":"art";
  return {ok:true,text:GENERAL[id].name+" 已改修"+doctrine(g)[0]};
}
export function wakeUnit(u,g) {
  if(!g?.awake) return u;
  const stage=g.awake;
  const guard=g.path==="guard";
  u.guardHits=guard ? stage : 0;
  u.artLevel=guard ? 0 : stage;
  u.path=g.path;
  u.awake=stage;
  u.discipline=doctrine(g)[0];
  if(!guard && school(u)==="tactic") u.morale+=32;
  return u;
}
