import { GENERAL } from "./data.js?v=97f666ac0abd";
import { firstSeals, formationAt, councilOptions } from "./march-tactics.js?v=97f666ac0abd";
import { THEATRES, PACKS, fieldHP, marchScore, marchRating } from "./march-maps.js?v=97f666ac0abd";

const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const nat=(v,cap=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=cap;
const positive=(v,cap)=>nat(v,cap)&&v>0;
const power=v=>typeof v==="string"&&["","rally","swift","gallop"].includes(v);
const mapKey=k=>typeof k==="string"&&Object.hasOwn(THEATRES,k);
const saneBundle=b=>obj(b)&&Object.values(b).every(x=>typeof x==="boolean"||Number.isFinite(x));
function fighter(u){
  return obj(u)&&Object.hasOwn(GENERAL,u.id)&&typeof u.uid==="string"&&typeof u.name==="string"&&
    positive(u.pos,9)&&positive(u.level)&&positive(u.maxHp)&&nat(u.hp,u.maxHp)&&nat(u.morale,250)&&
    [u.lead,u.courage,u.intel,u.star,u.outgoing].every(Number.isFinite)&&
    [u.troop,u.tech,u.gear,u.form].every(saneBundle)&&obj(u.traits);
}
// Rerate personal bests only. A completed battle's receipts and the
// resource ledger must never be replayed when opening an old save.
export function refreshMarchBests(s){
  for(const k of ["hulao","hulao-elite"]){
    const best=s.marchRecords?.[k];
    if(best)best.stars=Math.max(best.stars,marchRating(THEATRES.hulao,k==="hulao-elite",best.time));
  }
}
export function validMarchSave(s){return checkMarch(s,false);}
// A deputy receives only the public battle view. Never treat a message as
// a player save or make another browser authoritative over the outcome.
export function validMarchFrame(data){
  const a=data?.army;
  if(!obj(a)||!mapKey(a.id)||!Array.isArray(a.teams)||!nat(data.seat,a.teams.length-1)||data.seat===a.seat||
      ![1,2,4,8].includes(data.speed)||typeof data.paused!=="boolean"||
      !Array.isArray(data.others)||data.others.length>a.teams.length||!data.others.includes(data.seat)||
      !data.others.every(n=>nat(n,a.teams.length-1)&&n!==a.seat))return false;
  return checkMarch({operation:a},true);
}
function publicFighter(u){
  return obj(u)&&typeof u.id==="string"&&Object.hasOwn(GENERAL,u.id)&&positive(u.pos,9)&&
    positive(u.maxHp)&&nat(u.hp,u.maxHp);
}
function checkMarch(s,wire){
  if(s.marchChoice!==undefined&&!mapKey(s.marchChoice))return false;
  if(s.marchLedger!==undefined&&(!obj(s.marchLedger)||!Number.isSafeInteger(s.marchLedger.day)||!nat(s.marchLedger.runs)))return false;
  if(s.marchRecords!==undefined&&(!obj(s.marchRecords)||!Object.entries(s.marchRecords).every(([key,b])=>
    mapKey(key.replace(/-elite$/,""))&&obj(b)&&positive(b.wins)&&positive(b.stars,3)&&positive(b.time,600))))return false;
  const a=s.operation;
  if(a===undefined)return true;
  if(!obj(a)||![1,2].includes(a.v)||!mapKey(a.id)||!["active","won","lost"].includes(a.status))return false;
  if(a.clock!==undefined&&(!obj(a.clock)||![1,2,4,8].includes(a.clock.speed)||typeof a.clock.waiting!=="boolean"||
    ["paused","regroup"].some(k=>a.clock[k]!==undefined&&typeof a.clock[k]!=="boolean")))return false;
  const m=THEATRES[a.id],key=v=>typeof v==="string"&&Object.hasOwn(m.nodes,v);
  if(typeof a.training!=="boolean"||typeof a.elite!=="boolean"||!nat(a.seat,m.roots.length-1)||
    !nat(a.price)||a.training!==(a.price===0)||!nat(a.time,m.limit)||!nat(a.nonce)||!nat(a.clashes)||!nat(a.changes)||
    !nat(a.reserves,m.roots.length)||!nat(a.stars,3)||!nat(a.chests,m.crates)||!Array.isArray(a.log)||
    a.log.length>32||!a.log.every(l=>obj(l)&&typeof l.text==="string"&&nat(l.at,a.time))||
    !Array.isArray(a.earned)||!a.earned.every(l=>typeof l==="string")||!obj(a.taken)||!obj(a.resistance)||
    !Array.isArray(a.teams)||a.teams.length!==m.roots.length)return false;
  if(!Object.entries(a.taken).every(([k,v])=>key(k)&&v===true&&(m.nodes[k].enemy||m.nodes[k].pickup)))return false;
  if(Object.keys(a.taken).filter(k=>m.nodes[k].kind==="chest").length!==a.chests)return false;
  if(a.v===2){
    const p=a.strategy;
    const base=firstSeals(s,m,a.elite);
    if(!obj(p)||(p.initial!==base&&!(wire&&a.elite&&p.initial===base+1))||!nat(p.orders,a.clashes+m.roots.length*2)||
       !nat(p.spent,Math.min(p.orders,p.initial+a.chests)))return false;
  }
  if(!Object.entries(a.resistance).every(([k,r])=>key(k)&&!a.taken[k]&&m.nodes[k].enemy&&Array.isArray(r)&&
      r.length===PACKS[m.nodes[k].kind][2].length&&r.every(v=>nat(v,5000))&&r.some(Boolean)))return false;
  if((a.status==="won")!==(marchScore(a).remain.length===0)||(a.status==="won")!==(a.stars>0))return false;
  const used=new Set(),signals=new Set();
  for(const [i,t] of a.teams.entries()){
    if(!obj(t)||i!==t.i||t.main!==(i===a.seat)||!Object.hasOwn(GENERAL,t.leader)||!key(t.loc)||
      !Array.isArray(t.units)||t.units.length<1||t.units.length>5||!t.units.every(wire?publicFighter:fighter)||
      new Set(t.units.map(u=>u.pos)).size!==t.units.length||typeof t.auto!=="boolean"||
      !(t.goal===null||key(t.goal))||!power(t.boost)||!nat(t.until)||!nat(t.kills)||!nat(t.steps)||
      !nat(t.losses)||!nat(t.blocked)||!nat(t.stamp,a.time)||!obj(t.bag)||!["rally","swift","gallop","mend"].every(k=>nat(t.bag[k],20)))return false;
    if(t.aidUsed!==undefined&&typeof t.aidUsed!=="boolean")return false;
    if(wire&&(typeof t.leader!=="string"||Object.keys(t.bag).length!==4))return false;
    if(t.rallyAt!==undefined&&(!positive(t.rallyAt)||fieldHP(t)))return false;
    if(t.awaitingReserve!==undefined&&(a.v!==2||t.awaitingReserve!==true||a.status!=="active"||
      fieldHP(t)||t.rallyAt||!a.reserves||!t.losses||!key(t.last?.to)||!m.nodes[t.last.to].enemy))return false;
    if(t.rapid!==undefined&&(a.v!==2||t.rapid!==true||!t.rallyAt||!a.strategy.spent))return false;
    if(t.last&&(!obj(t.last)||!key(t.last.to)||!nat(t.last.at,a.time)||typeof t.last.label!=="string"))return false;
    if(!fieldHP(t)){if(t.task)return false;continue;}
    if(used.has(t.loc))return false;
    used.add(t.loc);
    const q=t.task;
    if(q!==null){
      if(!obj(q)||a.status!=="active"||q.from!==t.loc||!key(q.to)||!m.nodes[t.loc].near.includes(q.to)||
        used.has(q.to)||!nat(q.start,a.time)||!positive(q.seconds,a.v===2?52:30)||q.end!==q.start+q.seconds||q.end<=a.time||
        q.combat!==(m.nodes[q.to].enemy&&!a.taken[q.to])||![0,10,20].includes(q.flank)||!power(q.boost))return false;
      if(a.v===2&&q.combat&&formationAt(m.nodes[q.to])&&!a.resistance[q.to]){
        if(q.prepared!==undefined&&(q.prepared!==true||!["swift","rally"].includes(q.boost)))return false;
        const opts=councilOptions(a,{...t,task:{...q,plan:"pending"}});
        const option=opts.find(x=>x.id===(q.plan==="pending"?"press":q.plan));
        if(!option||q.seconds!==option.seconds||q.plan==="pending"&&q.start!==a.time||
          q.plan==="raid"&&!a.strategy.spent)return false;
      }else if(q.plan!==undefined||q.prepared!==undefined||q.seconds>30)return false;
      if(q.aidBy!=null){
        if(!q.combat||!nat(q.aidBy,m.roots.length-1)||q.aidBy===i||!a.teams[q.aidBy]?.aidUsed||signals.has(q.aidBy))return false;
        signals.add(q.aidBy);
      }
      used.add(q.to);
    }
  }
  return true;
}
