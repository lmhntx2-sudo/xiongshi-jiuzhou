// The drill hall and expedition desk operate on the same home team. Only
// identifiers are kept in a saved formation. No copy of a soldier, item, or
// buff can be returned from an earlier battle.
import { GENERAL, ITEM, QUALITY, SLOTS, FORMATION } from "./data.js?v=97f666ac0abd";
import { TRAIN_SLOTS, itemPower } from "./formulas.js?v=97f666ac0abd";
import { arm, train, equip } from "./state.js?v=97f666ac0abd";
import { fieldLimit, seatsFor, refreshReserves } from "./strategy.js?v=97f666ac0abd";

const stats=["lead","courage","intel"];
const failed=error=>({ok:false,error});
const power=it=>it?itemPower(ITEM[it.tpl].base,QUALITY[ITEM[it.tpl].quality].mul,it.enhance):0;

export function compareKit(s,g) {
  const best=new Map();
  const all=s.bag.map(uid=>{
    const one=s.items[uid],slot=ITEM[one.tpl].slot,old=s.items[g.equip[slot]];
    const from=power(old),to=power(one),delta=to-from;
    const changes=stats.map(k=>(one.ench?.[k]||0)-(old?.ench?.[k]||0));
    const extra=changes.reduce((a,b)=>a+b,0);
    const safe=delta>=0 && changes.every(n=>n>=0) && delta+extra>0;
    const candidate={uid,slot,from,to,delta,changes,extra,safe};
    const current=best.get(slot);
    if(safe&&(!current||delta>current.delta||delta===current.delta&&extra>current.extra))best.set(slot,candidate);
    return candidate;
  });
  const picks=SLOTS.map(row=>best.get(row.id)).filter(Boolean);
  return {all,picks};
}
export function equipBest(s,gid){
  const g=s.generals.find(g=>g.id===gid);
  if(!g)return failed("未找到武将");
  const {picks}=compareKit(s,g);
  if(!picks.length)return failed("行囊中没有可直接提升的装备");
  for(const {uid} of picks)equip(s,gid,uid);
  return {ok:true,text:GENERAL[gid].name+" 已更换 "+picks.length+" 件装备，原装备收入行囊"};
}

export function drillLine(s) {
  const busy=s.generals.filter(g=>g.train), field=new Set(Object.values(s.formation.slots));
  const free=Math.max(0,TRAIN_SLOTS-busy.length);
  const candidates=Object.values(s.formation.slots).map(id=>s.generals.find(g=>g.id===id))
    .filter(g=>g&&!g.train).sort((a,b)=>a.level-b.level||a.xp-b.xp).slice(0,free);
  return {busy,field,candidates,free,max:TRAIN_SLOTS};
}
export function trainLine(s){
  const {candidates,free}=drillLine(s);
  if(!free)return failed("训练位已满");
  if(!candidates.length)return failed("没有空闲的出阵将");
  for(const g of candidates)train(s,g.id,"short");
  return {ok:true,text:candidates.map(g=>GENERAL[g.id].name).join("、")+" 开始免费短训"};
}

export const PLAN_NAMES=["甲","乙","丙"];
function check(s,f){
  if(!f||!Object.hasOwn(FORMATION,f.id)||!(s.forms[f.id]>0))return "未研习此阵";
  if(!f.slots||typeof f.slots!=="object"||Array.isArray(f.slots)||!Array.isArray(f.reserves))return "阵图缺损";
  const entries=Object.entries(f.slots);
  if(!entries.length)return "请先派武将出阵";
  if(entries.length>fieldLimit(s,f.id))return "目前可出阵人数不足";
  if(!entries.every(([p])=>/^[1-9]$/.test(p)&&seatsFor(f.id).includes(Number(p))))return "阵位不符";
  const ids=[...Object.values(f.slots),...f.reserves];
  if(new Set(ids).size!==ids.length||!ids.every(id=>s.generals.some(g=>g.id===id)))return "阵中武将已变更";
  return "";
}
const snapshot=f=>({id:f.id,slots:{...f.slots},reserves:[...f.reserves]});
export function readPlans(s){
  return PLAN_NAMES.map((_,i)=>{
    const rec=s.battlePlans?.[i];
    return rec&&!check(s,rec)?rec:null;
  });
}
export function keepPlan(s,i,replace=false){
  if(!Number.isInteger(i)||!PLAN_NAMES[i])return failed("阵卷不存在");
  if(!s.formation.armed)return failed("请先将此阵设为默认");
  const error=check(s,s.formation);
  if(error)return failed(error);
  const plans=readPlans(s);
  if(plans[i]&&!replace)return failed("请确认覆盖旧阵卷");
  plans[i]=snapshot(s.formation);
  s.battlePlans=plans;
  return {ok:true,text:"布阵已存入"+PLAN_NAMES[i]+"卷"};
}
export function usePlan(s,i){
  if(!Number.isInteger(i)||!PLAN_NAMES[i])return failed("阵卷不存在");
  const plan=readPlans(s)[i];
  if(!plan)return failed("此卷未保存或已失效");
  const next={...s,formation:snapshot(plan),news:s.news.slice()};
  refreshReserves(next,plan.reserves);
  const out=arm(next);
  if(!out.ok)return out;
  s.formation=next.formation;
  s.news=next.news;
  return {ok:true,text:"已启用"+PLAN_NAMES[i]+"卷 · "+FORMATION[plan.id].name};
}
