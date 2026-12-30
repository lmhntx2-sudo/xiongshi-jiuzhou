import { GENERAL, FORMATION } from "./data.js?v=97f666ac0abd";
import { squad, makeNpc } from "./state.js?v=97f666ac0abd";
import { seatsFor, wakeUnit } from "./strategy.js?v=97f666ac0abd";
import { THEATRE_LIST, THEATRES, fieldHP, maxFieldHP, marchLabel } from "./march-maps.js?v=97f666ac0abd";
import { marchColumn, deployField, marchSeconds, orderTeam, approach, marchLoot } from "./march.js?v=97f666ac0abd";
import { decisionKey, formationAt, seals } from "./march-tactics.js?v=97f666ac0abd";

// A deployment contains only the five active officers. No inventory, local
// account name, save file, storage identifiers or chat history crosses over.
export function offerArmy(s){
  const army=squad(s);
  if(army.error)return {error:army.error};
  if(army.units.length<2)return {error:"请先在布阵中上阵至少两名有兵力的武将"};
  const form=s.formation.id;
  return {form,rank:s.forms[form],level:s.buildings.main,
    access:THEATRE_LIST.filter(m=>s.commandTrial||s.cleared[m.gate]).map(m=>m.id),
    units:army.units.map(u=>({id:u.id,pos:u.pos,level:u.level,hp:u.hp,star:u.star,
      lead:u.lead,courage:u.courage,intel:u.intel,gear:u.gear,tech:u.tech,
      awake:u.awake||0,path:u.path||"",reborn:u.reborn||0,outgoing:u.outgoing,takenMul:u.takenMul}))};
}
const bounded=(n,lo,hi)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):lo;
const integer=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
export function acceptArmy(pack){
  assert(pack&&typeof pack.form==="string"&&Object.hasOwn(FORMATION,pack.form)&&integer(pack.rank,1,10)&&
    integer(pack.level,1,300)&&Array.isArray(pack.units)&&integer(pack.units.length,2,5),"请检验出征阵型");
  const slots=seatsFor(pack.form),seen=new Set(),placed=new Set(),def=FORMATION[pack.form];
  const units=pack.units.map(raw=>{
    assert(raw&&typeof raw.id==="string"&&Object.hasOwn(GENERAL,raw.id)&&slots.includes(raw.pos)&&!placed.has(raw.pos)&&
      !seen.has(raw.id)&&integer(raw.level,1,300)&&integer(raw.hp,1,50000),"出阵武将或阵位不符");
    seen.add(raw.id);placed.add(raw.pos);
    const u=makeNpc(raw.id,raw.level,raw.pos,raw.hp);
    delete u.npc;
    u.uid=raw.id;u.star=bounded(raw.star,0,400);
    u.reborn=integer(raw.reborn,0,300)?raw.reborn:0;
    for(const name of ["lead","courage","intel"])u[name]=bounded(raw[name],1,600);
    for(const name of Object.keys(u.tech))u.tech[name]=bounded(raw.tech?.[name],0,4000);
    for(const name of Object.keys(u.gear))u.gear[name]=bounded(raw.gear?.[name],0,6000);
    if(Object.hasOwn(u.form,def.stat))u.form[def.stat]=def.base+def.step*(pack.rank-1);
    u.formStatus=u.form.status=pack.rank*.005;
    u.outgoing=bounded(raw.outgoing,.08,1.5);u.takenMul=bounded(raw.takenMul,.65,1);
    return wakeUnit(u,{awake:integer(raw.awake,1,2)?raw.awake:0,path:raw.path==="guard"?"guard":"art"});
  }).sort((a,b)=>a.pos-b.pos);
  return {form:pack.form,rank:pack.rank,level:pack.level,units,
    access:THEATRE_LIST.filter(m=>Array.isArray(pack.access)&&pack.access.includes(m.id)).map(m=>m.id)};
}

export function beginField(room,people,now){
  const m=THEATRES[room.map];
  const teams=room.seats.map((id,i)=>{
    const team=marchColumn(m,i,id?structuredClone(people[id].army.units):null);
    return {...team,owner:id,name:id?people[id].name:"援军",rations:2,refitAt:0,resupplyReady:0};
  });
  const battle={battleNonce:room.serial*100,abs:0,reports:[]};
  const a=deployField(battle,m,teams,true,0,room.seats.indexOf(room.host),false);
  a.live=true; // The realm, not a local save, settles each participant's reward.
  room.started=now;room.battle=battle;room.state="active";
  return a;
}
export function marchLive(room,now){
  const b=room.battle,a=b.operation;
  const target=Math.floor((now-room.started)*room.speed/1000);
  if(target>a.time)marchSeconds(b,target-a.time,true);
  return a;
}
export function liveOrder(room,p,cmd){
  const a=room.battle.operation,m=THEATRES[a.id],t=a.teams.find(x=>x.owner===p.id);
  assert(t&&a.status==="active","没有这一路的指挥权");
  const action=cmd.order;
  const apply=(key,where)=>{
    const r=orderTeam(a,t.i,key,where);
    assert(r.ok,r.error);return r.text;
  };
  if(action==="recover"){
    assert(t.awaitingReserve&&["reform","rapid"].includes(cmd.plan),"无需重整");
    return apply("strategy",decisionKey(t)+"|"+cmd.plan);
  }
  assert(fieldHP(t)>0,"本路已败退");
  if(action==="aid"){
    assert(typeof cmd.to==="string"&&Object.hasOwn(m.nodes,cmd.to)&&!t.refitAt,"请选择交战中的友军");
    return apply("aid",cmd.to);
  }
  assert(!t.task&&!t.refitAt,"本路行动中，稍后再下令");
  if(action==="refit"){
    assert(t.rations>0&&a.time>=t.resupplyReady,"粮车尚未就绪");
    assert(fieldHP(t)<maxFieldHP(t),"无需补兵");
    t.rations--;t.refitAt=a.time+22;t.resupplyReady=a.time+75;
    return "征补开始 · 原地停留 22 秒";
  }
  if(action==="supply"){
    assert(["mend","swift","gallop","rally"].includes(cmd.to),"没有这种令牌");
    return apply("supply",cmd.to);
  }
  assert(action==="move"&&typeof cmd.to==="string"&&Object.hasOwn(m.nodes,cmd.to),"请选择相邻据点");
  const n=m.nodes[cmd.to],edge=approach(a,t.loc,cmd.to,t);
  assert(edge,"一次只能向相邻据点进军");
  assert(!a.teams.some(x=>x!==t&&fieldHP(x)&&(x.loc===cmd.to||x.task?.to===cmd.to)),"友军已占此路");
  const special=edge.combat&&formationAt(n)&&!a.resistance[n.key];
  if(special){
    assert(["counter","press","raid"].includes(cmd.plan),"先选破阵计策");
    assert(cmd.plan!=="raid"||seals(a)>0,"兵符已用尽");
  }
  // A direct edge is reserved immediately. Even when a detour is faster
  // there is no implicit travel or auto-use of a personal supply token.
  t.task={...edge,from:t.loc,start:a.time,end:a.time+edge.seconds};
  if(special){
    t.task.plan="pending";
    apply("strategy",decisionKey(t)+"|"+cmd.plan);
  }
  return (edge.combat?"进攻":"前往")+marchLabel(n)+" · "+t.task.seconds+" 秒";
}
export function fieldPrize(room,p){
  const a=room.battle.operation,m=THEATRES[a.id],t=a.teams.find(x=>x.owner===p.id);
  if(!t||!t.steps||a.status!=="won")return null;
  const reward=marchLoot(m,a.stars,a.chests,!p.clears[a.id]);
  // Keep token awards tied to time. An experienced lord farming an early
  // bridge earns less silver, with a floor for veterans helping new players.
  const level=room.levels[p.id];
  reward.silver=Math.round(reward.silver*Math.max(.6,1-Math.max(0,level-m.recommended)*.012));
  return reward;
}
